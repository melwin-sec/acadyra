BEGIN;
INSERT INTO auth.users(id) VALUES ('10000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000002');
INSERT INTO public.profiles(id,full_name) VALUES ('10000000-0000-0000-0000-000000000001','Synthetic A'),('10000000-0000-0000-0000-000000000002','Synthetic B');
SELECT foundation_private.begin_deletion_intent('10000000-0000-0000-0000-000000000001',gen_random_uuid());
SELECT foundation_private.consume_deletion_intent(user_id,session_id,gen_random_uuid(),clock_timestamp()) FROM foundation_private.account_deletion_intent WHERE user_id='10000000-0000-0000-0000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
DO $test$ BEGIN
 IF EXISTS (SELECT 1 FROM public.profiles) THEN RAISE EXCEPTION 'Fenced token read accepted'; END IF;
 UPDATE public.profiles SET full_name='Blocked';
 IF FOUND THEN RAISE EXCEPTION 'Fenced token update accepted'; END IF;
END $test$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
DO $test$ BEGIN
 IF (SELECT count(*) FROM public.profiles)<>1 THEN RAISE EXCEPTION 'Other student affected'; END IF;
 UPDATE public.profiles SET full_name='Synthetic B updated';
 IF NOT FOUND THEN RAISE EXCEPTION 'Other student update blocked'; END IF;
END $test$;
RESET ROLE;
ROLLBACK;
