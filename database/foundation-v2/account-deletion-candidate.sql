-- UXV2-15B candidate only. Not a hosted migration or callable application RPC.
-- Activation requires verified reauthentication and Auth reconciliation.
BEGIN;
CREATE TABLE foundation_private.account_deletion_fence (
  user_id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE foundation_private.account_deletion_fence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON foundation_private.account_deletion_fence FROM PUBLIC, anon, authenticated, service_role, foundation_writer;

-- Serialize every personal write with the same per-account lock as the purge.
-- No caller-supplied identity: derive it from the affected row.
CREATE FUNCTION foundation_private.guard_deletion_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $
DECLARE u uuid;
BEGIN
  IF TG_TABLE_NAME = 'profiles' THEN u := NEW.id;
  ELSE u := NEW.user_id; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF TG_TABLE_NAME = 'profiles' THEN
      IF OLD.id IS DISTINCT FROM NEW.id THEN RAISE EXCEPTION 'Identity change forbidden'; END IF;
    ELSE
      IF OLD.user_id IS DISTINCT FROM NEW.user_id THEN RAISE EXCEPTION 'Identity change forbidden'; END IF;
    END IF;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(u::text, 52705));
  IF EXISTS (SELECT 1 FROM foundation_private.account_deletion_fence WHERE user_id = u) THEN
    RAISE EXCEPTION 'Account deletion pending';
  END IF;
  RETURN NEW;
END;
$;
REVOKE ALL ON FUNCTION foundation_private.guard_deletion_write() FROM PUBLIC, anon, authenticated, service_role, foundation_writer;
CREATE TRIGGER account_deletion_guard BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION foundation_private.guard_deletion_write();
CREATE TRIGGER account_deletion_guard BEFORE INSERT OR UPDATE ON public.student_semesters FOR EACH ROW EXECUTE FUNCTION foundation_private.guard_deletion_write();
CREATE TRIGGER account_deletion_guard BEFORE INSERT OR UPDATE ON public.student_subjects FOR EACH ROW EXECUTE FUNCTION foundation_private.guard_deletion_write();
CREATE TRIGGER account_deletion_guard BEFORE INSERT OR UPDATE ON public.timetable FOR EACH ROW EXECUTE FUNCTION foundation_private.guard_deletion_write();
CREATE TRIGGER account_deletion_guard BEFORE INSERT OR UPDATE ON public.timetable_exceptions FOR EACH ROW EXECUTE FUNCTION foundation_private.guard_deletion_write();
CREATE TRIGGER account_deletion_guard BEFORE INSERT OR UPDATE ON public.attendance FOR EACH ROW EXECUTE FUNCTION foundation_private.guard_deletion_write();
CREATE TRIGGER account_deletion_guard BEFORE INSERT OR UPDATE ON public.attendance_baselines FOR EACH ROW EXECUTE FUNCTION foundation_private.guard_deletion_write();
CREATE TRIGGER account_deletion_guard BEFORE INSERT OR UPDATE ON public.attendance_changes FOR EACH ROW EXECUTE FUNCTION foundation_private.guard_deletion_write();

CREATE FUNCTION foundation_private.purge_personal_records(p_user uuid)
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog
AS $$
BEGIN
  IF p_user IS NULL THEN RAISE EXCEPTION 'Missing deletion identity'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text, 52705));
  IF NOT EXISTS (SELECT 1 FROM foundation_private.account_deletion_fence WHERE user_id = p_user) THEN
    RAISE EXCEPTION 'Deletion fence required';
  END IF;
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
