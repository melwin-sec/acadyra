-- Read-only initial installation check. In CI run immediately after candidate
-- schema/operations installation, BEFORE synthetic users, data or catalogue.
-- Catalog-level check only; does not establish actual project identity.
BEGIN READ ONLY;
DO $$
DECLARE table_name text; n bigint;
BEGIN
 IF to_regprocedure('public.foundation_mutate(text,jsonb)') IS NULL THEN
  RAISE EXCEPTION 'Missing foundation operations';
 END IF;
 IF (SELECT count(*) FROM pg_tables WHERE schemaname='public')<>11 THEN
  RAISE EXCEPTION 'Unexpected application table inventory';
 END IF;
 FOREACH table_name IN ARRAY ARRAY['profiles','branches','subjects','curriculum',
  'student_semesters','student_subjects','timetable','timetable_exceptions',
  'attendance','attendance_baselines','attendance_changes']
 LOOP
  EXECUTE format('SELECT count(*) FROM public.%I',table_name) INTO n;
  IF n<>0 THEN RAISE EXCEPTION 'Fresh installation unexpectedly contains rows in %',table_name; END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM auth.users) THEN
  RAISE EXCEPTION 'Fresh installation unexpectedly contains Auth users';
 END IF;
END $$;
ROLLBACK;
SELECT 'Fresh installation: 11 empty application tables, zero Auth users; no legacy data or fixture rows' AS result;
