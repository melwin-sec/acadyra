-- Synthetic fixtures for the two dedicated disposable transition databases.
DO $guard$
BEGIN
  IF current_database() NOT IN ('acadyra_test_simplify6_v4_1208', 'acadyra_test_simplify8_v4_1208', 'acadyra_test_simplify_fail_1208') OR
     inet_server_addr() <> '127.0.0.1'::inet THEN
    RAISE EXCEPTION 'Use only the dedicated loopback transition databases';
  END IF;
END $guard$;

CREATE TEMP TABLE fixture_people (n int PRIMARY KEY, user_id uuid, profile_id uuid, enrollment_id uuid, registration_id uuid);
INSERT INTO fixture_people SELECT n, gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid() FROM generate_series(1,3) n;
CREATE TEMP TABLE fixture_subjects (n int PRIMARY KEY, subject_id uuid, offering_id uuid, enrollment_id uuid);
INSERT INTO fixture_subjects SELECT n, gen_random_uuid(), gen_random_uuid(), gen_random_uuid() FROM generate_series(1,128) n;
CREATE TEMP TABLE fixture_context (branch_id uuid, term_id uuid);
INSERT INTO fixture_context VALUES (gen_random_uuid(), gen_random_uuid());

INSERT INTO users (id, auth_id, email, name, updated_at)
SELECT user_id, gen_random_uuid()::text, 'fixture-' || n || '@example.invalid', 'Synthetic student ' || n, now() FROM fixture_people;
INSERT INTO branches (id, name, code) SELECT branch_id, 'Synthetic branch', 'TEST' FROM fixture_context;
INSERT INTO student_profiles (id, user_id, branch_id, current_semester, student_group, updated_at)
SELECT p.profile_id, p.user_id, c.branch_id, p.n, 'A', now() FROM fixture_people p CROSS JOIN fixture_context c;
INSERT INTO subjects (id, branch_id, semester, code, name)
SELECT s.subject_id, c.branch_id, ((s.n - 1) % 8) + 1, 'TEST' || lpad(s.n::text, 3, '0'), 'Synthetic subject ' || s.n FROM fixture_subjects s CROSS JOIN fixture_context c;
INSERT INTO academic_terms (id, name, code, starts_on, ends_on)
SELECT term_id, 'Synthetic term', 'FIXTURE', '2026-01-01', '2026-12-31' FROM fixture_context;
INSERT INTO student_enrollments (id, student_profile_id, branch_id, admission_no, start_date, updated_at)
SELECT p.enrollment_id, p.profile_id, c.branch_id, 'fixture-' || p.n, '2026-01-01', now() FROM fixture_people p CROSS JOIN fixture_context c;
INSERT INTO student_term_registrations (id, student_enrollment_id, academic_term_id)
SELECT p.registration_id, p.enrollment_id, c.term_id FROM fixture_people p CROSS JOIN fixture_context c;
INSERT INTO course_offerings (id, academic_term_id, subject_id, updated_at)
SELECT s.offering_id, c.term_id, s.subject_id, now() FROM fixture_subjects s CROSS JOIN fixture_context c WHERE s.n <= 14;
INSERT INTO subject_enrollments (id, course_offering_id, term_registration_id, academic_term_id)
SELECT s.enrollment_id, s.offering_id, p.registration_id, c.term_id
FROM fixture_subjects s JOIN fixture_people p ON p.n = ((s.n - 1) % 3) + 1 CROSS JOIN fixture_context c WHERE s.n <= 14;
CREATE TEMP TABLE fixture_sessions (n int PRIMARY KEY, id uuid);
INSERT INTO fixture_sessions SELECT n, gen_random_uuid() FROM generate_series(1,2) n;
INSERT INTO class_sessions (id, course_offering_id, created_by_user_id, session_date, start_time, end_time, updated_at)
SELECT sess.id, s.offering_id, p.user_id, '2026-02-01', '09:00', '10:00', now()
FROM fixture_sessions sess JOIN fixture_subjects s ON s.n = sess.n JOIN fixture_people p ON p.n = sess.n;
INSERT INTO attendance_records (id, course_offering_id, subject_enrollment_id, class_session_id, reporting_user_id, status, updated_at)
SELECT gen_random_uuid(), s.offering_id, s.enrollment_id, sess.id, p.user_id,
  CASE WHEN sess.n = 1 THEN 'PRESENT'::"AttendanceStatus" ELSE 'ABSENT'::"AttendanceStatus" END, now()
FROM fixture_sessions sess JOIN fixture_subjects s ON s.n = sess.n JOIN fixture_people p ON p.n = sess.n;
