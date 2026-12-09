import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";

// This tool is deliberately read-only. It does not authorize or execute migrations.
const projectRef = "yydcpkktnfeknzdvzurs";
class PreflightError extends Error {}
const expectedMigrations = [
  ["20261121190000_initial_database", "959115cd042609df35a402358b6dc48b10e2ae4b4e10336b4d0d21617dc49fe0", "959115cd042609df35a402358b6dc48b10e2ae4b4e10336b4d0d21617dc49fe0"],
  ["20261125230500_fix_curriculum_immutability_and_null_section_uniqueness", "199311ea86c2ae9eaf8ccd458c7cdd47410c5a3607836d81af3bb3d9d55b3384", "611eb46e5630e5794ab6ea36a39b5cb5b8ae0a1975998b47cb33b37091cfd00e"],
  ["20261127100000_add_programme_curriculum_catalogue", "dfc4c1c268c28ed05cea6061a3142dffcae94487620e121fdbcc934327cc4bad", "858498b31a09c7ae0a13852a3ce5c6ea245c1870f1e8deb8c8b6c826971b071c"],
  ["20261202110000_add_curriculum_choice_groups", "597d08caed446ad7855fac7f65a545e0a1f3211cc59b2804158bc3e29adfbc0b", "597d08caed446ad7855fac7f65a545e0a1f3211cc59b2804158bc3e29adfbc0b"],
  ["20261203110000_simplify_attendance_profile_subjects", "0b76b584df3cf048e0c9f60d5875e2d903f31ff7395a005a0be637eaa4118114", "0b76b584df3cf048e0c9f60d5875e2d903f31ff7395a005a0be637eaa4118114"],
  ["20261206120000_add_student_profile_group", "a96dd26a6326ba4c0ae00f0637922b9b01457420318bd08ff879f0309c4680e6", "a96dd26a6326ba4c0ae00f0637922b9b01457420318bd08ff879f0309c4680e6"],
  ["20261207190000_attendance_baselines_targets", "60a5a8439ed816baa792f745f3752eaa11d730ecce02199d078782e61936e604", "65dd6add7ab70e331aea349ba3c1e47e840de82413e0ef3724906576010f71fc"],
  ["20261208100000_revoke_public_client_privileges", "bbbe5af17324281acf26de76ec57ef1aabaeb6e87e481bec98de6cdb733e68c2", "2dd39201aeddbd19c69a95ae1d2d39d41803f4d8ddcc94f74628e6a3ef87fee2"],
  ["20261208140000_student_owned_attendance", "4d83e0f6e87de107934224092dbada7fd29ab0103760c1ca1b523e1b9dffb64e", "749cfd11ce552323af3b88f06248631a8a8dadf591e2e101611aec470ffb380c"],
];
const expectedSchema = {
  columns: [222, "cab2f33bcfac9ebe53400b89fbb4e9d6"],
  constraints: [84, "25e6307dd87bcd25153227524211d8ea"],
  enums: [56, "a4ffce509aebe30464954df463f267e5"],
  functions: [5, "2a62ac77f00e0d83a0f684970a283bb7"],
  indexes: [85, "4228f9ab78e4a1adfdc700fcff22b8aa"],
  triggers: [5, "980fb3155a1114049921959ee52669f2"],
};

export function validateTarget(value, confirmedRef) {
  if (confirmedRef !== projectRef || !value) throw new PreflightError("Production project confirmation is missing or invalid.");
  let url;
  try { url = new URL(value); } catch { throw new PreflightError("Invalid database connection configuration."); }
  let name;
  try { name = decodeURIComponent(url.username); } catch { throw new PreflightError("Invalid database connection configuration."); }
  const direct = url.hostname === `db.${projectRef}.supabase.co`;
  const pooler = /^aws-[0-9]+-ap-south-1\.pooler\.supabase\.com$/.test(url.hostname) && name.endsWith(`.${projectRef}`);
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      (!direct && !pooler) ||
      (url.port && url.port !== "5432") || url.pathname !== "/postgres" ||
      !url.username || url.hash || url.searchParams.getAll("sslmode").length !== 1 ||
      url.searchParams.get("sslmode") !== "verify-full" ||
      [...url.searchParams.keys()].some((key) => key !== "sslmode")) {
    throw new PreflightError("Refusing target: expected the confirmed production database or session pooler with verify-full TLS.");
  }
  return value;
}

