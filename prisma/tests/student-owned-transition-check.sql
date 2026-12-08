BEGIN;
DO $test$
DECLARE profile_one uuid; profile_two uuid; subject_one uuid; baseline_subject uuid;
BEGIN
  IF current_database() NOT IN ('acadyra_test_simplify6_v4_1208', 'acadyra_test_simplify8_v4_1208') OR inet_server_addr() <> '127.0.0.1'::inet THEN
    RAISE EXCEPTION 'Use only the dedicated loopback transition databases';
  END IF;
  IF (SELECT count(*) FROM users WHERE email LIKE 'fixture-%@example.invalid') <> 3 OR
     (SELECT count(*) FROM student_profiles p JOIN users u ON u.id = p.user_id WHERE u.email LIKE 'fixture-%@example.invalid') <> 3 OR
     (SELECT count(*) FROM subjects s JOIN branches b ON b.id = s.branch_id WHERE b.code = 'TEST') <> 128 OR
     (SELECT count(*) FROM subject_enrollments se JOIN student_term_registrations tr ON tr.id = se.term_registration_id JOIN student_enrollments en ON en.id = tr.student_enrollment_id JOIN student_profiles p ON p.id = en.student_profile_id JOIN users u ON u.id = p.user_id WHERE u.email LIKE 'fixture-%@example.invalid') <> 14 OR
     (SELECT count(*) FROM student_subjects ss JOIN student_profiles p ON p.id = ss.student_profile_id JOIN users u ON u.id = p.user_id WHERE u.email LIKE 'fixture-%@example.invalid') <> 14 OR
     (SELECT count(*) FROM attendance_records ar JOIN users u ON u.id = ar.reporting_user_id WHERE u.email LIKE 'fixture-%@example.invalid') <> 2 OR
     (SELECT count(*) FROM personal_attendance_records ar JOIN student_subjects ss ON ss.id = ar.student_subject_id JOIN student_profiles p ON p.id = ss.student_profile_id JOIN users u ON u.id = p.user_id WHERE u.email LIKE 'fixture-%@example.invalid') <> 2 THEN
    RAISE EXCEPTION 'Fixture counts were not preserved';
  END IF;
  IF EXISTS (SELECT 1 FROM student_profiles p JOIN users u ON u.id = p.user_id WHERE u.email LIKE 'fixture-%@example.invalid' AND p.admission_year IS NOT NULL) THEN
    RAISE EXCEPTION 'An admission year was invented for an existing profile';
  END IF;
  IF EXISTS (
    SELECT 1 FROM subject_enrollments se
    JOIN student_term_registrations tr ON tr.id = se.term_registration_id
    JOIN student_enrollments en ON en.id = tr.student_enrollment_id
    JOIN course_offerings co ON co.id = se.course_offering_id
    JOIN subjects s ON s.id = co.subject_id
    LEFT JOIN student_subjects ss ON ss.id = se.id
    LEFT JOIN student_semesters sm ON sm.id = ss.student_semester_id
    WHERE ss.id IS NULL OR ss.student_profile_id <> en.student_profile_id OR ss.subject_code <> s.code OR
      ss.subject_name <> s.name OR ss.status <> se.status OR ss.section IS DISTINCT FROM co.section OR
      ss.legacy_subject_id <> s.id OR sm.semester <> s.semester OR sm.cycle_key <> tr.id::text
  ) THEN RAISE EXCEPTION 'Subject enrollment identity or context changed'; END IF;
  IF EXISTS (
    SELECT 1 FROM attendance_records ar
    JOIN subject_enrollments se ON se.id = ar.subject_enrollment_id
    JOIN student_term_registrations tr ON tr.id = se.term_registration_id
    JOIN student_enrollments en ON en.id = tr.student_enrollment_id
    JOIN class_sessions cs ON cs.id = ar.class_session_id
    LEFT JOIN personal_attendance_records pr ON pr.id = ar.id
    LEFT JOIN student_subjects ss ON ss.id = pr.student_subject_id
    WHERE pr.id IS NULL OR ss.student_profile_id <> en.student_profile_id OR
      pr.status <> ar.status OR pr.session_date <> cs.session_date OR
      pr.start_time <> cs.start_time OR pr.end_time <> cs.end_time OR
      pr.legacy_entry_source <> ar.entry_source OR pr.legacy_verification <> ar.verification_status OR
      pr.legacy_reporter_id <> ar.reporting_user_id OR pr.legacy_session_status <> cs.status
  ) THEN RAISE EXCEPTION 'Attendance ownership or record history changed'; END IF;
  SELECT p.id INTO profile_one FROM student_profiles p JOIN users u ON u.id = p.user_id WHERE u.email = 'fixture-1@example.invalid';
  SELECT p.id INTO profile_two FROM student_profiles p JOIN users u ON u.id = p.user_id WHERE u.email = 'fixture-2@example.invalid';
  SELECT id INTO subject_one FROM student_subjects WHERE student_profile_id = profile_one LIMIT 1;
  BEGIN
    INSERT INTO personal_timetable_exceptions (id, student_profile_id, student_subject_id, exception_date, type)
    VALUES (gen_random_uuid(), profile_two, subject_one, '2026-05-01', 'CANCELLED');
    RAISE EXCEPTION 'Cross-student exception unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  BEGIN
    INSERT INTO personal_timetable_exceptions (id, student_profile_id, student_subject_id, semester, exception_date, type)
    SELECT gen_random_uuid(), profile_one, s.id, CASE WHEN sm.semester = 1 THEN 2 ELSE 1 END, '2026-05-01', 'CANCELLED'
    FROM student_subjects s JOIN student_semesters sm ON sm.id = s.student_semester_id WHERE s.id = subject_one;
    RAISE EXCEPTION 'Cross-semester exception unexpectedly accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  IF current_database() = 'acadyra_test_simplify8_v4_1208' THEN
    IF (SELECT count(*) FROM personal_attendance_baselines b JOIN student_subjects ss ON ss.id = b.student_subject_id JOIN student_profiles p ON p.id = ss.student_profile_id JOIN users u ON u.id = p.user_id WHERE u.email LIKE 'fixture-%@example.invalid') <> 1 OR
       (SELECT count(*) FROM attendance_changes WHERE legacy_key IS NOT NULL) <> 2 OR
       (SELECT count(*) FROM personal_timetable_entries) <> 1 OR (SELECT count(*) FROM personal_timetable_exceptions) <> 1 THEN
      RAISE EXCEPTION 'Baseline, correction or timetable history was not copied';
    END IF;
    SELECT b.student_subject_id INTO baseline_subject FROM personal_attendance_baselines b JOIN student_subjects ss ON ss.id = b.student_subject_id WHERE ss.student_profile_id = profile_one LIMIT 1;
    BEGIN
      INSERT INTO personal_attendance_records (id, student_subject_id, session_date, start_time, end_time, status, updated_at)
      VALUES (gen_random_uuid(), baseline_subject, '2026-01-30', '11:00', '12:00', 'ABSENT', now());
      RAISE EXCEPTION 'Overlapping record unexpectedly accepted';
    EXCEPTION WHEN check_violation THEN NULL; END;
  END IF;
END $test$;
ROLLBACK;
