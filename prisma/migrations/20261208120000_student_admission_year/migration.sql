-- Existing profiles have no reliable admission year; preserve them as unknown.
ALTER TABLE "student_profiles" ADD COLUMN "admission_year" INTEGER;
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_admission_year_check"
  CHECK ("admission_year" IS NULL OR "admission_year" BETWEEN 2024 AND 2100);
