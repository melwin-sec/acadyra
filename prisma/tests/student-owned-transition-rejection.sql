DO $test$
BEGIN
  IF current_database() <> 'acadyra_test_simplify_fail_1208' OR inet_server_addr() <> '127.0.0.1'::inet THEN
    RAISE EXCEPTION 'Use only the dedicated failure-test database';
  END IF;
  IF (SELECT count(*) FROM users) <> 3 OR (SELECT count(*) FROM student_profiles) <> 3 OR
     (SELECT count(*) FROM subject_enrollments) <> 14 OR (SELECT count(*) FROM attendance_records) <> 2 OR
     to_regclass('public.student_semesters') IS NOT NULL THEN
    RAISE EXCEPTION 'A rejected migration did not preserve the legacy fixture';
  END IF;
END $test$;