export async function createVerifiedClient(value, applicationName, caFile) {
  const url = new URL(value);
  url.searchParams.delete("sslmode");
  const ca = caFile ? await readFile(caFile, "utf8") : undefined;
  return new pg.Client({ connectionString: url.toString(),
    ssl: { rejectUnauthorized: true, servername: url.hostname, ...(ca ? { ca } : {}) },
    application_name: applicationName, connectionTimeoutMillis: 10000 });
}

export function validateHistory(rows) {
  if (rows.length !== 6 || rows.some((row, i) =>
    row.migration_name !== expectedMigrations[i][0] || row.checksum !== expectedMigrations[i][1] ||
    row.finished_at === null || row.rolled_back_at !== null || row.applied_steps_count !== 1)) {
    throw new PreflightError("Migration history differs from the expected six-migration baseline.");
  }
}

export async function validateCompletedHistory(rows) {
  if (rows.length !== expectedMigrations.length) throw new PreflightError("Migration history is incomplete or contains unexpected entries.");
  validateHistory(rows.slice(0, 6));
  for (let i = 6; i < expectedMigrations.length; i++) {
    const [name] = expectedMigrations[i];
    const bytes = await readFile(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url));
    const exactChecksum = createHash("sha256").update(bytes).digest("hex");
    const row = rows[i];
    if (row.migration_name !== name || row.checksum !== exactChecksum || row.finished_at === null || row.rolled_back_at !== null || row.applied_steps_count !== 1) {
      throw new PreflightError("Completed migration history does not match the exact executed files.");
    }
  }
}

export async function verifyMigrationFiles() {
  for (const [name, , expected] of expectedMigrations) {
    const content = await readFile(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url), "utf8");
    // Recorded files use different line endings; normalize SQL content to LF
    // while checking the recorded production checksum separately and exactly.
    const normalized = content.replace(/\r\n/g, "\n");
    if (createHash("sha256").update(normalized).digest("hex") !== expected) {
      throw new PreflightError(`Migration file checksum mismatch: ${name}.`);
    }
  }
}

