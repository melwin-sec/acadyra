BEGIN;
CREATE FUNCTION foundation_private.worker_revoke_sessions(u uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $worker$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,52705));
 IF NOT EXISTS (SELECT 1 FROM foundation_private.account_deletion_fence WHERE user_id=u AND stage='fenced') THEN
 RAISE EXCEPTION 'Deletion stage mismatch'; END IF;
 DELETE FROM auth.sessions WHERE user_id=u;
 PERFORM foundation_private.deletion_checkpoint(u,'fenced','sessions-revoked');
END;
$worker$;
CREATE FUNCTION foundation_private.worker_verify_complete(u uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $worker$
BEGIN
 IF EXISTS (SELECT 1 FROM auth.users WHERE id=u) OR EXISTS (SELECT 1 FROM auth.sessions WHERE user_id=u) THEN
 RAISE EXCEPTION 'Auth removal not verified'; END IF;
 PERFORM foundation_private.deletion_checkpoint(u,'auth-removed','complete');
END;
$worker$;
REVOKE ALL ON FUNCTION foundation_private.worker_revoke_sessions(uuid), foundation_private.worker_verify_complete(uuid)
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer;
GRANT EXECUTE ON FUNCTION foundation_private.worker_revoke_sessions(uuid), foundation_private.worker_verify_complete(uuid) TO foundation_deletion_worker;
COMMIT;
