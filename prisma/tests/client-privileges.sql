-- Disposable local test database only. Requires the anon, authenticated and
-- app_runtime test roles; app_runtime must have explicit table CRUD grants.
BEGIN;
DO $test$
DECLARE
  client_role text;
  object_row record;
  privilege_name text;
BEGIN
  IF current_database() <> 'acadyra_test' OR inet_server_addr() NOT IN ('127.0.0.1'::inet, '::1'::inet) THEN
    RAISE EXCEPTION 'Run this test only on the disposable loopback acadyra_test database';
  END IF;
  FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = client_role) THEN
      RAISE EXCEPTION 'Missing local test role %', client_role;
    END IF;
    FOR object_row IN SELECT c.oid, c.relname FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    LOOP
      FOREACH privilege_name IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
        IF has_table_privilege(client_role, object_row.oid, privilege_name) THEN
          RAISE EXCEPTION '% retains % on %', client_role, privilege_name, object_row.relname;
        END IF;
      END LOOP;
      IF current_setting('server_version_num')::integer >= 170000 AND
         has_table_privilege(client_role, object_row.oid, 'MAINTAIN') THEN
        RAISE EXCEPTION '% retains MAINTAIN on %', client_role, object_row.relname;
      END IF;
      FOREACH privilege_name IN ARRAY ARRAY['SELECT','INSERT','UPDATE','REFERENCES'] LOOP
        IF has_any_column_privilege(client_role, object_row.oid, privilege_name) THEN
          RAISE EXCEPTION '% retains column % on %', client_role, privilege_name, object_row.relname;
        END IF;
      END LOOP;
    END LOOP;
    FOR object_row IN SELECT p.oid, p.proname FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname IN (
        'prevent_published_curriculum_mutation', 'prevent_published_curriculum_subject_mutation',
        'prevent_published_programme_curriculum_mutation', 'prevent_published_curriculum_choice_mutation',
        'prevent_published_curriculum_choice_option_mutation')
    LOOP
      IF has_function_privilege(client_role, object_row.oid, 'EXECUTE') THEN
        RAISE EXCEPTION '% retains EXECUTE on %', client_role, object_row.proname;
      END IF;
    END LOOP;
  END LOOP;
  FOREACH privilege_name IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE'] LOOP
    IF NOT has_table_privilege('app_runtime', 'public.branches', privilege_name) THEN
      RAISE EXCEPTION 'Explicit runtime % privilege was lost', privilege_name;
    END IF;
  END LOOP;
END
$test$;

-- Verify the migration owner's schema-specific table defaults for future tables.
CREATE TABLE public.__acadyra_privilege_probe (id integer);
DO $test$
BEGIN
  IF has_table_privilege('anon', 'public.__acadyra_privilege_probe', 'SELECT') OR
     has_table_privilege('authenticated', 'public.__acadyra_privilege_probe', 'TRUNCATE') THEN
    RAISE EXCEPTION 'A client role inherited unsafe table defaults';
  END IF;
END
$test$;
SET LOCAL ROLE app_runtime;
SELECT count(*) FROM public.subjects;
INSERT INTO public.branches (id, code, name)
VALUES ('ef000000-0000-4000-8000-000000000001', '__SECURITY_TEST__', 'Test');
UPDATE public.branches SET name = 'Updated test' WHERE code = '__SECURITY_TEST__';
DELETE FROM public.branches WHERE code = '__SECURITY_TEST__';
DO $test$
BEGIN
  BEGIN
    UPDATE public.curriculum_choice_groups SET name = name WHERE id =
      (SELECT id FROM public.curriculum_choice_groups LIMIT 1);
    RAISE EXCEPTION 'Published curriculum trigger did not run';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'choice groups in published curricula cannot be modified' THEN
      RAISE;
    END IF;
  END;
END
$test$;
RESET ROLE;
ROLLBACK;
