-- Run only against a disposable local database named acadyra_test_* after applying migrations.
-- Example: psql "$LOCAL_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f prisma/tests/database-invariants.sql
BEGIN;

DO $$
BEGIN
    IF current_database() NOT LIKE 'acadyra_test%'
        OR inet_server_addr() IS NULL
        OR inet_server_addr() NOT IN ('127.0.0.1'::inet, '::1'::inet) THEN
        RAISE EXCEPTION 'refusing to run database invariant tests outside a local acadyra_test_* database';
    END IF;
END;
$$;

INSERT INTO "branches" ("id", "name", "code") VALUES
    ('10000000-0000-4000-8000-000000000001', 'Invariant Test Branch', 'INV-TEST');

INSERT INTO "universities" ("id", "name", "code") VALUES
    ('11000000-0000-4000-8000-000000000001', 'Invariant Test University', 'INV-TEST');

INSERT INTO "programmes" ("id", "university_id", "name", "code") VALUES
    ('12000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001', 'Invariant Test Programme 1', 'INV-TEST-1'),
    ('12000000-0000-4000-8000-000000000002', '11000000-0000-4000-8000-000000000001', 'Invariant Test Programme 2', 'INV-TEST-2');

INSERT INTO "regulations" ("id", "name", "code", "effective_from") VALUES
    ('20000000-0000-4000-8000-000000000001', 'Invariant Test Regulation', 'INV-TEST', DATE '2026-01-01');

INSERT INTO "subjects" ("id", "code", "name") VALUES
    ('30000000-0000-4000-8000-000000000001', 'INV-TEST-1', 'Invariant Test Subject 1'),
    ('30000000-0000-4000-8000-000000000002', 'INV-TEST-2', 'Invariant Test Subject 2');

INSERT INTO "academic_terms" ("id", "name", "code", "starts_on", "ends_on") VALUES
    ('40000000-0000-4000-8000-000000000001', 'Invariant Test Term', 'INV-TEST', DATE '2026-01-01', DATE '2026-12-31');