export async function inspect(client, expectedDatabase = "postgres", expectedMajor = 17) {
  await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  try {
    const history = await client.query('SELECT migration_name, checksum, finished_at, rolled_back_at, applied_steps_count FROM public."_prisma_migrations" ORDER BY started_at');
    validateHistory(history.rows);
    const schema = await client.query(`WITH defs AS (
      SELECT 'columns' AS kind, table_name || '.' || ordinal_position || '.' || column_name || ':' || data_type || ':' || udt_name || ':' || is_nullable || ':' || COALESCE(column_default,'') AS def FROM information_schema.columns WHERE table_schema='public'
      UNION ALL SELECT 'constraints', c.relname || '.' || k.conname || ':' || pg_get_constraintdef(k.oid) FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND k.contype <> 'n'
      UNION ALL SELECT 'indexes', tablename || '.' || indexname || ':' || indexdef FROM pg_indexes WHERE schemaname='public'
      UNION ALL SELECT 'triggers', c.relname || '.' || t.tgname || ':' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal
      UNION ALL SELECT 'enums', t.typname || ':' || e.enumsortorder || ':' || e.enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public'
      UNION ALL SELECT 'functions', p.proname || ':' || pg_get_functiondef(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
    ) SELECT kind, count(*)::int AS total, md5(string_agg(def,E'\\n' ORDER BY def)) AS fingerprint FROM defs GROUP BY kind ORDER BY kind`);
    if (schema.rows.length !== Object.keys(expectedSchema).length || schema.rows.some((row) =>
      !expectedSchema[row.kind] || row.total !== expectedSchema[row.kind][0] || row.fingerprint !== expectedSchema[row.kind][1])) {
      throw new PreflightError("Preflight detected schema drift in a tracked object category.");
    }
    const result = await client.query(`SELECT
      current_database() AS database,
      current_setting('server_version_num')::int / 10000 AS postgres_major,
      (SELECT count(*)::int FROM public.users) AS users,
      (SELECT count(*)::int FROM public.student_profiles) AS profiles,
      (SELECT count(*)::int FROM public.subject_enrollments) AS enrollments,
      (SELECT count(*)::int FROM public.attendance_records) AS attendance_records,
      (SELECT count(*)::int FROM public.attendance_corrections) AS corrections,
      (SELECT count(*)::int FROM public.timetable_entries) AS timetable_entries,
      (SELECT count(*)::int FROM public.subject_enrollments se
        LEFT JOIN public.student_term_registrations tr ON tr.id=se.term_registration_id
        LEFT JOIN public.student_enrollments en ON en.id=tr.student_enrollment_id
        LEFT JOIN public.course_offerings co ON co.id=se.course_offering_id
        LEFT JOIN public.subjects s ON s.id=co.subject_id
        WHERE en.id IS NULL OR s.id IS NULL OR s.semester IS NULL OR s.semester NOT BETWEEN 1 AND 8) AS invalid_enrollments,
      (SELECT count(*)::int FROM (SELECT en.student_profile_id,tr.id,s.semester,s.code,co.section
        FROM public.subject_enrollments se JOIN public.student_term_registrations tr ON tr.id=se.term_registration_id
        JOIN public.student_enrollments en ON en.id=tr.student_enrollment_id
        JOIN public.course_offerings co ON co.id=se.course_offering_id JOIN public.subjects s ON s.id=co.subject_id
        GROUP BY 1,2,3,4,5 HAVING count(*)>1) duplicates) AS duplicate_subject_contexts,
      (SELECT count(*)::int FROM (SELECT ar.subject_enrollment_id,cs.session_date,cs.start_time,cs.end_time
        FROM public.attendance_records ar JOIN public.class_sessions cs ON cs.id=ar.class_session_id
        GROUP BY 1,2,3,4 HAVING count(*)>1) duplicates) AS duplicate_attendance,
      (SELECT count(*)::int FROM public.attendance_records ar JOIN public.class_sessions cs ON cs.id=ar.class_session_id
        WHERE cs.end_time<=cs.start_time) AS invalid_session_times,
      (SELECT count(*)::int FROM (SELECT te.id FROM public.timetable_entries te JOIN public.timetables t ON t.id=te.timetable_id
        LEFT JOIN public.subject_enrollments se ON se.course_offering_id=te.course_offering_id
        LEFT JOIN public.student_term_registrations tr ON tr.id=se.term_registration_id AND tr.academic_term_id=t.academic_term_id
        LEFT JOIN public.student_enrollments en ON en.id=tr.student_enrollment_id AND en.student_profile_id=t.student_profile_id
        GROUP BY te.id HAVING count(en.id)<>1) conflicts) AS ambiguous_timetable_entries,
      (SELECT count(*)::int FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid JOIN pg_namespace n ON n.oid=t.typnamespace
        WHERE n.nspname='public' AND t.typname='AttendanceStatus' AND e.enumlabel='CANCELLED') AS unexpected_cancelled_enum,
      (SELECT count(*)::int FROM information_schema.columns WHERE table_schema='public' AND table_name='student_profiles'
        AND column_name IN ('attendance_target','admission_year')) AS unexpected_profile_columns,
      (SELECT count(*)::int FROM unnest(ARRAY['attendance_baselines','attendance_baseline_revisions',
        'student_semesters','student_subjects','personal_attendance_baselines','personal_attendance_records',
        'attendance_changes','personal_timetable_entries','personal_timetable_exceptions']) AS t(name)
        WHERE to_regclass('public.' || quote_ident(t.name)) IS NOT NULL) AS unexpected_new_tables`);
    const report = result.rows[0];
    if (report.database !== expectedDatabase || report.postgres_major !== expectedMajor || ["invalid_enrollments", "duplicate_subject_contexts", "duplicate_attendance", "invalid_session_times", "ambiguous_timetable_entries", "unexpected_cancelled_enum", "unexpected_profile_columns", "unexpected_new_tables"].some((key) => report[key] !== 0)) {
      throw new PreflightError("Preflight detected an incompatible database state.");
    }
    return report;
  } finally {
    await client.query("ROLLBACK");
  }
}

async function main() {
  const connectionString = validateTarget(process.env.ACADYRA_PRODUCTION_PREFLIGHT_URL, process.env.ACADYRA_CONFIRM_PROJECT_REF);
  await verifyMigrationFiles();
  const client = await createVerifiedClient(connectionString, "acadyra-production-readonly-preflight", process.env.ACADYRA_BACKUP_CA_FILE);
  try {
    await client.connect();
    const report = await inspect(client);
    console.log(JSON.stringify({ project: projectRef, ...report, migration_history: "expected baseline", schema_fingerprints: "matched selected object definitions", full_schema_drift_check: "not performed", authorization: "not granted" }));
  } finally {
    await client.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => { console.error(error instanceof PreflightError ? error.message : "Production preflight failed; check configuration and database state securely."); console.error("No migration was attempted."); process.exitCode = 1; });
}
