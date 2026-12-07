-- CSE-only attendance profile: store the student's group alongside semester.
ALTER TABLE "student_profiles"
  ADD COLUMN "student_group" VARCHAR(8);

CREATE INDEX "student_profiles_branch_id_student_group_idx"
  ON "student_profiles"("branch_id", "student_group");
