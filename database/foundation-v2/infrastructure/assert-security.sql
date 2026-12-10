-- FR-12A: catalog-only structural security assertions. Run in disposable CI.
-- This is not a hosted advisor, API test or authorization to connect remotely.
BEGIN READ ONLY;
DO $check$
DECLARE
 expected text[] := ARRAY['attendance','attendance_baselines','attendance_changes','branches','curriculum','profiles','student_semesters','student_subjects','subjects','timetable','timetable_exceptions'];
 actual text[];
 t text;
 oid_table oid;
 worker oid := to_regprocedure('foundation_private.mutate(text,jsonb)');
 api oid := to_regprocedure('public.foundation_mutate(text,jsonb)');
 suggestions oid := to_regprocedure('public.foundation_rotation_suggestions(uuid,smallint)');
BEGIN
 SELECT array_agg(c.relname::text ORDER BY c.relname::text) INTO actual
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relkind IN ('r','p');
 IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Unexpected public table inventory'; END IF;
 IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('v','m','f')) THEN
  RAISE EXCEPTION 'Unexpected public view or foreign table';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='foundation_writer' AND NOT (rolsuper OR rolbypassrls OR rolcanlogin OR rolcreaterole OR rolcreatedb OR rolreplication OR rolinherit)) THEN
  RAISE EXCEPTION 'Unsafe or missing writer role';
 END IF;
 IF pg_has_role('authenticated','foundation_writer','MEMBER') OR pg_has_role('anon','foundation_writer','MEMBER') THEN RAISE EXCEPTION 'API role is writer member'; END IF;
 IF has_schema_privilege('foundation_writer','foundation_private','CREATE') OR has_schema_privilege('authenticated','foundation_private','CREATE') OR has_schema_privilege('anon','foundation_private','USAGE') THEN RAISE EXCEPTION 'Unexpected private schema privilege'; END IF;
 FOREACH t IN ARRAY expected LOOP
  oid_table := to_regclass('public.'||t);
  IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid=oid_table AND relrowsecurity AND relowner<>(SELECT oid FROM pg_roles WHERE rolname='foundation_writer')) THEN
   RAISE EXCEPTION 'RLS or table ownership invariant violated: %',t;
  END IF;
  IF NOT has_table_privilege('authenticated',oid_table,'SELECT') OR NOT has_table_privilege('foundation_writer',oid_table,'SELECT') THEN RAISE EXCEPTION 'Expected read grant missing: %',t; END IF;
  IF has_table_privilege('anon',oid_table,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    OR has_any_column_privilege('anon',oid_table,'SELECT,INSERT,UPDATE,REFERENCES') THEN RAISE EXCEPTION 'Unexpected anonymous table or column grant: %',t; END IF;
  IF has_table_privilege('authenticated',oid_table,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN RAISE EXCEPTION 'Unexpected authenticated table write grant: %',t; END IF;
  IF t<>'profiles' AND has_any_column_privilege('authenticated',oid_table,'INSERT,UPDATE,REFERENCES') THEN RAISE EXCEPTION 'Unexpected authenticated column write grant: %',t; END IF;
 END LOOP;
 IF has_column_privilege('authenticated','public.profiles','id','UPDATE') OR has_column_privilege('authenticated','public.profiles','created_at','INSERT,UPDATE') OR has_column_privilege('authenticated','public.profiles','updated_at','INSERT,UPDATE') THEN RAISE EXCEPTION 'Profile protected fields writable'; END IF;
 IF has_table_privilege('foundation_writer','public.attendance_changes','UPDATE,DELETE,TRUNCATE') THEN RAISE EXCEPTION 'Audit history mutable by writer'; END IF;
 IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='auth' AND c.relkind IN ('r','p','v','m') AND (has_table_privilege('foundation_writer',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_any_column_privilege('foundation_writer',c.oid,'SELECT,INSERT,UPDATE,REFERENCES'))) THEN RAISE EXCEPTION 'Writer has unexpected Auth data access'; END IF;
 IF NOT has_schema_privilege('foundation_writer','auth','USAGE') OR NOT has_function_privilege('foundation_writer','auth.uid()','EXECUTE') THEN RAISE EXCEPTION 'Writer cannot resolve authenticated identity'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('foundation_private.assert_semester_manifest(uuid,smallint)') AND NOT prosecdef AND proconfig @> ARRAY['search_path=""']) THEN RAISE EXCEPTION 'Unsafe semester manifest guard'; END IF;
 IF NOT has_function_privilege('foundation_writer','foundation_private.assert_semester_manifest(uuid,smallint)','EXECUTE') OR has_function_privilege('anon','foundation_private.assert_semester_manifest(uuid,smallint)','EXECUTE') OR has_function_privilege('authenticated','foundation_private.assert_semester_manifest(uuid,smallint)','EXECUTE') THEN RAISE EXCEPTION 'Unexpected manifest guard grants'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(ARRAY['public.branches','public.subjects','public.curriculum']) AS catalogue_table(table_name) WHERE has_table_privilege('foundation_writer',catalogue_table.table_name,'INSERT,UPDATE,DELETE,TRUNCATE') OR has_any_column_privilege('foundation_writer',catalogue_table.table_name,'INSERT,UPDATE')) THEN RAISE EXCEPTION 'Writer can change catalogue approval'; END IF;
 IF worker IS NULL OR api IS NULL OR suggestions IS NULL THEN RAISE EXCEPTION 'Missing required RPC'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=worker AND prosecdef AND proowner=(SELECT oid FROM pg_roles WHERE rolname='foundation_writer') AND proconfig @> ARRAY['search_path=""']) THEN RAISE EXCEPTION 'Unexpected worker identity or search path'; END IF;
 IF (SELECT count(*) FROM pg_proc WHERE oid IN (api,suggestions) AND NOT prosecdef AND proconfig @> ARRAY['search_path=""'])<>2 THEN RAISE EXCEPTION 'Public RPC must be invoker with empty search path'; END IF;
 IF has_function_privilege('anon',worker,'EXECUTE') OR has_function_privilege('anon',api,'EXECUTE') OR has_function_privilege('anon',suggestions,'EXECUTE') THEN RAISE EXCEPTION 'Anonymous RPC execution granted'; END IF;
 IF NOT has_function_privilege('authenticated',api,'EXECUTE') OR NOT has_function_privilege('authenticated',suggestions,'EXECUTE') THEN RAISE EXCEPTION 'Authenticated RPC missing'; END IF;
END
$check$;
ROLLBACK;
SELECT 'FR-12A structural security checks passed' AS result;
