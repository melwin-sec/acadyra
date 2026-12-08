-- Read-only preflight. Run after pausing application writes and verifying the
-- database identity; this prints aggregate counts only, never student data.
BEGIN TRANSACTION READ ONLY;
SELECT current_database() AS database_name, inet_server_addr() AS server_address;
SELECT migration_name, finished_at IS NOT NULL AS finished, rolled_back_at IS NOT NULL AS rolled_back
FROM public._prisma_migrations ORDER BY started_at;
SELECT (SELECT count(*) FROM public.users) AS users,
       (SELECT count(*) FROM public.student_profiles) AS profiles,
       (SELECT count(*) FROM public.subjects) AS catalogue_subjects,
       (SELECT count(*) FROM public.subject_enrollments) AS subject_enrollments,
       (SELECT count(*) FROM public.attendance_records) AS attendance_records,
       (SELECT count(*) FROM public.attendance_corrections) AS attendance_corrections,
       (SELECT count(*) FROM public.timetables) AS timetables;
SELECT count(*) AS enrollments_with_invalid_semester
FROM public.subject_enrollments se JOIN public.course_offerings co ON co.id = se.course_offering_id
JOIN public.subjects s ON s.id = co.subject_id WHERE s.semester IS NULL OR s.semester NOT BETWEEN 1 AND 8;
SELECT count(*) AS duplicate_student_subject_contexts FROM (
  SELECT en.student_profile_id, tr.id, s.semester, s.code, co.section, count(*)
  FROM public.subject_enrollments se JOIN public.student_term_registrations tr ON tr.id = se.term_registration_id
  JOIN public.student_enrollments en ON en.id = tr.student_enrollment_id
  JOIN public.course_offerings co ON co.id = se.course_offering_id JOIN public.subjects s ON s.id = co.subject_id
  GROUP BY en.student_profile_id, tr.id, s.semester, s.code, co.section HAVING count(*) > 1
) conflicts;
SELECT count(*) AS timetable_entries_without_one_owned_enrollment FROM (
  SELECT te.id FROM public.timetable_entries te JOIN public.timetables t ON t.id = te.timetable_id
  LEFT JOIN public.subject_enrollments se ON se.course_offering_id = te.course_offering_id
  LEFT JOIN public.student_term_registrations tr ON tr.id = se.term_registration_id AND tr.academic_term_id = t.academic_term_id
  LEFT JOIN public.student_enrollments en ON en.id = tr.student_enrollment_id AND en.student_profile_id = t.student_profile_id
  GROUP BY te.id HAVING count(en.id) <> 1
) conflicts;
DO $preflight$
DECLARE overlap_count bigint;
BEGIN
  IF to_regclass('public.attendance_baselines') IS NULL THEN
    RAISE NOTICE 'Baseline tables are absent; the earlier baseline migration is required.';
  ELSE
    EXECUTE 'SELECT count(*) FROM public.attendance_baselines b JOIN public.attendance_records ar ON ar.subject_enrollment_id = b.subject_enrollment_id JOIN public.class_sessions cs ON cs.id = ar.class_session_id WHERE cs.session_date <= b.cutoff_date' INTO overlap_count;
    RAISE NOTICE 'Baseline/record overlaps: %', overlap_count;
  END IF;
END $preflight$;
ROLLBACK;
