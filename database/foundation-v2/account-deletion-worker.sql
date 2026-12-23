-- Candidate only; apply exclusively in disposable CI until release approval.
BEGIN;
ALTER TABLE foundation_private.account_deletion_fence
 ADD COLUMN stage text NOT NULL DEFAULT 'fenced'
 CHECK (stage IN ('fenced','sessions-revoked','records-purged','auth-removed','complete'));
CREATE FUNCTION foundation_private.deletion_checkpoint(u uuid, expected text, next_stage text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $worker$
BEGIN
 IF NOT ((expected='fenced' AND next_stage='sessions-revoked')
 OR (expected='sessions-revoked' AND next_stage='records-purged')
 OR (expected='records-purged' AND next_stage='auth-removed')
 OR (expected='auth-removed' AND next_stage='complete')) THEN
 RAISE EXCEPTION 'Invalid deletion transition';
 END IF;
 UPDATE foundation_private.account_deletion_fence SET stage=next_stage
 WHERE user_id=u AND stage=expected;
 IF NOT FOUND THEN RAISE EXCEPTION 'Deletion checkpoint conflict'; END IF;
END;
$worker$;
CREATE FUNCTION foundation_private.deletion_purge_step(u uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $worker$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,52705));
 IF NOT EXISTS (SELECT 1 FROM foundation_private.account_deletion_fence WHERE user_id=u AND stage='sessions-revoked') THEN
 RAISE EXCEPTION 'Deletion stage mismatch';
 END IF;
 PERFORM foundation_private.purge_personal_records(u);
 PERFORM foundation_private.deletion_checkpoint(u,'sessions-revoked','records-purged');
END;
$worker$;
REVOKE ALL ON FUNCTION foundation_private.deletion_checkpoint(uuid,text,text), foundation_private.deletion_purge_step(uuid)
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer;
COMMIT;
