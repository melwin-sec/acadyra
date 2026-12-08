-- DESTRUCTIVE REHEARSAL ONLY: run with ON_ERROR_STOP in the seeded disposable
-- loopback acadyra_test database. The transaction is always rolled back.
-- This is not an approved migration or a claim that production data is empty.
BEGIN;
DO $test$
BEGIN
  IF current_database() <> 'acadyra_test' OR inet_server_addr() NOT IN ('127.0.0.1'::inet, '::1'::inet) THEN
    RAISE EXCEPTION 'Run only on the disposable loopback acadyra_test database';
  END IF;
  IF (SELECT count(*) FROM subjects) <> 128 OR (SELECT count(*) FROM curriculum_choice_options) <> 87 THEN
    RAISE EXCEPTION 'The disposable CSE seed is required for this rehearsal';
  END IF;
END
$test$;

INSERT INTO users (id, auth_id, email, updated_at) VALUES
  ('ec000000-0000-4000-8000-000000000001', 'fixture-student-one', 'fixture-one@example.invalid', now()),
  ('ec000000-0000-4000-8000-000000000002', 'fixture-student-two', 'fixture-two@example.invalid', now());
INSERT INTO student_profiles (id, user_id, branch_id, current_semester, updated_at)
SELECT 'ed000000-0000-4000-8000-000000000001'::uuid, 'ec000000-0000-4000-8000-000000000001'::uuid, id, 1, now() FROM branches WHERE code = 'CS'
UNION ALL SELECT 'ed000000-0000-4000-8000-000000000002'::uuid, 'ec000000-0000-4000-8000-000000000002'::uuid, id, 1, now() FROM branches WHERE code = 'CS';
INSERT INTO academic_terms (id, name, code, starts_on, ends_on)
VALUES ('ee000000-0000-4000-8000-000000000001', 'Fixture', '__SECURITY_FIXTURE__', '2026-01-01', '2026-12-31');
INSERT INTO student_enrollments (id, student_profile_id, branch_id, admission_no, start_date, updated_at)
SELECT 'ef000000-0000-4000-8000-000000000001'::uuid, 'ed000000-0000-4000-8000-000000000001'::uuid, id, 'fixture-one', '2026-01-01'::date, now() FROM branches WHERE code = 'CS'
UNION ALL SELECT 'ef000000-0000-4000-8000-000000000002'::uuid, 'ed000000-0000-4000-8000-000000000002'::uuid, id, 'fixture-two', '2026-01-01'::date, now() FROM branches WHERE code = 'CS';
INSERT INTO student_term_registrations (id, student_enrollment_id, academic_term_id) VALUES
  ('f0000000-0000-4000-8000-000000000001', 'ef000000-0000-4000-8000-000000000001', 'ee000000-0000-4000-8000-000000000001'),
  ('f0000000-0000-4000-8000-000000000002', 'ef000000-0000-4000-8000-000000000002', 'ee000000-0000-4000-8000-000000000001');
INSERT INTO course_offerings (id, academic_term_id, subject_id, updated_at)
SELECT 'f1000000-0000-4000-8000-000000000001', 'ee000000-0000-4000-8000-000000000001', id, now()
FROM subjects WHERE semester = 1 AND code = 'GAMAT101';
INSERT INTO subject_enrollments (id, course_offering_id, term_registration_id, academic_term_id) VALUES
  ('f2000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'ee000000-0000-4000-8000-000000000001'),
  ('f2000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000002', 'ee000000-0000-4000-8000-000000000001');
INSERT INTO class_sessions (id, course_offering_id, created_by_user_id, session_date, start_time, end_time, updated_at)
VALUES ('f3000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 'ec000000-0000-4000-8000-000000000001', '2026-05-01', '09:00', '10:00', now());
INSERT INTO attendance_records (id, course_offering_id, subject_enrollment_id, class_session_id, reporting_user_id, status, updated_at)
VALUES ('f4000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 'f2000000-0000-4000-8000-000000000001', 'f3000000-0000-4000-8000-000000000001', 'ec000000-0000-4000-8000-000000000001', 'PRESENT', now());

-- Candidate removal only; production rows, consumers and provenance are unknown.
DROP TABLE curriculum_subjects, programme_curricula, verification_records, data_sources, user_roles, roles;
ALTER TABLE curriculum_choice_groups
  DROP COLUMN credit_value_kind, DROP COLUMN credits, DROP COLUMN minimum_credits,
  DROP COLUMN maximum_credits, DROP COLUMN course_type, DROP COLUMN course_category,
  DROP COLUMN lecture_hours, DROP COLUMN tutorial_hours, DROP COLUMN practical_hours, DROP COLUMN project_hours;
ALTER TABLE curriculum_choice_options
  DROP COLUMN credit_value_kind, DROP COLUMN credits, DROP COLUMN minimum_credits, DROP COLUMN maximum_credits;

DO $test$
BEGIN
  IF (SELECT count(*) FROM curriculum_choice_groups) <> 16 OR
     (SELECT count(*) FROM curriculum_choice_options) <> 87 OR
     (SELECT count(*) FROM subjects) <> 128 THEN
    RAISE EXCEPTION 'Subject allocation data changed';
  END IF;
  IF (SELECT count(*) FROM attendance_records a
      JOIN subject_enrollments se ON se.id = a.subject_enrollment_id
      JOIN student_term_registrations tr ON tr.id = se.term_registration_id
      JOIN student_enrollments en ON en.id = tr.student_enrollment_id
      WHERE en.student_profile_id = 'ed000000-0000-4000-8000-000000000001') <> 1 OR
     (SELECT count(*) FROM attendance_records a
      JOIN subject_enrollments se ON se.id = a.subject_enrollment_id
      JOIN student_term_registrations tr ON tr.id = se.term_registration_id
      JOIN student_enrollments en ON en.id = tr.student_enrollment_id
      WHERE en.student_profile_id = 'ed000000-0000-4000-8000-000000000002') <> 0 THEN
    RAISE EXCEPTION 'Attendance ownership or history changed';
  END IF;
END
$test$;
ROLLBACK;
