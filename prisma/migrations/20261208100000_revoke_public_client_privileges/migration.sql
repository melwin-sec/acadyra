-- This migration changes privileges only. It does not enable RLS or remove data.
-- Review the runtime role, other grantors and defaults before any remote use.
BEGIN;

DO $security$
DECLARE
  table_name text;
  table_oid regclass;
  columns_sql text;
  client_role text;
  target_role text;
  privilege_name text;
  function_name text;
  function_oid regprocedure;
  table_privileges text[] := ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'];
  application_tables text[] := ARRAY[
    '_prisma_migrations', 'users', 'student_profiles', 'roles', 'user_roles',
    'universities', 'colleges', 'programmes', 'branches', 'regulations',
    'subjects', 'curricula', 'programme_curricula', 'curriculum_subjects',
    'curriculum_choice_groups', 'curriculum_choice_options', 'academic_terms',
    'student_enrollments', 'student_term_registrations', 'course_offerings',
    'subject_enrollments', 'class_sessions', 'attendance_records',
    'attendance_corrections', 'timetables', 'timetable_entries',
    'timetable_exceptions', 'data_sources', 'verification_records', 'audit_logs'
  ];
  -- These tables belong to the separate attendance feature, which may not
  -- have been deployed. Its own migration also revokes client privileges.
  optional_attendance_tables text[] := ARRAY['attendance_baselines', 'attendance_baseline_revisions'];
  application_functions text[] := ARRAY[
    'prevent_published_curriculum_mutation',
    'prevent_published_curriculum_subject_mutation',
    'prevent_published_programme_curriculum_mutation',
    'prevent_published_curriculum_choice_mutation',
    'prevent_published_curriculum_choice_option_mutation'
  ];
BEGIN
  IF current_setting('server_version_num')::integer >= 170000 THEN
    table_privileges := array_append(table_privileges, 'MAINTAIN');
  END IF;

  FOREACH table_name IN ARRAY (application_tables || optional_attendance_tables) LOOP
    table_oid := to_regclass(format('public.%I', table_name));
    IF table_oid IS NULL THEN
      IF table_name = ANY(optional_attendance_tables) THEN
        CONTINUE;
      END IF;
      RAISE EXCEPTION 'Expected application table public.% is missing', table_name;
    END IF;
    SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum)
      INTO columns_sql
      FROM pg_attribute AS a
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

    -- Fail rather than silently leave grants inherited from another role or grantor.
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

  -- These are the repository's trigger functions; unrelated public functions
  -- and extension-owned functions require separate inspection.
  FOREACH function_name IN ARRAY application_functions LOOP
    function_oid := to_regprocedure(format('public.%I()', function_name));
    IF function_oid IS NULL THEN
      RAISE EXCEPTION 'Expected application function public.%() is missing', function_name;
    END IF;
    FOREACH target_role IN ARRAY ARRAY['PUBLIC', 'anon', 'authenticated'] LOOP
      IF target_role = 'PUBLIC' OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname = target_role) THEN
        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM %s', function_oid,
          CASE WHEN target_role = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(target_role) END);
      END IF;
    END LOOP;
    FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = client_role)
         AND has_function_privilege(client_role, function_oid, 'EXECUTE') THEN
        RAISE EXCEPTION 'Client role % retains EXECUTE on public.%()', client_role, function_name;
      END IF;
    END LOOP;
  END LOOP;

  -- Covers only defaults configured for the migration role in this schema.
  -- Other object owners and global defaults must be reviewed independently.
  FOREACH target_role IN ARRAY ARRAY['PUBLIC', 'anon', 'authenticated'] LOOP
    IF target_role = 'PUBLIC' OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname = target_role) THEN
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %s',
        CASE WHEN target_role = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(target_role) END);
    END IF;
  END LOOP;

  -- Per-schema REVOKE cannot cancel a global default grant. Stop if the
  -- migration role can still create tables with inherited client privileges.
  FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = client_role) AND EXISTS (
      SELECT 1
      FROM pg_default_acl AS defaults
      CROSS JOIN LATERAL aclexplode(defaults.defaclacl) AS acl
      WHERE defaults.defaclrole = current_user::regrole
        AND defaults.defaclobjtype = 'r'
        AND defaults.defaclnamespace IN (0, 'public'::regnamespace)
        AND CASE WHEN acl.grantee = 0 THEN true
          ELSE pg_has_role(client_role, acl.grantee, 'USAGE') END
    ) THEN
      RAISE EXCEPTION 'Global or inherited table defaults still grant access to %', client_role;
    END IF;
  END LOOP;
END
$security$;

COMMIT;
