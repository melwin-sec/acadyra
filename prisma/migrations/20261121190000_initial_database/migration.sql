-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RoleName" AS ENUM ('STUDENT', 'FACULTY', 'ADMIN');

-- CreateEnum
CREATE TYPE "CurriculumStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'WITHDRAWN', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "TermRegistrationStatus" AS ENUM ('REGISTERED', 'COMPLETED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "SubjectEnrollmentStatus" AS ENUM ('REGISTERED', 'COMPLETED', 'WITHDRAWN', 'AUDIT');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'LATE', 'EXCUSED');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('PROPOSED', 'CONFIRMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AttendanceVerificationStatus" AS ENUM ('UNVERIFIED', 'VERIFIED', 'DISPUTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AttendanceEntrySource" AS ENUM ('MANUAL', 'IMPORT', 'DEVICE', 'SYSTEM');

-- CreateEnum
CREATE TYPE "Weekday" AS ENUM ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY');

-- CreateEnum
CREATE TYPE "TimetableExceptionType" AS ENUM ('CANCELLED', 'RESCHEDULED', 'ROOM_CHANGED');

-- CreateEnum
CREATE TYPE "VerificationRecordStatus" AS ENUM ('PENDING', 'VERIFIED', 'DISPUTED', 'REJECTED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "auth_id" VARCHAR(36) NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "name" "RoleName" NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id","role_id")
);

-- CreateTable
CREATE TABLE "universities" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "universities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "colleges" (
    "id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "colleges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programmes" (
    "id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programmes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branches" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regulations" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "effective_from" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "regulations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subjects" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curricula" (
    "id" UUID NOT NULL,
    "regulation_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "CurriculumStatus" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "curricula_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curriculum_subjects" (
    "id" UUID NOT NULL,
    "curriculum_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "semester" INTEGER NOT NULL,
    "credits" DECIMAL(4,1) NOT NULL,
    "is_mandatory" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "curriculum_subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_terms" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_enrollments" (
    "id" UUID NOT NULL,
    "student_profile_id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "college_id" UUID NOT NULL,
    "programme_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "curriculum_id" UUID,
    "admission_no" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_term_registrations" (
    "id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "academic_term_id" UUID NOT NULL,
    "status" "TermRegistrationStatus" NOT NULL DEFAULT 'REGISTERED',
    "registered_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_term_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_offerings" (
    "id" UUID NOT NULL,
    "academic_term_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "section" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "course_offerings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subject_enrollments" (
    "id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "term_registration_id" UUID NOT NULL,
    "academic_term_id" UUID NOT NULL,
    "status" "SubjectEnrollmentStatus" NOT NULL DEFAULT 'REGISTERED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subject_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "class_sessions" (
    "id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "created_by_user_id" UUID NOT NULL,
    "session_date" DATE NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'PROPOSED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "class_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_records" (
    "id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "subject_enrollment_id" UUID NOT NULL,
    "class_session_id" UUID NOT NULL,
    "reporting_user_id" UUID NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "entry_source" "AttendanceEntrySource" NOT NULL DEFAULT 'MANUAL',
    "verification_status" "AttendanceVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_corrections" (
    "id" UUID NOT NULL,
    "attendance_record_id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "previous_status" "AttendanceStatus" NOT NULL,
    "new_status" "AttendanceStatus" NOT NULL,
    "previous_verification" "AttendanceVerificationStatus" NOT NULL,
    "new_verification" "AttendanceVerificationStatus" NOT NULL,
    "reason" TEXT NOT NULL,
    "corrected_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_corrections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timetables" (
    "id" UUID NOT NULL,
    "student_profile_id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "academic_term_id" UUID NOT NULL,
    "curriculum_id" UUID,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "timetables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timetable_entries" (
    "id" UUID NOT NULL,
    "timetable_id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "weekday" "Weekday" NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "location" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetable_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timetable_exceptions" (
    "id" UUID NOT NULL,
    "timetable_id" UUID NOT NULL,
    "exception_date" DATE NOT NULL,
    "type" "TimetableExceptionType" NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetable_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_sources" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "external_url" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_records" (
    "id" UUID NOT NULL,
    "data_source_id" UUID NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "status" "VerificationRecordStatus" NOT NULL DEFAULT 'PENDING',
    "evidence_url" TEXT,
    "notes" TEXT,
    "verified_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_auth_id_key" ON "users"("auth_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_user_id_key" ON "student_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE UNIQUE INDEX "universities_code_key" ON "universities"("code");

-- CreateIndex
CREATE INDEX "colleges_name_idx" ON "colleges"("name");

-- CreateIndex
CREATE UNIQUE INDEX "colleges_university_id_code_key" ON "colleges"("university_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "programmes_university_id_code_key" ON "programmes"("university_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "branches_code_key" ON "branches"("code");

-- CreateIndex
CREATE UNIQUE INDEX "regulations_code_key" ON "regulations"("code");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_code_key" ON "subjects"("code");

-- CreateIndex
CREATE INDEX "curricula_status_published_at_idx" ON "curricula"("status", "published_at");

-- CreateIndex
CREATE UNIQUE INDEX "curricula_regulation_id_branch_id_version_key" ON "curricula"("regulation_id", "branch_id", "version");

-- CreateIndex
CREATE INDEX "curriculum_subjects_curriculum_id_semester_idx" ON "curriculum_subjects"("curriculum_id", "semester");

-- CreateIndex
CREATE UNIQUE INDEX "curriculum_subjects_curriculum_id_subject_id_key" ON "curriculum_subjects"("curriculum_id", "subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "academic_terms_code_key" ON "academic_terms"("code");

-- CreateIndex
CREATE INDEX "academic_terms_starts_on_ends_on_idx" ON "academic_terms"("starts_on", "ends_on");

-- CreateIndex
CREATE INDEX "student_enrollments_student_profile_id_status_idx" ON "student_enrollments"("student_profile_id", "status");

-- CreateIndex
CREATE INDEX "student_enrollments_college_id_branch_id_idx" ON "student_enrollments"("college_id", "branch_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_enrollments_student_profile_id_admission_no_key" ON "student_enrollments"("student_profile_id", "admission_no");

-- CreateIndex
CREATE INDEX "student_term_registrations_academic_term_id_status_idx" ON "student_term_registrations"("academic_term_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "student_term_registrations_student_enrollment_id_academic_t_key" ON "student_term_registrations"("student_enrollment_id", "academic_term_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_term_registrations_id_academic_term_id_key" ON "student_term_registrations"("id", "academic_term_id");

-- CreateIndex
CREATE INDEX "course_offerings_subject_id_academic_term_id_idx" ON "course_offerings"("subject_id", "academic_term_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_offerings_academic_term_id_subject_id_section_key" ON "course_offerings"("academic_term_id", "subject_id", "section");

-- CreateIndex
CREATE UNIQUE INDEX "course_offerings_id_academic_term_id_key" ON "course_offerings"("id", "academic_term_id");

-- CreateIndex
CREATE INDEX "subject_enrollments_course_offering_id_status_idx" ON "subject_enrollments"("course_offering_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "subject_enrollments_term_registration_id_course_offering_id_key" ON "subject_enrollments"("term_registration_id", "course_offering_id");

-- CreateIndex
CREATE UNIQUE INDEX "subject_enrollments_id_course_offering_id_key" ON "subject_enrollments"("id", "course_offering_id");

-- CreateIndex
CREATE INDEX "class_sessions_course_offering_id_session_date_idx" ON "class_sessions"("course_offering_id", "session_date");

-- CreateIndex
CREATE UNIQUE INDEX "class_sessions_course_offering_id_session_date_start_time_e_key" ON "class_sessions"("course_offering_id", "session_date", "start_time", "end_time");

-- CreateIndex
CREATE UNIQUE INDEX "class_sessions_id_course_offering_id_key" ON "class_sessions"("id", "course_offering_id");

-- CreateIndex
CREATE INDEX "attendance_records_course_offering_id_class_session_id_idx" ON "attendance_records"("course_offering_id", "class_session_id");

-- CreateIndex
CREATE INDEX "attendance_records_reporting_user_id_created_at_idx" ON "attendance_records"("reporting_user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_records_subject_enrollment_id_class_session_id_key" ON "attendance_records"("subject_enrollment_id", "class_session_id");

-- CreateIndex
CREATE INDEX "attendance_corrections_attendance_record_id_corrected_at_idx" ON "attendance_corrections"("attendance_record_id", "corrected_at");

-- CreateIndex
CREATE INDEX "timetables_student_profile_id_academic_term_id_idx" ON "timetables"("student_profile_id", "academic_term_id");

-- CreateIndex
CREATE INDEX "timetable_entries_course_offering_id_weekday_idx" ON "timetable_entries"("course_offering_id", "weekday");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_entries_timetable_id_weekday_start_time_end_time__key" ON "timetable_entries"("timetable_id", "weekday", "start_time", "end_time", "course_offering_id");

-- CreateIndex
CREATE INDEX "timetable_exceptions_exception_date_idx" ON "timetable_exceptions"("exception_date");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_exceptions_timetable_id_exception_date_type_key" ON "timetable_exceptions"("timetable_id", "exception_date", "type");

-- CreateIndex
CREATE UNIQUE INDEX "data_sources_name_key" ON "data_sources"("name");

-- CreateIndex
CREATE INDEX "verification_records_entity_type_entity_id_idx" ON "verification_records"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "verification_records_data_source_id_status_idx" ON "verification_records"("data_source_id", "status");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_id_created_at_idx" ON "audit_logs"("actor_user_id", "created_at");

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "colleges" ADD CONSTRAINT "colleges_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programmes" ADD CONSTRAINT "programmes_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curricula" ADD CONSTRAINT "curricula_regulation_id_fkey" FOREIGN KEY ("regulation_id") REFERENCES "regulations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curricula" ADD CONSTRAINT "curricula_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_subjects" ADD CONSTRAINT "curriculum_subjects_curriculum_id_fkey" FOREIGN KEY ("curriculum_id") REFERENCES "curricula"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_subjects" ADD CONSTRAINT "curriculum_subjects_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_student_profile_id_fkey" FOREIGN KEY ("student_profile_id") REFERENCES "student_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_college_id_fkey" FOREIGN KEY ("college_id") REFERENCES "colleges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_curriculum_id_fkey" FOREIGN KEY ("curriculum_id") REFERENCES "curricula"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_term_registrations" ADD CONSTRAINT "student_term_registrations_student_enrollment_id_fkey" FOREIGN KEY ("student_enrollment_id") REFERENCES "student_enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_term_registrations" ADD CONSTRAINT "student_term_registrations_academic_term_id_fkey" FOREIGN KEY ("academic_term_id") REFERENCES "academic_terms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_offerings" ADD CONSTRAINT "course_offerings_academic_term_id_fkey" FOREIGN KEY ("academic_term_id") REFERENCES "academic_terms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_offerings" ADD CONSTRAINT "course_offerings_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_enrollments" ADD CONSTRAINT "subject_enrollments_course_offering_id_academic_term_id_fkey" FOREIGN KEY ("course_offering_id", "academic_term_id") REFERENCES "course_offerings"("id", "academic_term_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_enrollments" ADD CONSTRAINT "subject_enrollments_term_registration_id_academic_term_id_fkey" FOREIGN KEY ("term_registration_id", "academic_term_id") REFERENCES "student_term_registrations"("id", "academic_term_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sessions" ADD CONSTRAINT "class_sessions_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offerings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sessions" ADD CONSTRAINT "class_sessions_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_subject_enrollment_id_course_offering_i_fkey" FOREIGN KEY ("subject_enrollment_id", "course_offering_id") REFERENCES "subject_enrollments"("id", "course_offering_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_class_session_id_course_offering_id_fkey" FOREIGN KEY ("class_session_id", "course_offering_id") REFERENCES "class_sessions"("id", "course_offering_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_reporting_user_id_fkey" FOREIGN KEY ("reporting_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_attendance_record_id_fkey" FOREIGN KEY ("attendance_record_id") REFERENCES "attendance_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_student_profile_id_fkey" FOREIGN KEY ("student_profile_id") REFERENCES "student_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_student_enrollment_id_fkey" FOREIGN KEY ("student_enrollment_id") REFERENCES "student_enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_academic_term_id_fkey" FOREIGN KEY ("academic_term_id") REFERENCES "academic_terms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_curriculum_id_fkey" FOREIGN KEY ("curriculum_id") REFERENCES "curricula"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_timetable_id_fkey" FOREIGN KEY ("timetable_id") REFERENCES "timetables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offerings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_exceptions" ADD CONSTRAINT "timetable_exceptions_timetable_id_fkey" FOREIGN KEY ("timetable_id") REFERENCES "timetables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_records" ADD CONSTRAINT "verification_records_data_source_id_fkey" FOREIGN KEY ("data_source_id") REFERENCES "data_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- PostgreSQL cross-field constraints
ALTER TABLE "academic_terms"
    ADD CONSTRAINT "academic_terms_valid_dates"
    CHECK ("starts_on" <= "ends_on");

ALTER TABLE "student_enrollments"
    ADD CONSTRAINT "student_enrollments_valid_dates"
    CHECK ("end_date" IS NULL OR "start_date" <= "end_date");

ALTER TABLE "class_sessions"
    ADD CONSTRAINT "class_sessions_valid_times"
    CHECK ("start_time" < "end_time");

ALTER TABLE "timetable_entries"
    ADD CONSTRAINT "timetable_entries_valid_times"
    CHECK ("start_time" < "end_time");

ALTER TABLE "curricula"
    ADD CONSTRAINT "curricula_positive_version"
    CHECK ("version" > 0);

ALTER TABLE "curriculum_subjects"
    ADD CONSTRAINT "curriculum_subjects_valid_semester"
    CHECK ("semester" > 0);

ALTER TABLE "curriculum_subjects"
    ADD CONSTRAINT "curriculum_subjects_valid_credits"
    CHECK ("credits" >= 0);

-- Published curricula are immutable records.
CREATE OR REPLACE FUNCTION "prevent_published_curriculum_mutation"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' AND OLD."status" = 'PUBLISHED' THEN
        RAISE EXCEPTION 'published curricula cannot be deleted';
    END IF;

    IF TG_OP = 'UPDATE' AND OLD."status" = 'PUBLISHED' THEN
        RAISE EXCEPTION 'published curricula cannot be modified';
    END IF;

    RETURN NULL;
END;
$$;

CREATE TRIGGER "curricula_prevent_published_mutation"
BEFORE UPDATE OR DELETE ON "curricula"
FOR EACH ROW
EXECUTE FUNCTION "prevent_published_curriculum_mutation"();

CREATE OR REPLACE FUNCTION "prevent_published_curriculum_subject_mutation"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    targetCurriculumId UUID;
    targetStatus "CurriculumStatus";
BEGIN
    IF TG_OP = 'DELETE' THEN
        targetCurriculumId := OLD."curriculum_id";
    ELSE
        targetCurriculumId := NEW."curriculum_id";
    END IF;

    SELECT "status" INTO targetStatus
    FROM "curricula"
    WHERE "id" = targetCurriculumId;

    IF targetStatus = 'PUBLISHED' THEN
        RAISE EXCEPTION 'subjects in published curricula cannot be modified';
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER "curriculum_subjects_prevent_published_mutation"
BEFORE INSERT OR UPDATE OR DELETE ON "curriculum_subjects"
FOR EACH ROW
EXECUTE FUNCTION "prevent_published_curriculum_subject_mutation"();
