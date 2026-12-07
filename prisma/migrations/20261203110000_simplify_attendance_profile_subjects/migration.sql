-- Additive attendance-only profile and subject scope. Existing academic and attendance rows are retained.
--
-- Idempotent on purpose: this migration was first attempted before it was
-- corrected, so some statements may already have taken effect. The unique key
-- on subjects.code was created as an INDEX by the initial migration, not as a
-- table constraint.
ALTER TABLE "student_profiles"
  ADD COLUMN IF NOT EXISTS "branch_id" UUID,
  ADD COLUMN IF NOT EXISTS "current_semester" INTEGER;

ALTER TABLE "subjects"
  ADD COLUMN IF NOT EXISTS "branch_id" UUID,
  ADD COLUMN IF NOT EXISTS "semester" INTEGER,
  ADD COLUMN IF NOT EXISTS "provisional" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "student_enrollments"
  ALTER COLUMN "university_id" DROP NOT NULL,
  ALTER COLUMN "college_id" DROP NOT NULL,
  ALTER COLUMN "programme_id" DROP NOT NULL;

DROP INDEX IF EXISTS "subjects_code_key";
CREATE UNIQUE INDEX IF NOT EXISTS "subjects_branch_id_semester_code_key"
  ON "subjects"("branch_id", "semester", "code");
CREATE INDEX IF NOT EXISTS "subjects_branch_id_semester_idx"
  ON "subjects"("branch_id", "semester");
CREATE INDEX IF NOT EXISTS "student_profiles_branch_id_idx"
  ON "student_profiles"("branch_id");

ALTER TABLE "student_profiles"
  DROP CONSTRAINT IF EXISTS "student_profiles_branch_id_fkey";
ALTER TABLE "student_profiles"
  ADD CONSTRAINT "student_profiles_branch_id_fkey"
  FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "subjects"
  DROP CONSTRAINT IF EXISTS "subjects_branch_id_fkey";
ALTER TABLE "subjects"
  ADD CONSTRAINT "subjects_branch_id_fkey"
  FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
