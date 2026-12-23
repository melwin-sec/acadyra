-- Disposable candidate only; not a hosted migration.
BEGIN;
CREATE FUNCTION foundation_private.deletion_access_allowed()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog
AS $guard$
 SELECT auth.uid() IS NOT NULL AND NOT EXISTS (
 SELECT 1 FROM foundation_private.account_deletion_fence WHERE user_id=auth.uid())
$guard$;
REVOKE ALL ON FUNCTION foundation_private.deletion_access_allowed() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION foundation_private.deletion_access_allowed() TO authenticated, foundation_writer;
DO $policies$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['profiles','student_semesters','student_subjects','timetable','timetable_exceptions','attendance','attendance_baselines','attendance_changes'] LOOP
 EXECUTE format('CREATE POLICY deletion_access_guard ON public.%I AS RESTRICTIVE FOR ALL TO authenticated, foundation_writer USING ((select foundation_private.deletion_access_allowed())) WITH CHECK ((select foundation_private.deletion_access_allowed()))',t);
 END LOOP;
END;
$policies$;
COMMIT;