INSERT INTO "curricula" ("id", "regulation_id", "branch_id", "version", "status", "updated_at") VALUES
    ('50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 1, 'DRAFT', CURRENT_TIMESTAMP),
    ('50000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 2, 'DRAFT', CURRENT_TIMESTAMP),
    ('50000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 3, 'DRAFT', CURRENT_TIMESTAMP),
    ('50000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 4, 'ARCHIVED', CURRENT_TIMESTAMP);

INSERT INTO "programme_curricula" ("programme_id", "curriculum_id") VALUES
    ('12000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001'),
    ('12000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002'),
    ('12000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000003');

INSERT INTO "curriculum_subjects" ("id", "curriculum_id", "subject_id", "semester", "credits") VALUES
    ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 1, 3.0),
    ('60000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000002', 1, 3.0),
    ('60000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 1, 3.0);

-- Draft rows remain mutable and deletable; DRAFT/ARCHIVED can transition into PUBLISHED.
UPDATE "curricula"
SET "version" = 5, "updated_at" = CURRENT_TIMESTAMP
WHERE "id" = '50000000-0000-4000-8000-000000000001';

UPDATE "curriculum_subjects"
SET "semester" = 2
WHERE "id" = '60000000-0000-4000-8000-000000000001';

DELETE FROM "curriculum_subjects"
WHERE "id" = '60000000-0000-4000-8000-000000000002';

DELETE FROM "programme_curricula"
WHERE "curriculum_id" = '50000000-0000-4000-8000-000000000003';

DELETE FROM "curricula"
WHERE "id" = '50000000-0000-4000-8000-000000000003';

UPDATE "programme_curricula"
SET "programme_id" = '12000000-0000-4000-8000-000000000002'
WHERE "curriculum_id" = '50000000-0000-4000-8000-000000000001';

UPDATE "programme_curricula"
SET "programme_id" = '12000000-0000-4000-8000-000000000001'
WHERE "curriculum_id" = '50000000-0000-4000-8000-000000000001';

DELETE FROM "programme_curricula"
WHERE "curriculum_id" = '50000000-0000-4000-8000-000000000002';

INSERT INTO "programme_curricula" ("programme_id", "curriculum_id")
VALUES ('12000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002');

UPDATE "curricula"
SET "status" = 'PUBLISHED', "published_at" = CURRENT_TIMESTAMP, "updated_at" = CURRENT_TIMESTAMP
WHERE "id" IN ('50000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000004');

DO $$
DECLARE
    rejected BOOLEAN;
BEGIN
    rejected := FALSE;
    BEGIN
        INSERT INTO "curricula" ("id", "regulation_id", "branch_id", "version", "status", "updated_at")
        VALUES ('50000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 5, 'PUBLISHED', CURRENT_TIMESTAMP);
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'curricula must be published through a status transition';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'direct insertion of a published curriculum was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        UPDATE "curricula" SET "status" = 'ARCHIVED', "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = '50000000-0000-4000-8000-000000000001';
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'published curricula cannot be modified';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'published curriculum status transition was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        DELETE FROM "curricula"
        WHERE "id" = '50000000-0000-4000-8000-000000000001';
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'published curricula cannot be deleted';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'published curriculum deletion was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        INSERT INTO "programme_curricula" ("programme_id", "curriculum_id")
        VALUES ('12000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001');
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'programme assignments in published curricula cannot be modified';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'programme assignment insertion into a published curriculum was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        UPDATE "programme_curricula"
        SET "programme_id" = '12000000-0000-4000-8000-000000000002'
        WHERE "curriculum_id" = '50000000-0000-4000-8000-000000000001';
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'programme assignments in published curricula cannot be modified';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'programme assignment update in a published curriculum was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        UPDATE "programme_curricula"
        SET "curriculum_id" = '50000000-0000-4000-8000-000000000002'
        WHERE "programme_id" = '12000000-0000-4000-8000-000000000001'
            AND "curriculum_id" = '50000000-0000-4000-8000-000000000001';
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'programme assignments in published curricula cannot be modified';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'moving a programme assignment out of a published curriculum was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        UPDATE "programme_curricula"
        SET "curriculum_id" = '50000000-0000-4000-8000-000000000001'
        WHERE "programme_id" = '12000000-0000-4000-8000-000000000001'
            AND "curriculum_id" = '50000000-0000-4000-8000-000000000002';
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'programme assignments in published curricula cannot be modified';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'moving a programme assignment into a published curriculum was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        DELETE FROM "programme_curricula"
        WHERE "curriculum_id" = '50000000-0000-4000-8000-000000000001';
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'programme assignments in published curricula cannot be modified';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'programme assignment deletion from a published curriculum was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        INSERT INTO "curriculum_subjects" ("id", "curriculum_id", "subject_id", "semester", "credits")
        VALUES ('60000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 1, 3.0);
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'subjects in published curricula cannot be modified';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'insertion into a published curriculum was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        UPDATE "curriculum_subjects"
        SET "curriculum_id" = '50000000-0000-4000-8000-000000000002'
        WHERE "id" = '60000000-0000-4000-8000-000000000001';
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'subjects in published curricula cannot be modified';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'moving a subject out of a published curriculum was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        UPDATE "curriculum_subjects"
        SET "curriculum_id" = '50000000-0000-4000-8000-000000000001'
        WHERE "id" = '60000000-0000-4000-8000-000000000003';
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'subjects in published curricula cannot be modified';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'moving a subject into a published curriculum was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        UPDATE "curriculum_subjects" SET "semester" = 3
        WHERE "id" = '60000000-0000-4000-8000-000000000001';
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'subjects in published curricula cannot be modified';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'updating a subject in a published curriculum was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        DELETE FROM "curriculum_subjects"
        WHERE "id" = '60000000-0000-4000-8000-000000000001';
    EXCEPTION WHEN raise_exception THEN
        rejected := SQLERRM = 'subjects in published curricula cannot be modified';
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'deleting a subject from a published curriculum was not rejected';
    END IF;
END;
$$;

INSERT INTO "course_offerings" ("id", "academic_term_id", "subject_id", "section", "updated_at") VALUES
    ('70000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', NULL, CURRENT_TIMESTAMP);

DO $$
DECLARE
    rejected BOOLEAN;
BEGIN
    rejected := FALSE;
    BEGIN
        INSERT INTO "course_offerings" ("id", "academic_term_id", "subject_id", "section", "updated_at")
        VALUES ('70000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', NULL, CURRENT_TIMESTAMP);
    EXCEPTION WHEN unique_violation THEN
        rejected := TRUE;
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'duplicate NULL-section offering was not rejected';
    END IF;
END;
$$;

INSERT INTO "course_offerings" ("id", "academic_term_id", "subject_id", "section", "updated_at") VALUES
    ('70000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'A', CURRENT_TIMESTAMP),
    ('70000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'B', CURRENT_TIMESTAMP);

INSERT INTO "colleges" ("id", "university_id", "name", "code") VALUES
    ('71000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001', 'Invariant Test College', 'INV-ATT');

INSERT INTO "users" ("id", "auth_id", "email", "updated_at") VALUES
    ('72000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000001', 'attendance-test@example.invalid', CURRENT_TIMESTAMP);

INSERT INTO "student_profiles" ("id", "user_id", "updated_at") VALUES
    ('73000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000001', CURRENT_TIMESTAMP);

INSERT INTO "student_enrollments" (
    "id", "student_profile_id", "university_id", "college_id", "programme_id",
    "branch_id", "curriculum_id", "admission_no", "start_date", "status", "updated_at"
) VALUES (
    '74000000-0000-4000-8000-000000000001',
    '73000000-0000-4000-8000-000000000001',
    '11000000-0000-4000-8000-000000000001',
    '71000000-0000-4000-8000-000000000001',
    '12000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    'INV-ATT-1',
    DATE '2026-01-01',
    'ACTIVE',
    CURRENT_TIMESTAMP
);

INSERT INTO "student_term_registrations" ("id", "student_enrollment_id", "academic_term_id") VALUES
    ('75000000-0000-4000-8000-000000000001', '74000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001');

INSERT INTO "course_offerings" ("id", "academic_term_id", "subject_id", "section", "updated_at") VALUES
    ('76000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'ATT-TEST', CURRENT_TIMESTAMP),
    ('76000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 'ATT-TEST-2', CURRENT_TIMESTAMP);

INSERT INTO "subject_enrollments" ("id", "course_offering_id", "term_registration_id", "academic_term_id") VALUES
    ('77000000-0000-4000-8000-000000000001', '76000000-0000-4000-8000-000000000001', '75000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001');

INSERT INTO "class_sessions" (
    "id", "course_offering_id", "created_by_user_id", "session_date",
    "start_time", "end_time", "updated_at"
) VALUES
    ('78000000-0000-4000-8000-000000000001', '76000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000001', DATE '2026-03-02', TIME '09:00', TIME '10:00', CURRENT_TIMESTAMP),
    ('78000000-0000-4000-8000-000000000002', '76000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000001', DATE '2026-03-02', TIME '11:00', TIME '13:00', CURRENT_TIMESTAMP),
    ('78000000-0000-4000-8000-000000000003', '76000000-0000-4000-8000-000000000002', '72000000-0000-4000-8000-000000000001', DATE '2026-03-02', TIME '14:00', TIME '15:00', CURRENT_TIMESTAMP);

INSERT INTO "attendance_records" (
    "id", "course_offering_id", "subject_enrollment_id", "class_session_id",
    "reporting_user_id", "status", "updated_at"
) VALUES (
    '79000000-0000-4000-8000-000000000001',
    '76000000-0000-4000-8000-000000000001',
    '77000000-0000-4000-8000-000000000001',
    '78000000-0000-4000-8000-000000000001',
    '72000000-0000-4000-8000-000000000001',
    'PRESENT',
    CURRENT_TIMESTAMP
);

-- A distinct class period on the same day is valid; duplicates for the same
-- student subject enrollment and class session are not.
INSERT INTO "attendance_records" (
    "id", "course_offering_id", "subject_enrollment_id", "class_session_id",
    "reporting_user_id", "status", "updated_at"
) VALUES (
    '79000000-0000-4000-8000-000000000002',
    '76000000-0000-4000-8000-000000000001',
    '77000000-0000-4000-8000-000000000001',
    '78000000-0000-4000-8000-000000000002',
    '72000000-0000-4000-8000-000000000001',
    'ABSENT',
    CURRENT_TIMESTAMP
);

DO $$
DECLARE
    rejected BOOLEAN;
BEGIN
    rejected := FALSE;
    BEGIN
        INSERT INTO "class_sessions" (
            "id", "course_offering_id", "created_by_user_id", "session_date",
            "start_time", "end_time", "updated_at"
        ) VALUES (
            '78000000-0000-4000-8000-000000000004',
            '76000000-0000-4000-8000-000000000001',
            '72000000-0000-4000-8000-000000000001',
            DATE '2026-03-02',
            TIME '09:00',
            TIME '10:00',
            CURRENT_TIMESTAMP
        );
    EXCEPTION WHEN unique_violation THEN
        rejected := TRUE;
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'duplicate class session period was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        INSERT INTO "attendance_records" (
            "id", "course_offering_id", "subject_enrollment_id", "class_session_id",
            "reporting_user_id", "status", "updated_at"
        ) VALUES (
            '79000000-0000-4000-8000-000000000003',
            '76000000-0000-4000-8000-000000000001',
            '77000000-0000-4000-8000-000000000001',
            '78000000-0000-4000-8000-000000000001',
            '72000000-0000-4000-8000-000000000001',
            'ABSENT',
            CURRENT_TIMESTAMP
        );
    EXCEPTION WHEN unique_violation THEN
        rejected := TRUE;
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'duplicate attendance for the same student subject and session was not rejected';
    END IF;

    rejected := FALSE;
    BEGIN
        INSERT INTO "attendance_records" (
            "id", "course_offering_id", "subject_enrollment_id", "class_session_id",
            "reporting_user_id", "status", "updated_at"
        ) VALUES (
            '79000000-0000-4000-8000-000000000004',
            '76000000-0000-4000-8000-000000000002',
            '77000000-0000-4000-8000-000000000001',
            '78000000-0000-4000-8000-000000000003',
            '72000000-0000-4000-8000-000000000001',
            'PRESENT',
            CURRENT_TIMESTAMP
        );
    EXCEPTION WHEN foreign_key_violation THEN
        rejected := TRUE;
    END;
    IF NOT rejected THEN
        RAISE EXCEPTION 'attendance offering and student subject enrollment mismatch was not rejected';
    END IF;
END;
$$;

ROLLBACK;
