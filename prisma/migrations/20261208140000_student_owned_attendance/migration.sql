-- Additive copy; legacy records remain intact.
BEGIN;
-- Existing profiles keep an unknown admission year until the student enters it.
ALTER TABLE "student_profiles" ADD COLUMN "admission_year" INTEGER;
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_admission_year_check" CHECK ("admission_year" IS NULL OR "admission_year" BETWEEN 1900 AND 2100);
-- CreateTable
CREATE TABLE "student_semesters" (
    "id" UUID NOT NULL,
    "student_profile_id" UUID NOT NULL,
    "semester" INTEGER NOT NULL,
    "cycle_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_semesters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_subjects" (
    "id" UUID NOT NULL,
    "student_semester_id" UUID NOT NULL,
    "student_profile_id" UUID NOT NULL,
    "subject_code" TEXT NOT NULL,
    "subject_name" TEXT NOT NULL,
    "section" TEXT,
    "section_key" TEXT NOT NULL DEFAULT 'n:',
    "status" "SubjectEnrollmentStatus" NOT NULL DEFAULT 'REGISTERED',
    "legacy_subject_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_attendance_baselines" (
    "id" UUID NOT NULL,
    "student_subject_id" UUID NOT NULL,
    "attended" INTEGER NOT NULL,
    "conducted" INTEGER NOT NULL,
    "cutoff_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "personal_attendance_baselines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_attendance_records" (
    "id" UUID NOT NULL,
    "student_subject_id" UUID NOT NULL,
    "session_date" DATE NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "legacy_entry_source" "AttendanceEntrySource",
    "legacy_verification" "AttendanceVerificationStatus",
    "legacy_reporter_id" UUID,
    "legacy_session_status" "SessionStatus",
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "personal_attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_changes" (
    "id" UUID NOT NULL,
    "record_id" UUID,
    "baseline_id" UUID,
    "kind" TEXT NOT NULL,
    "previous" JSONB NOT NULL,
    "next" JSONB,
    "actor_user_id" UUID,
    "reason" TEXT,
    "legacy_key" TEXT,
    "changed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_timetable_entries" (
    "id" UUID NOT NULL,
    "student_subject_id" UUID NOT NULL,
    "schedule_key" TEXT NOT NULL DEFAULT 'current',
    "weekday" "Weekday" NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "location" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "personal_timetable_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_timetable_exceptions" (
    "id" UUID NOT NULL,
    "student_profile_id" UUID NOT NULL,
    "student_subject_id" UUID,
    "semester" INTEGER,
    "exception_date" DATE NOT NULL,
    "type" TEXT NOT NULL,
    "start_time" TIME(6),
    "end_time" TIME(6),
    "reason" TEXT,
    "legacy_timetable_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "personal_timetable_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "student_semesters_student_profile_id_semester_idx" ON "student_semesters"("student_profile_id", "semester");

-- CreateIndex
CREATE UNIQUE INDEX "student_semesters_student_profile_id_semester_cycle_key_key" ON "student_semesters"("student_profile_id", "semester", "cycle_key");

-- CreateIndex
CREATE UNIQUE INDEX "student_semesters_id_student_profile_id_key" ON "student_semesters"("id", "student_profile_id");

-- CreateIndex
CREATE INDEX "student_subjects_student_profile_id_idx" ON "student_subjects"("student_profile_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_subjects_student_semester_id_subject_code_section_key" ON "student_subjects"("student_semester_id", "subject_code", "section_key");

-- CreateIndex
CREATE UNIQUE INDEX "student_subjects_id_student_profile_id_key" ON "student_subjects"("id", "student_profile_id");

-- CreateIndex
CREATE UNIQUE INDEX "personal_attendance_baselines_student_subject_id_key" ON "personal_attendance_baselines"("student_subject_id");

-- CreateIndex
CREATE INDEX "personal_attendance_records_student_subject_id_session_date_idx" ON "personal_attendance_records"("student_subject_id", "session_date");

-- CreateIndex
CREATE UNIQUE INDEX "personal_attendance_records_student_subject_id_session_date_key" ON "personal_attendance_records"("student_subject_id", "session_date", "start_time", "end_time");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_changes_legacy_key_key" ON "attendance_changes"("legacy_key");

-- CreateIndex
CREATE INDEX "attendance_changes_record_id_changed_at_idx" ON "attendance_changes"("record_id", "changed_at");

-- CreateIndex
CREATE INDEX "attendance_changes_baseline_id_changed_at_idx" ON "attendance_changes"("baseline_id", "changed_at");

-- CreateIndex
CREATE UNIQUE INDEX "personal_timetable_entries_student_subject_id_weekday_start_key" ON "personal_timetable_entries"("student_subject_id", "schedule_key", "weekday", "start_time", "end_time");

-- CreateIndex
CREATE INDEX "personal_timetable_exceptions_student_profile_id_exception__idx" ON "personal_timetable_exceptions"("student_profile_id", "exception_date");

-- AddForeignKey
ALTER TABLE "student_semesters" ADD CONSTRAINT "student_semesters_student_profile_id_fkey" FOREIGN KEY ("student_profile_id") REFERENCES "student_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_subjects" ADD CONSTRAINT "student_subjects_student_semester_id_student_profile_id_fkey" FOREIGN KEY ("student_semester_id", "student_profile_id") REFERENCES "student_semesters"("id", "student_profile_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_attendance_baselines" ADD CONSTRAINT "personal_attendance_baselines_student_subject_id_fkey" FOREIGN KEY ("student_subject_id") REFERENCES "student_subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_attendance_records" ADD CONSTRAINT "personal_attendance_records_student_subject_id_fkey" FOREIGN KEY ("student_subject_id") REFERENCES "student_subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_changes" ADD CONSTRAINT "attendance_changes_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "personal_attendance_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_changes" ADD CONSTRAINT "attendance_changes_baseline_id_fkey" FOREIGN KEY ("baseline_id") REFERENCES "personal_attendance_baselines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_timetable_entries" ADD CONSTRAINT "personal_timetable_entries_student_subject_id_fkey" FOREIGN KEY ("student_subject_id") REFERENCES "student_subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_timetable_exceptions" ADD CONSTRAINT "personal_timetable_exceptions_student_profile_id_fkey" FOREIGN KEY ("student_profile_id") REFERENCES "student_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_timetable_exceptions" ADD CONSTRAINT "personal_timetable_exceptions_student_subject_id_student_p_fkey" FOREIGN KEY ("student_subject_id", "student_profile_id") REFERENCES "student_subjects"("id", "student_profile_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Block legacy writes during the copy. Keep the app in maintenance mode until cutover.
LOCK TABLE student_profiles, student_enrollments, student_term_registrations,
  subjects, course_offerings, subject_enrollments, class_sessions,
  attendance_records, attendance_corrections, attendance_baselines,
  attendance_baseline_revisions, timetables, timetable_entries, timetable_exceptions
  IN SHARE ROW EXCLUSIVE MODE;

DO $check$
BEGIN
  IF EXISTS (SELECT 1 FROM subject_enrollments se JOIN course_offerings co ON co.id = se.course_offering_id JOIN subjects s ON s.id = co.subject_id WHERE s.semester IS NULL OR s.semester NOT BETWEEN 1 AND 8) THEN
    RAISE EXCEPTION 'Cannot copy an enrollment without a valid semester';
  END IF;
  IF EXISTS (SELECT 1 FROM attendance_baselines b JOIN attendance_records ar ON ar.subject_enrollment_id = b.subject_enrollment_id JOIN class_sessions cs ON cs.id = ar.class_session_id WHERE cs.session_date <= b.cutoff_date) THEN
    RAISE EXCEPTION 'Cannot copy overlapping baseline and attendance records';
  END IF;
  IF EXISTS (
    SELECT te.id FROM timetable_entries te JOIN timetables t ON t.id = te.timetable_id
    LEFT JOIN subject_enrollments se ON se.course_offering_id = te.course_offering_id
    LEFT JOIN student_term_registrations tr ON tr.id = se.term_registration_id AND tr.academic_term_id = t.academic_term_id
    LEFT JOIN student_enrollments en ON en.id = tr.student_enrollment_id AND en.student_profile_id = t.student_profile_id
    GROUP BY te.id HAVING count(en.id) <> 1
  ) THEN RAISE EXCEPTION 'Cannot uniquely associate a timetable entry with a student enrollment'; END IF;
END $check$;

ALTER TABLE student_semesters ADD CONSTRAINT student_semesters_number_check CHECK (semester BETWEEN 1 AND 8);
ALTER TABLE student_subjects ADD CONSTRAINT student_subjects_section_key_check CHECK ((section IS NULL AND section_key = 'n:') OR (section IS NOT NULL AND section_key = 's:' || section));
ALTER TABLE personal_attendance_baselines ADD CONSTRAINT personal_baselines_counts_check CHECK (attended >= 0 AND conducted >= attended);
ALTER TABLE personal_attendance_records ADD CONSTRAINT personal_records_time_check CHECK (end_time > start_time);
ALTER TABLE personal_timetable_entries ADD CONSTRAINT personal_timetable_time_check CHECK (end_time > start_time);
ALTER TABLE personal_timetable_exceptions ADD CONSTRAINT personal_exception_semester_check CHECK (semester IS NULL OR semester BETWEEN 1 AND 8);
ALTER TABLE attendance_changes ADD CONSTRAINT attendance_changes_target_check CHECK ((record_id IS NULL) <> (baseline_id IS NULL));

INSERT INTO student_semesters (id, student_profile_id, semester, cycle_key, created_at)
SELECT gen_random_uuid(), grouped.student_profile_id, grouped.semester, grouped.cycle_key, grouped.created_at
FROM (
  SELECT en.student_profile_id, s.semester, tr.id::text AS cycle_key, min(se.created_at) AS created_at
  FROM subject_enrollments se JOIN student_term_registrations tr ON tr.id = se.term_registration_id
  JOIN student_enrollments en ON en.id = tr.student_enrollment_id
  JOIN course_offerings co ON co.id = se.course_offering_id JOIN subjects s ON s.id = co.subject_id
  GROUP BY en.student_profile_id, s.semester, tr.id
) grouped;

INSERT INTO student_subjects (id, student_semester_id, student_profile_id, subject_code, subject_name, section, section_key, status, legacy_subject_id, created_at)
SELECT se.id, ss.id, en.student_profile_id, s.code, s.name, co.section, CASE WHEN co.section IS NULL THEN 'n:' ELSE 's:' || co.section END, se.status, s.id, se.created_at
FROM subject_enrollments se JOIN student_term_registrations tr ON tr.id = se.term_registration_id
JOIN student_enrollments en ON en.id = tr.student_enrollment_id JOIN course_offerings co ON co.id = se.course_offering_id
JOIN subjects s ON s.id = co.subject_id
JOIN student_semesters ss ON ss.student_profile_id = en.student_profile_id AND ss.semester = s.semester AND ss.cycle_key = tr.id::text;

INSERT INTO personal_attendance_baselines (id, student_subject_id, attended, conducted, cutoff_date, created_at, updated_at)
SELECT id, subject_enrollment_id, attended, conducted, cutoff_date, created_at, updated_at FROM attendance_baselines;

INSERT INTO personal_attendance_records (id, student_subject_id, session_date, start_time, end_time, status, legacy_entry_source, legacy_verification, legacy_reporter_id, legacy_session_status, created_at, updated_at)
SELECT ar.id, ar.subject_enrollment_id, cs.session_date, cs.start_time, cs.end_time, ar.status, ar.entry_source, ar.verification_status, ar.reporting_user_id, cs.status, ar.created_at, ar.updated_at
FROM attendance_records ar JOIN class_sessions cs ON cs.id = ar.class_session_id;

INSERT INTO attendance_changes (id, record_id, kind, previous, next, actor_user_id, reason, legacy_key, changed_at)
SELECT gen_random_uuid(), c.attendance_record_id, 'STATUS',
  jsonb_build_object('status', c.previous_status, 'verification', c.previous_verification),
  jsonb_build_object('status', c.new_status, 'verification', c.new_verification),
  c.actor_user_id, c.reason, 'correction:' || c.id::text, c.corrected_at FROM attendance_corrections c;

INSERT INTO attendance_changes (id, baseline_id, kind, previous, legacy_key, changed_at)
SELECT gen_random_uuid(), r.baseline_id, 'BASELINE',
  jsonb_build_object('attended', r.attended, 'conducted', r.conducted, 'cutoffDate', r.cutoff_date),
  'baseline:' || r.id::text, r.changed_at FROM attendance_baseline_revisions r;

INSERT INTO personal_timetable_entries (id, student_subject_id, schedule_key, weekday, start_time, end_time, location, created_at)
SELECT te.id, se.id, t.id::text, te.weekday, te.start_time, te.end_time, te.location, te.created_at
FROM timetable_entries te JOIN timetables t ON t.id = te.timetable_id
JOIN subject_enrollments se ON se.course_offering_id = te.course_offering_id
JOIN student_term_registrations tr ON tr.id = se.term_registration_id AND tr.academic_term_id = t.academic_term_id
JOIN student_enrollments en ON en.id = tr.student_enrollment_id AND en.student_profile_id = t.student_profile_id;

INSERT INTO personal_timetable_exceptions (id, student_profile_id, semester, exception_date, type, reason, legacy_timetable_id, created_at)
SELECT e.id, t.student_profile_id,
  (SELECT CASE WHEN count(*) > 0 AND min(s.semester) = max(s.semester) THEN min(s.semester) ELSE NULL END
   FROM timetable_entries te JOIN course_offerings co ON co.id = te.course_offering_id JOIN subjects s ON s.id = co.subject_id
   WHERE te.timetable_id = t.id),
  e.exception_date, e.type::text, e.reason, t.id, e.created_at
FROM timetable_exceptions e JOIN timetables t ON t.id = e.timetable_id;

-- The same subject row lock serializes baseline and attendance mutations.
CREATE FUNCTION check_personal_baseline_overlap() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  PERFORM 1 FROM student_subjects WHERE id = NEW.student_subject_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM personal_attendance_records WHERE student_subject_id = NEW.student_subject_id AND session_date <= NEW.cutoff_date) THEN
    RAISE EXCEPTION 'Attendance overlaps baseline cutoff' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER personal_baseline_overlap BEFORE INSERT OR UPDATE OF student_subject_id, cutoff_date ON personal_attendance_baselines FOR EACH ROW EXECUTE FUNCTION check_personal_baseline_overlap();

CREATE FUNCTION check_personal_record_overlap() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  PERFORM 1 FROM student_subjects WHERE id = NEW.student_subject_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM personal_attendance_baselines WHERE student_subject_id = NEW.student_subject_id AND cutoff_date >= NEW.session_date) THEN
    RAISE EXCEPTION 'Attendance overlaps baseline cutoff' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER personal_record_overlap BEFORE INSERT OR UPDATE OF student_subject_id, session_date ON personal_attendance_records FOR EACH ROW EXECUTE FUNCTION check_personal_record_overlap();

CREATE FUNCTION check_personal_exception_semester() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF NEW.student_subject_id IS NOT NULL AND NEW.semester IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM student_subjects s JOIN student_semesters sm ON sm.id = s.student_semester_id
    WHERE s.id = NEW.student_subject_id AND s.student_profile_id = NEW.student_profile_id AND sm.semester = NEW.semester
  ) THEN
    RAISE EXCEPTION 'Timetable exception subject does not belong to the semester' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER personal_exception_semester BEFORE INSERT OR UPDATE OF student_subject_id, student_profile_id, semester ON personal_timetable_exceptions FOR EACH ROW EXECUTE FUNCTION check_personal_exception_semester();

-- Revoke client-facing privileges and fail if they remain through inheritance.
DO $security$
DECLARE tab text; role_name text; privilege_name text; target regclass; columns_sql text;
  table_privileges text[] := ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'];
BEGIN
  IF current_setting('server_version_num')::integer >= 170000 THEN
    table_privileges := array_append(table_privileges, 'MAINTAIN');
  END IF;
  FOREACH tab IN ARRAY ARRAY['student_semesters','student_subjects','personal_attendance_baselines','personal_attendance_records','attendance_changes','personal_timetable_entries','personal_timetable_exceptions'] LOOP
    target := to_regclass(format('public.%I', tab));
    SELECT string_agg(quote_ident(attname), ', ') INTO columns_sql FROM pg_attribute WHERE attrelid = target AND attnum > 0 AND NOT attisdropped;
    FOREACH role_name IN ARRAY ARRAY['PUBLIC','anon','authenticated'] LOOP
      IF role_name = 'PUBLIC' OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
        EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE %s FROM %s', target, CASE WHEN role_name = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(role_name) END);
        EXECUTE format('REVOKE ALL PRIVILEGES (%s) ON TABLE %s FROM %s', columns_sql, target, CASE WHEN role_name = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(role_name) END);
      END IF;
    END LOOP;
    FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
        FOREACH privilege_name IN ARRAY table_privileges LOOP
          IF has_table_privilege(role_name, target, privilege_name) THEN RAISE EXCEPTION 'Client role % retains % on %', role_name, privilege_name, tab; END IF;
        END LOOP;
        FOREACH privilege_name IN ARRAY ARRAY['SELECT','INSERT','UPDATE','REFERENCES'] LOOP
          IF has_any_column_privilege(role_name, target, privilege_name) THEN RAISE EXCEPTION 'Client role % retains column % on %', role_name, privilege_name, tab; END IF;
        END LOOP;
      END IF;
    END LOOP;
  END LOOP;
END $security$;
REVOKE ALL ON FUNCTION check_personal_baseline_overlap() FROM PUBLIC;
REVOKE ALL ON FUNCTION check_personal_record_overlap() FROM PUBLIC;
REVOKE ALL ON FUNCTION check_personal_exception_semester() FROM PUBLIC;
DO $function_security$
DECLARE role_name text; function_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      FOREACH function_name IN ARRAY ARRAY['check_personal_baseline_overlap','check_personal_record_overlap','check_personal_exception_semester'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%I() FROM %I', function_name, role_name);
        IF has_function_privilege(role_name, format('public.%I()', function_name), 'EXECUTE') THEN
          RAISE EXCEPTION 'Client role % retains EXECUTE on %', role_name, function_name;
        END IF;
      END LOOP;
    END IF;
  END LOOP;
END $function_security$;
COMMIT;
