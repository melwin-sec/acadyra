CREATE TABLE "programme_curricula" (
    "programme_id" UUID NOT NULL,
    "curriculum_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programme_curricula_pkey" PRIMARY KEY ("programme_id", "curriculum_id")
);

CREATE INDEX "programme_curricula_curriculum_id_idx"
ON "programme_curricula"("curriculum_id");

ALTER TABLE "programme_curricula"
ADD CONSTRAINT "programme_curricula_programme_id_fkey"
FOREIGN KEY ("programme_id") REFERENCES "programmes"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "programme_curricula"
ADD CONSTRAINT "programme_curricula_curriculum_id_fkey"
FOREIGN KEY ("curriculum_id") REFERENCES "curricula"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION "prevent_published_programme_curriculum_mutation"()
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

        IF oldCurriculumStatus = 'PUBLISHED' OR newCurriculumStatus = 'PUBLISHED' THEN
            RAISE EXCEPTION 'programme assignments in published curricula cannot be modified';
        END IF;

        RETURN NEW;
    END IF;

    IF TG_OP = 'DELETE' THEN
        SELECT "status" INTO oldCurriculumStatus
        FROM "curricula"
        WHERE "id" = OLD."curriculum_id"
        FOR UPDATE;

        IF oldCurriculumStatus = 'PUBLISHED' THEN
            RAISE EXCEPTION 'programme assignments in published curricula cannot be modified';
        END IF;

        RETURN OLD;
    END IF;

    SELECT "status" INTO newCurriculumStatus
    FROM "curricula"
    WHERE "id" = NEW."curriculum_id"
    FOR UPDATE;

    IF newCurriculumStatus = 'PUBLISHED' THEN
        RAISE EXCEPTION 'programme assignments in published curricula cannot be modified';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER "programme_curricula_prevent_published_mutation"
BEFORE INSERT OR UPDATE OR DELETE ON "programme_curricula"
FOR EACH ROW
EXECUTE FUNCTION "prevent_published_programme_curriculum_mutation"();
