-- Disposable native candidate. Never install against hosted Storage without review.
BEGIN;
DO $$ BEGIN
 IF current_setting('acadyra.deletion_install_mode',true) IS DISTINCT FROM 'disposable-ci-only'
 OR to_regclass('storage.objects') IS NULL
 OR NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='student-avatars' AND public IS FALSE)
 THEN RAISE EXCEPTION 'Disposable deletion Storage installation required'; END IF;
END $$;

CREATE POLICY deletion_avatar_access_guard ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
 USING (bucket_id <> 'student-avatars' OR (SELECT foundation_private.deletion_access_allowed()))
 WITH CHECK (bucket_id <> 'student-avatars' OR (SELECT foundation_private.deletion_access_allowed()));

-- Serialize object metadata writes with the same lock used by authorization.
-- Do not delete or otherwise manipulate Storage metadata directly.
CREATE FUNCTION foundation_private.guard_deletion_avatar_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $body$
DECLARE u uuid;
BEGIN
 IF NEW.bucket_id <> 'student-avatars' THEN RETURN NEW; END IF;
 IF NEW.name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/avatar[.]jpg$'
 THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Invalid avatar path'; END IF;
 u := split_part(NEW.name,'/',1)::uuid;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,52705));
 IF EXISTS (SELECT 1 FROM foundation_private.account_deletion_fence WHERE user_id=u)
 THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Account deletion pending'; END IF;
 RETURN NEW;
END;
$body$;
REVOKE ALL ON FUNCTION foundation_private.guard_deletion_avatar_write()
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer, foundation_deletion_worker, foundation_deletion_authorizer;
CREATE TRIGGER account_deletion_avatar_guard BEFORE INSERT OR UPDATE ON storage.objects
 FOR EACH ROW EXECUTE FUNCTION foundation_private.guard_deletion_avatar_write();

CREATE FUNCTION foundation_private.assert_deletion_storage_empty(u uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $body$
BEGIN
 IF EXISTS (SELECT 1 FROM storage.objects WHERE
   owner_id=u::text OR (bucket_id='student-avatars' AND split_part(name,'/',1)=u::text))
 THEN RAISE EXCEPTION 'Storage cleanup incomplete'; END IF;
END;
$body$;
REVOKE ALL ON FUNCTION foundation_private.assert_deletion_storage_empty(uuid)
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer, foundation_deletion_worker, foundation_deletion_authorizer;

CREATE OR REPLACE FUNCTION foundation_private.worker_purge(u uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $body$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,52705));
 IF NOT EXISTS (SELECT 1 FROM foundation_private.account_deletion_fence WHERE user_id=u AND stage='sessions-revoked')
 THEN RAISE EXCEPTION 'Deletion stage mismatch'; END IF;
 PERFORM foundation_private.assert_deletion_storage_empty(u);
 PERFORM foundation_private.deletion_purge_step(u);
END;
$body$;
CREATE OR REPLACE FUNCTION foundation_private.worker_verify_complete(u uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $body$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,52705));
 IF EXISTS (SELECT 1 FROM auth.users WHERE id=u) OR EXISTS (SELECT 1 FROM auth.sessions WHERE user_id=u)
 OR EXISTS (SELECT 1 FROM auth.identities WHERE user_id=u)
 THEN RAISE EXCEPTION 'Auth removal not verified'; END IF;
 IF EXISTS (SELECT 1 FROM public.profiles WHERE id=u)
 OR EXISTS (SELECT 1 FROM public.student_semesters WHERE user_id=u)
 OR EXISTS (SELECT 1 FROM public.student_subjects WHERE user_id=u)
 OR EXISTS (SELECT 1 FROM public.timetable WHERE user_id=u)
 OR EXISTS (SELECT 1 FROM public.timetable_exceptions WHERE user_id=u)
 OR EXISTS (SELECT 1 FROM public.attendance WHERE user_id=u)
 OR EXISTS (SELECT 1 FROM public.attendance_baselines WHERE user_id=u)
 OR EXISTS (SELECT 1 FROM public.attendance_changes WHERE user_id=u OR actor_user_id=u)
 THEN RAISE EXCEPTION 'Personal record removal not verified'; END IF;
 PERFORM foundation_private.assert_deletion_storage_empty(u);
 PERFORM foundation_private.deletion_checkpoint(u,'auth-removed','complete');
END;
$body$;
COMMIT;
