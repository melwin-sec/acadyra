DO $fixture$
DECLARE baseline_uuid uuid; record_uuid uuid; user_uuid uuid; profile_uuid uuid;
  enrollment_uuid uuid; term_uuid uuid; offering_uuid uuid; timetable_uuid uuid;
BEGIN
  IF current_database() <> 'acadyra_test_simplify8_v4_1208' OR inet_server_addr() <> '127.0.0.1'::inet THEN
    RAISE EXCEPTION 'Use only the dedicated eight-migration loopback database';
  END IF;
  SELECT u.id, p.id INTO user_uuid, profile_uuid FROM users u JOIN student_profiles p ON p.user_id = u.id WHERE u.email = 'fixture-1@example.invalid';
  SELECT en.id, tr.academic_term_id INTO enrollment_uuid, term_uuid FROM student_enrollments en JOIN student_term_registrations tr ON tr.student_enrollment_id = en.id WHERE en.student_profile_id = profile_uuid;
  SELECT ar.id, ar.course_offering_id INTO record_uuid, offering_uuid FROM attendance_records ar WHERE ar.reporting_user_id = user_uuid;
  baseline_uuid := gen_random_uuid();
  INSERT INTO attendance_baselines (id, subject_enrollment_id, attended, conducted, cutoff_date, updated_at)
  SELECT baseline_uuid, subject_enrollment_id, 3, 4, '2026-01-31', now() FROM attendance_records WHERE id = record_uuid;
  INSERT INTO attendance_baseline_revisions (id, baseline_id, attended, conducted, cutoff_date)
  VALUES (gen_random_uuid(), baseline_uuid, 2, 3, '2026-01-30');
  INSERT INTO attendance_corrections (id, attendance_record_id, actor_user_id, previous_status, new_status, previous_verification, new_verification, reason)
  VALUES (gen_random_uuid(), record_uuid, user_uuid, 'ABSENT', 'PRESENT', 'UNVERIFIED', 'UNVERIFIED', 'Synthetic correction');
  timetable_uuid := gen_random_uuid();
  INSERT INTO timetables (id, student_profile_id, student_enrollment_id, academic_term_id, name, updated_at)
  VALUES (timetable_uuid, profile_uuid, enrollment_uuid, term_uuid, 'Synthetic timetable', now());
  INSERT INTO timetable_entries (id, timetable_id, course_offering_id, weekday, start_time, end_time)
  VALUES (gen_random_uuid(), timetable_uuid, offering_uuid, 'MONDAY', '09:00', '10:00');
  INSERT INTO timetable_exceptions (id, timetable_id, exception_date, type, reason)
  VALUES (gen_random_uuid(), timetable_uuid, '2026-04-01', 'CANCELLED', 'Synthetic exception');
END $fixture$;
