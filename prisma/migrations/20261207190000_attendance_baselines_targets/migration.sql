-- Student-specific cancellations do not change shared class sessions.
ALTER TYPE "AttendanceStatus" ADD VALUE 'CANCELLED';

ALTER TABLE "student_profiles" ADD COLUMN "attendance_target" INTEGER NOT NULL DEFAULT 75;
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_attendance_target_check" CHECK ("attendance_target" BETWEEN 75 AND 100);

CREATE TABLE "attendance_baselines" (
  "id" UUID NOT NULL PRIMARY KEY,
  "subject_enrollment_id" UUID NOT NULL UNIQUE,
  "attended" INTEGER NOT NULL,
  "conducted" INTEGER NOT NULL,
  "cutoff_date" DATE NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "attendance_baselines_counts_check" CHECK ("attended" >= 0 AND "conducted" >= "attended"),
  CONSTRAINT "attendance_baselines_enrollment_fkey" FOREIGN KEY ("subject_enrollment_id") REFERENCES "subject_enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "attendance_baseline_revisions" (
  "id" UUID NOT NULL PRIMARY KEY,
  "baseline_id" UUID NOT NULL,
  "attended" INTEGER NOT NULL,
  "conducted" INTEGER NOT NULL,
  "cutoff_date" DATE NOT NULL,
  "changed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "attendance_baseline_revisions_counts_check" CHECK ("attended" >= 0 AND "conducted" >= "attended"),
  CONSTRAINT "attendance_baseline_revisions_baseline_fkey" FOREIGN KEY ("baseline_id") REFERENCES "attendance_baselines"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "attendance_baseline_revisions_baseline_id_changed_at_idx" ON "attendance_baseline_revisions" ("baseline_id", "changed_at");
