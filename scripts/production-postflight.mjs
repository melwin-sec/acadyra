import { fileURLToPath } from "node:url";
import { createVerifiedClient, validateCompletedHistory, validateTarget, verifyMigrationFiles } from "./production-preflight.mjs";

// Run while writes remain paused. Only aggregate results leave this process.
export async function inspectPostflight(client, expectedDatabase = "postgres", expectedMajor = 17) {
  await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  try {
    const history = await client.query('SELECT migration_name, checksum, finished_at, rolled_back_at, applied_steps_count FROM public."_prisma_migrations" ORDER BY started_at');
    await validateCompletedHistory(history.rows);
    const result = await client.query(`SELECT current_database() AS database,
      current_setting('server_version_num')::int / 10000 AS postgres_major,
      (SELECT count(*)::int FROM public.users) AS users,
      (SELECT count(*)::int FROM public.student_profiles) AS profiles,
      (SELECT count(*)::int FROM public.subject_enrollments) AS legacy_enrollments,
      (SELECT count(*)::int FROM public.student_subjects) AS student_subjects,
      (SELECT count(*)::int FROM public.attendance_records) AS legacy_records,
      (SELECT count(*)::int FROM public.personal_attendance_records) AS personal_records,
      (SELECT count(*)::int FROM public.attendance_corrections) AS legacy_corrections,
      (SELECT count(*)::int FROM public.attendance_changes WHERE legacy_key LIKE 'correction:%') AS copied_corrections,
      (SELECT count(*)::int FROM public.attendance_baselines) AS legacy_baselines,
      (SELECT count(*)::int FROM public.personal_attendance_baselines) AS personal_baselines,
      (SELECT count(*)::int FROM public.timetable_entries) AS legacy_timetable_entries,
      (SELECT count(*)::int FROM public.personal_timetable_entries) AS personal_timetable_entries,
      (SELECT count(*)::int FROM public.timetable_exceptions) AS legacy_timetable_exceptions,
      (SELECT count(*)::int FROM public.personal_timetable_exceptions) AS personal_timetable_exceptions,
      (SELECT count(*)::int FROM public.subject_enrollments se
       JOIN public.student_term_registrations tr ON tr.id=se.term_registration_id
       JOIN public.student_enrollments en ON en.id=tr.student_enrollment_id
       JOIN public.course_offerings co ON co.id=se.course_offering_id
       JOIN public.subjects s ON s.id=co.subject_id
       LEFT JOIN public.student_subjects own ON own.id=se.id
       LEFT JOIN public.student_semesters sm ON sm.id=own.student_semester_id
       WHERE own.id IS NULL OR own.student_profile_id IS DISTINCT FROM en.student_profile_id
          OR own.legacy_subject_id IS DISTINCT FROM s.id OR own.subject_code IS DISTINCT FROM s.code
          OR own.subject_name IS DISTINCT FROM s.name OR own.section IS DISTINCT FROM co.section
          OR own.status IS DISTINCT FROM se.status OR sm.semester IS DISTINCT FROM s.semester
          OR sm.cycle_key IS DISTINCT FROM tr.id::text) AS mismatched_enrollments,
      (SELECT count(*)::int FROM public.attendance_records ar
       JOIN public.class_sessions cs ON cs.id=ar.class_session_id
       LEFT JOIN public.personal_attendance_records own ON own.id=ar.id
       WHERE own.id IS NULL OR own.student_subject_id IS DISTINCT FROM ar.subject_enrollment_id
          OR own.session_date IS DISTINCT FROM cs.session_date OR own.start_time IS DISTINCT FROM cs.start_time
          OR own.end_time IS DISTINCT FROM cs.end_time OR own.status IS DISTINCT FROM ar.status
          OR own.legacy_entry_source IS DISTINCT FROM ar.entry_source
          OR own.legacy_verification IS DISTINCT FROM ar.verification_status
          OR own.legacy_reporter_id IS DISTINCT FROM ar.reporting_user_id
          OR own.legacy_session_status IS DISTINCT FROM cs.status) AS mismatched_records,
      (SELECT count(*)::int FROM public.attendance_corrections c
       LEFT JOIN public.attendance_changes own ON own.legacy_key='correction:' || c.id::text
       WHERE own.id IS NULL OR own.record_id IS DISTINCT FROM c.attendance_record_id
          OR own.actor_user_id IS DISTINCT FROM c.actor_user_id OR own.reason IS DISTINCT FROM c.reason
          OR own.previous IS DISTINCT FROM jsonb_build_object('status',c.previous_status,'verification',c.previous_verification)
          OR own.next IS DISTINCT FROM jsonb_build_object('status',c.new_status,'verification',c.new_verification)) AS mismatched_corrections,
      (SELECT count(*)::int FROM public.attendance_baselines b
       LEFT JOIN public.personal_attendance_baselines own ON own.id=b.id
       WHERE own.id IS NULL OR own.student_subject_id IS DISTINCT FROM b.subject_enrollment_id
          OR own.attended IS DISTINCT FROM b.attended OR own.conducted IS DISTINCT FROM b.conducted
          OR own.cutoff_date IS DISTINCT FROM b.cutoff_date) AS mismatched_baselines,
      (SELECT count(*)::int FROM public.attendance_baseline_revisions r
       LEFT JOIN public.attendance_changes own ON own.legacy_key='baseline:' || r.id::text
       WHERE own.id IS NULL OR own.baseline_id IS DISTINCT FROM r.baseline_id
          OR own.previous IS DISTINCT FROM jsonb_build_object('attended',r.attended,'conducted',r.conducted,'cutoffDate',r.cutoff_date)) AS mismatched_baseline_revisions,
      (SELECT count(*)::int FROM public.timetable_entries te JOIN public.timetables t ON t.id=te.timetable_id
       JOIN public.course_offerings co ON co.id=te.course_offering_id
       LEFT JOIN public.personal_timetable_entries own ON own.id=te.id
       LEFT JOIN public.student_subjects ss ON ss.id=own.student_subject_id
       WHERE own.id IS NULL OR ss.student_profile_id IS DISTINCT FROM t.student_profile_id
          OR ss.legacy_subject_id IS DISTINCT FROM co.subject_id
          OR own.schedule_key IS DISTINCT FROM t.id::text OR own.weekday IS DISTINCT FROM te.weekday
          OR own.start_time IS DISTINCT FROM te.start_time OR own.end_time IS DISTINCT FROM te.end_time
          OR own.location IS DISTINCT FROM te.location) AS mismatched_timetable_entries,
      (SELECT count(*)::int FROM public.timetable_exceptions e JOIN public.timetables t ON t.id=e.timetable_id
       LEFT JOIN public.personal_timetable_exceptions own ON own.id=e.id
       WHERE own.id IS NULL OR own.student_profile_id IS DISTINCT FROM t.student_profile_id
          OR own.legacy_timetable_id IS DISTINCT FROM t.id OR own.exception_date IS DISTINCT FROM e.exception_date
          OR own.type IS DISTINCT FROM e.type::text OR own.reason IS DISTINCT FROM e.reason) AS mismatched_timetable_exceptions,
      (SELECT count(*)::int FROM pg_roles WHERE rolname IN ('anon','authenticated')) AS client_roles,
      (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
       WHERE n.nspname='public' AND p.proname IN (
         'prevent_published_curriculum_mutation','prevent_published_curriculum_subject_mutation',
         'prevent_published_programme_curriculum_mutation','prevent_published_curriculum_choice_mutation',
         'prevent_published_curriculum_choice_option_mutation','check_personal_baseline_overlap',
         'check_personal_record_overlap','check_personal_exception_semester')) AS application_functions,
      (SELECT count(*)::int FROM pg_roles r CROSS JOIN pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
       WHERE r.rolname IN ('anon','authenticated') AND n.nspname='public' AND c.relkind IN ('r','p')
       AND (has_table_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
         OR has_any_column_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES'))) AS client_table_grants,
      (SELECT count(*)::int FROM pg_roles r CROSS JOIN pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
       WHERE r.rolname IN ('anon','authenticated') AND n.nspname='public' AND p.proname IN (
         'prevent_published_curriculum_mutation','prevent_published_curriculum_subject_mutation',
         'prevent_published_programme_curriculum_mutation','prevent_published_curriculum_choice_mutation',
         'prevent_published_curriculum_choice_option_mutation','check_personal_baseline_overlap',
         'check_personal_record_overlap','check_personal_exception_semester')
       AND has_function_privilege(r.oid,p.oid,'EXECUTE')) AS client_function_grants`);
    const report = result.rows[0];
    if (report.database !== expectedDatabase || report.postgres_major !== expectedMajor || report.client_roles !== 2 || report.application_functions !== 8 ||
        report.legacy_enrollments !== report.student_subjects || report.legacy_records !== report.personal_records ||
        report.legacy_corrections !== report.copied_corrections || report.legacy_baselines !== report.personal_baselines ||
        report.legacy_timetable_entries !== report.personal_timetable_entries || report.legacy_timetable_exceptions !== report.personal_timetable_exceptions ||
        ["mismatched_enrollments", "mismatched_records", "mismatched_corrections", "mismatched_baselines", "mismatched_baseline_revisions", "mismatched_timetable_entries", "mismatched_timetable_exceptions", "client_table_grants", "client_function_grants"].some((key) => report[key] !== 0)) {
      throw new Error("Postflight detected a preservation, identity, or privilege mismatch.");
    }
    return report;
  } finally {
    await client.query("ROLLBACK");
  }
}

async function main() {
  const connectionString = validateTarget(process.env.ACADYRA_PRODUCTION_PREFLIGHT_URL, process.env.ACADYRA_CONFIRM_PROJECT_REF);
  await verifyMigrationFiles();
  const client = await createVerifiedClient(connectionString, "acadyra-production-readonly-postflight", process.env.ACADYRA_BACKUP_CA_FILE);
  try {
    await client.connect();
    const report = await inspectPostflight(client);
    console.log(JSON.stringify({ ...report, project: "yydcpkktnfeknzdvzurs", status: "selected checks passed", full_security_or_application_validation: "not performed" }));
  } finally {
    await client.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(() => { console.error("Production postflight failed. Preserve maintenance mode and investigate securely."); process.exitCode = 1; });
}
