BEGIN;
DO $test$ BEGIN
 IF has_table_privilege('foundation_deletion_worker','public.profiles','SELECT') OR
 has_table_privilege('foundation_deletion_worker','public.profiles','DELETE') OR
 has_table_privilege('foundation_deletion_worker','foundation_private.account_deletion_fence','UPDATE') OR
 has_function_privilege('foundation_deletion_worker','foundation_private.consume_deletion_intent(uuid,uuid,uuid,timestamptz)','EXECUTE') THEN
 RAISE EXCEPTION 'Worker overprivileged'; END IF;
 IF NOT has_function_privilege('foundation_deletion_worker','foundation_private.worker_purge(uuid)','EXECUTE') THEN
 RAISE EXCEPTION 'Worker purge missing'; END IF;
END $test$;
SELECT foundation_private.begin_deletion_intent('10000000-0000-0000-0000-000000000099',gen_random_uuid());
SELECT foundation_private.consume_deletion_intent(user_id,session_id,gen_random_uuid(),clock_timestamp()) FROM foundation_private.account_deletion_intent WHERE user_id='10000000-0000-0000-0000-000000000099';
SELECT foundation_private.deletion_checkpoint('10000000-0000-0000-0000-000000000099','fenced','sessions-revoked');
SET LOCAL ROLE foundation_deletion_worker;
SELECT foundation_private.worker_purge('10000000-0000-0000-0000-000000000099');
DO $test$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM foundation_private.next_deletion_job() WHERE stage='records-purged') THEN
 RAISE EXCEPTION 'Resume checkpoint missing'; END IF;
END $test$;
RESET ROLE;
ROLLBACK;
