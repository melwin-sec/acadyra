-- Student-specific cancellations do not change shared class sessions.
-- Keep table creation and privilege checks atomic on fresh or upgraded databases.
BEGIN;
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

-- These tables can be created after the separate privilege migration and by a
-- different database owner. Do not rely on that owner's default privileges.
DO $attendance_security$
DECLARE
  table_name text;
  table_oid regclass;
  columns_sql text;
  client_role text;
  target_role text;
  privilege_name text;
  table_privileges text[] := ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'];
BEGIN
  IF current_setting('server_version_num')::integer >= 170000 THEN
    table_privileges := array_append(table_privileges, 'MAINTAIN');
  END IF;
  FOREACH table_name IN ARRAY ARRAY['attendance_baselines', 'attendance_baseline_revisions'] LOOP
    table_oid := to_regclass(format('public.%I', table_name));
    IF table_oid IS NULL THEN
      RAISE EXCEPTION 'Expected attendance table public.% is missing', table_name;
    END IF;
    SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum)
      INTO columns_sql FROM pg_attribute a
      WHERE a.attrelid = table_oid AND a.attnum > 0 AND NOT a.attisdropped;
    FOREACH target_role IN ARRAY ARRAY['PUBLIC', 'anon', 'authenticated'] LOOP
      IF target_role = 'PUBLIC' OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname = target_role) THEN
        EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE %s FROM %s', table_oid,
          CASE WHEN target_role = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(target_role) END);
        IF columns_sql IS NOT NULL THEN
          EXECUTE format('REVOKE ALL PRIVILEGES (%s) ON TABLE %s FROM %s', columns_sql, table_oid,
            CASE WHEN target_role = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(target_role) END);
        END IF;
      END IF;
    END LOOP;
    FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = client_role) THEN
        FOREACH privilege_name IN ARRAY table_privileges LOOP
          IF has_table_privilege(client_role, table_oid, privilege_name) THEN
            RAISE EXCEPTION 'Client role % retains % on public.%', client_role, privilege_name, table_name;
          END IF;
        END LOOP;
        FOREACH privilege_name IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'REFERENCES'] LOOP
          IF has_any_column_privilege(client_role, table_oid, privilege_name) THEN
            RAISE EXCEPTION 'Client role % retains column % on public.%', client_role, privilege_name, table_name;
          END IF;
        END LOOP;
      END IF;
    END LOOP;
  END LOOP;
END
$attendance_security$;
COMMIT;
