-- UXV2-15B candidate only. Not a hosted migration or callable application RPC.
-- Activation requires durable write fencing, reauthentication and Auth reconciliation.
BEGIN;
CREATE FUNCTION foundation_private.purge_personal_records(p_user uuid)
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog
AS $$
BEGIN
  IF p_user IS NULL THEN RAISE EXCEPTION 'Missing deletion identity'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text, 52705));
  -- Block concurrent application writes during this transaction, including direct
  -- profile writes. A durable per-account fence is still required before activation.
  LOCK TABLE public.profiles, public.student_semesters, public.student_subjects,
    public.timetable, public.timetable_exceptions, public.attendance,
    public.attendance_baselines, public.attendance_changes IN SHARE ROW EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM public.attendance_changes
    WHERE actor_user_id = p_user AND user_id <> p_user) THEN
    RAISE EXCEPTION 'Unexpected foreign audit dependency';
  END IF;
  DELETE FROM public.attendance_changes WHERE user_id = p_user;
  DELETE FROM public.attendance WHERE user_id = p_user;
  DELETE FROM public.attendance_baselines WHERE user_id = p_user;
  DELETE FROM public.timetable_exceptions WHERE user_id = p_user;
  DELETE FROM public.timetable WHERE user_id = p_user;
  DELETE FROM public.student_subjects WHERE user_id = p_user;
  DELETE FROM public.student_semesters WHERE user_id = p_user;
  DELETE FROM public.profiles WHERE id = p_user;
END;
$$;
REVOKE ALL ON FUNCTION foundation_private.purge_personal_records(uuid)
  FROM PUBLIC, anon, authenticated, service_role, foundation_writer;
COMMIT;
