-- The Prisma unique index handles non-NULL sections; this closes PostgreSQL's NULL uniqueness gap.
CREATE UNIQUE INDEX "course_offerings_one_default_section_per_term_subject_key"
ON "course_offerings" ("academic_term_id", "subject_id")
WHERE "section" IS NULL;

CREATE OR REPLACE FUNCTION "prevent_published_curriculum_mutation"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW."status" = 'PUBLISHED' THEN
            RAISE EXCEPTION 'curricula must be published through a status transition';
        END IF;
        RETURN NEW;
    END IF;

    IF TG_OP = 'DELETE' THEN
        IF OLD."status" = 'PUBLISHED' THEN
            RAISE EXCEPTION 'published curricula cannot be deleted';
        END IF;
        RETURN OLD;
    END IF;

    IF OLD."status" = 'PUBLISHED' THEN
        RAISE EXCEPTION 'published curricula cannot be modified';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "curricula_prevent_published_mutation" ON "curricula";

CREATE TRIGGER "curricula_prevent_published_mutation"
BEFORE INSERT OR UPDATE OR DELETE ON "curricula"
FOR EACH ROW
EXECUTE FUNCTION "prevent_published_curriculum_mutation"();

CREATE OR REPLACE FUNCTION "prevent_published_curriculum_subject_mutation"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    oldCurriculumStatus "CurriculumStatus";
    newCurriculumStatus "CurriculumStatus";
BEGIN
    IF TG_OP = 'UPDATE' THEN
        PERFORM "id"
        FROM "curricula"
        WHERE "id" IN (OLD."curriculum_id", NEW."curriculum_id")
        ORDER BY "id"
        FOR UPDATE;

        SELECT "status" INTO oldCurriculumStatus
        FROM "curricula"
        WHERE "id" = OLD."curriculum_id";

        SELECT "status" INTO newCurriculumStatus
        FROM "curricula"
        WHERE "id" = NEW."curriculum_id";

        IF oldCurriculumStatus = 'PUBLISHED' THEN
            RAISE EXCEPTION 'subjects in published curricula cannot be modified';
        END IF;

        IF newCurriculumStatus = 'PUBLISHED' THEN
            RAISE EXCEPTION 'subjects in published curricula cannot be modified';
        END IF;

        RETURN NEW;
    END IF;

    IF TG_OP = 'DELETE' THEN
        SELECT "status" INTO oldCurriculumStatus
        FROM "curricula"
        WHERE "id" = OLD."curriculum_id"
        FOR UPDATE;

        IF oldCurriculumStatus = 'PUBLISHED' THEN
            RAISE EXCEPTION 'subjects in published curricula cannot be modified';
        END IF;

        RETURN OLD;
    END IF;

    SELECT "status" INTO newCurriculumStatus
    FROM "curricula"
    WHERE "id" = NEW."curriculum_id"
    FOR UPDATE;

    IF newCurriculumStatus = 'PUBLISHED' THEN
        RAISE EXCEPTION 'subjects in published curricula cannot be modified';
    END IF;

    RETURN NEW;
END;
$$;
