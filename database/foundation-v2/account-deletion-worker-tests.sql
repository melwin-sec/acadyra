BEGIN;
DO $test$
DECLARE u uuid := gen_random_uuid(); s uuid := gen_random_uuid(); n uuid := gen_random_uuid();
BEGIN
 IF has_function_privilege('authenticated','foundation_private.deletion_purge_step(uuid)','EXECUTE') OR
 has_function_privilege('service_role','foundation_private.deletion_checkpoint(uuid,text,text)','EXECUTE') THEN
 RAISE EXCEPTION 'Worker privilege exposed'; END IF;
 PERFORM foundation_private.begin_deletion_intent(u,s);
 PERFORM foundation_private.consume_deletion_intent(u,s,n,clock_timestamp());
 BEGIN
 PERFORM foundation_private.deletion_purge_step(u);
 RAISE EXCEPTION 'Premature purge accepted';
 EXCEPTION WHEN raise_exception THEN
 IF SQLERRM <> 'Deletion stage mismatch' THEN RAISE; END IF;
 END;
 PERFORM foundation_private.deletion_checkpoint(u,'fenced','sessions-revoked');
 PERFORM foundation_private.deletion_purge_step(u);
 IF NOT EXISTS (SELECT 1 FROM foundation_private.account_deletion_fence WHERE user_id=u AND stage='records-purged') THEN
 RAISE EXCEPTION 'Purge checkpoint missing'; END IF;
 BEGIN
 PERFORM foundation_private.deletion_checkpoint(u,'records-purged','complete');
 RAISE EXCEPTION 'Skipped verification';
 EXCEPTION WHEN raise_exception THEN
 IF SQLERRM <> 'Invalid deletion transition' THEN RAISE; END IF;
 END;
 PERFORM foundation_private.deletion_checkpoint(u,'records-purged','auth-removed');
 PERFORM foundation_private.deletion_checkpoint(u,'auth-removed','complete');
END;
$test$;
ROLLBACK;
