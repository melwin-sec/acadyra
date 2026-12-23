BEGIN;
DO $test$
DECLARE u uuid := gen_random_uuid(); s uuid := gen_random_uuid(); n uuid := gen_random_uuid();
BEGIN
 IF has_function_privilege('authenticated','foundation_private.consume_deletion_intent(uuid,uuid,uuid,timestamptz)','EXECUTE') THEN RAISE EXCEPTION 'Public intent access'; END IF;
 IF has_function_privilege('service_role','foundation_private.purge_personal_records(uuid)','EXECUTE') THEN RAISE EXCEPTION 'Unexpected purge access'; END IF;
 PERFORM foundation_private.begin_deletion_intent(u,s);
 BEGIN
   PERFORM foundation_private.begin_deletion_intent(u,s);
   RAISE EXCEPTION 'Rate limit failed';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'Intent rate limited' THEN RAISE; END IF;
 END;
 PERFORM foundation_private.consume_deletion_intent(u,s,n,clock_timestamp());
 IF NOT EXISTS (SELECT 1 FROM foundation_private.account_deletion_fence WHERE user_id=u) THEN RAISE EXCEPTION 'Fence missing'; END IF;
 BEGIN
   PERFORM foundation_private.consume_deletion_intent(u,s,n,clock_timestamp());
   RAISE EXCEPTION 'Replay accepted';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'Invalid or expired intent' THEN RAISE; END IF;
 END;
 PERFORM foundation_private.purge_personal_records(u);
 PERFORM foundation_private.purge_personal_records(u);
END;
$test$;
ROLLBACK;
