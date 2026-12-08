DO $test$
DECLARE
  role_name text;
  table_name text;
  privilege_name text;
BEGIN
  IF inet_server_addr() NOT IN ('127.0.0.1'::inet, '::1'::inet) OR
     current_database() NOT LIKE 'acadyra\_%' ESCAPE '\' THEN
    RAISE EXCEPTION 'Unexpected local test target';
  END IF;
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      RAISE EXCEPTION 'Missing local client test role: %', role_name;
    END IF;
    FOREACH table_name IN ARRAY ARRAY['attendance_baselines', 'attendance_baseline_revisions'] LOOP
      IF to_regclass(format('public.%I', table_name)) IS NULL THEN
        RAISE EXCEPTION 'Expected attendance table is missing: %', table_name;
      END IF;
      FOREACH privilege_name IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
        IF has_table_privilege(role_name, format('public.%I', table_name), privilege_name) THEN
          RAISE EXCEPTION '% retains % on %', role_name, privilege_name, table_name;
        END IF;
      END LOOP;
      IF current_setting('server_version_num')::integer >= 170000 AND
         has_table_privilege(role_name, format('public.%I', table_name), 'MAINTAIN') THEN
        RAISE EXCEPTION '% retains MAINTAIN on %', role_name, table_name;
      END IF;
      FOREACH privilege_name IN ARRAY ARRAY['SELECT','INSERT','UPDATE','REFERENCES'] LOOP
        IF has_any_column_privilege(role_name, format('public.%I', table_name), privilege_name) THEN
          RAISE EXCEPTION '% retains column % on %', role_name, privilege_name, table_name;
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;
END
$test$;
