-- Candidate for disposable CI only. No login or credentials provisioned.
BEGIN;
CREATE ROLE foundation_deletion_worker NOLOGIN NOINHERIT NOBYPASSRLS NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION;
GRANT USAGE ON SCHEMA foundation_private TO foundation_deletion_worker;
CREATE FUNCTION foundation_private.next_deletion_job()
RETURNS TABLE(user_id uuid, stage text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $worker$
 SELECT f.user_id,f.stage FROM foundation_private.account_deletion_fence f
 WHERE f.stage <> 'complete' ORDER BY f.created_at,f.user_id LIMIT 1
$worker$;
CREATE FUNCTION foundation_private.worker_purge(u uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $worker$
BEGIN
 PERFORM foundation_private.deletion_purge_step(u);
END;
$worker$;
CREATE FUNCTION foundation_private.worker_checkpoint(u uuid, expected text, next_stage text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $worker$
BEGIN
 IF NOT ((expected='fenced' AND next_stage='sessions-revoked') OR
 (expected='records-purged' AND next_stage='auth-removed') OR
 (expected='auth-removed' AND next_stage='complete')) THEN
 RAISE EXCEPTION 'Worker transition forbidden';
 END IF;
 PERFORM foundation_private.deletion_checkpoint(u,expected,next_stage);
END;
$worker$;
REVOKE ALL ON FUNCTION foundation_private.next_deletion_job(), foundation_private.worker_purge(uuid), foundation_private.worker_checkpoint(uuid,text,text)
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer;
GRANT EXECUTE ON FUNCTION foundation_private.next_deletion_job(), foundation_private.worker_purge(uuid), foundation_private.worker_checkpoint(uuid,text,text) TO foundation_deletion_worker;
COMMIT;
