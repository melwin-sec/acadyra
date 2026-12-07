CREATE TYPE "CurriculumContentStatus" AS ENUM ('DRAFT', 'PUBLISHED');
CREATE TYPE "CurriculumChoiceKind" AS ENUM ('COMMON_SLOT', 'ELECTIVE', 'PATHWAY', 'OPTIONAL');
CREATE TYPE "CreditValueKind" AS ENUM ('FIXED', 'CONDITIONAL', 'VARIABLE', 'UNAVAILABLE');

ALTER TABLE "curriculum_subjects"
ADD COLUMN "slot" TEXT,
ADD COLUMN "course_type" TEXT,
ADD COLUMN "course_category" TEXT,
ADD COLUMN "lecture_hours" INTEGER,
ADD COLUMN "tutorial_hours" INTEGER,
ADD COLUMN "practical_hours" INTEGER,
ADD COLUMN "project_hours" INTEGER,
ADD COLUMN "publication_status" "CurriculumContentStatus" NOT NULL DEFAULT 'DRAFT';

CREATE TABLE "curriculum_choice_groups" (
    "id" UUID NOT NULL,
    "curriculum_id" UUID NOT NULL,
    "semester" INTEGER NOT NULL,
    "slot" TEXT,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "kind" "CurriculumChoiceKind" NOT NULL,
    "minimum_selections" INTEGER NOT NULL DEFAULT 1,
    "maximum_selections" INTEGER NOT NULL DEFAULT 1,
    "credit_value_kind" "CreditValueKind" NOT NULL DEFAULT 'UNAVAILABLE',
    "credits" DECIMAL(4,1),
    "minimum_credits" DECIMAL(4,1),
    "maximum_credits" DECIMAL(4,1),
    "course_type" TEXT,
    "course_category" TEXT,
    "lecture_hours" INTEGER,
    "tutorial_hours" INTEGER,
    "practical_hours" INTEGER,
    "project_hours" INTEGER,
    "publication_status" "CurriculumContentStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "curriculum_choice_groups_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "curriculum_choice_groups_selection_bounds" CHECK ("minimum_selections" >= 0 AND "maximum_selections" >= "minimum_selections"),
    CONSTRAINT "curriculum_choice_groups_credit_bounds" CHECK ("minimum_credits" IS NULL OR "maximum_credits" IS NULL OR "maximum_credits" >= "minimum_credits")
);

CREATE TABLE "curriculum_choice_options" (
    "id" UUID NOT NULL,
    "choice_group_id" UUID NOT NULL,
    "subject_id" UUID,
    "source_code" TEXT,
    "label" TEXT,
    "credit_value_kind" "CreditValueKind" NOT NULL DEFAULT 'UNAVAILABLE',
    "credits" DECIMAL(4,1),
    "minimum_credits" DECIMAL(4,1),
    "maximum_credits" DECIMAL(4,1),
    "publication_status" "CurriculumContentStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "curriculum_choice_options_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "curriculum_choice_options_credit_bounds" CHECK ("minimum_credits" IS NULL OR "maximum_credits" IS NULL OR "maximum_credits" >= "minimum_credits")
);

CREATE UNIQUE INDEX "curriculum_choice_groups_curriculum_id_semester_code_key"
ON "curriculum_choice_groups"("curriculum_id", "semester", "code");
CREATE INDEX "curriculum_choice_groups_curriculum_id_semester_publication_status_idx"
ON "curriculum_choice_groups"("curriculum_id", "semester", "publication_status");
CREATE UNIQUE INDEX "curriculum_choice_options_choice_group_id_subject_id_key"
ON "curriculum_choice_options"("choice_group_id", "subject_id")
WHERE "subject_id" IS NOT NULL;
CREATE INDEX "curriculum_choice_options_subject_id_idx"
ON "curriculum_choice_options"("subject_id");

ALTER TABLE "curriculum_choice_groups"
ADD CONSTRAINT "curriculum_choice_groups_curriculum_id_fkey"
FOREIGN KEY ("curriculum_id") REFERENCES "curricula"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "curriculum_choice_options"
ADD CONSTRAINT "curriculum_choice_options_choice_group_id_fkey"
FOREIGN KEY ("choice_group_id") REFERENCES "curriculum_choice_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "curriculum_choice_options"
ADD CONSTRAINT "curriculum_choice_options_subject_id_fkey"
FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION "prevent_published_curriculum_choice_mutation"()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE curriculumId UUID;
BEGIN
  curriculumId := CASE WHEN TG_OP = 'DELETE' THEN OLD."curriculum_id" ELSE NEW."curriculum_id" END;
  IF EXISTS (SELECT 1 FROM "curricula" WHERE "id" = curriculumId AND "status" = 'PUBLISHED') THEN
    RAISE EXCEPTION 'choice groups in published curricula cannot be modified';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

CREATE TRIGGER "curriculum_choice_groups_prevent_published_mutation"
BEFORE INSERT OR UPDATE OR DELETE ON "curriculum_choice_groups"
FOR EACH ROW EXECUTE FUNCTION "prevent_published_curriculum_choice_mutation"();

CREATE OR REPLACE FUNCTION "prevent_published_curriculum_choice_option_mutation"()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE groupId UUID;
BEGIN
  groupId := CASE WHEN TG_OP = 'DELETE' THEN OLD."choice_group_id" ELSE NEW."choice_group_id" END;
  IF EXISTS (
    SELECT 1 FROM "curriculum_choice_groups" groups
    JOIN "curricula" curricula ON curricula."id" = groups."curriculum_id"
    WHERE groups."id" = groupId AND curricula."status" = 'PUBLISHED'
  ) THEN
    RAISE EXCEPTION 'choice options in published curricula cannot be modified';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

CREATE TRIGGER "curriculum_choice_options_prevent_published_mutation"
BEFORE INSERT OR UPDATE OR DELETE ON "curriculum_choice_options"
FOR EACH ROW EXECUTE FUNCTION "prevent_published_curriculum_choice_option_mutation"();
