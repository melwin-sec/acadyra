-- Run only on disposable test DB, in the same transaction as candidate SQL.
DO $check$
BEGIN
  IF NOT has_schema_privilege('supabase_auth_admin','acadyra_auth_private','USAGE')
    OR NOT has_function_privilege('supabase_auth_admin','acadyra_auth_private.before_user_created(jsonb)','EXECUTE')
    OR NOT has_table_privilege('supabase_auth_admin','acadyra_auth_private.test_registration_allowlist','SELECT')
    OR has_table_privilege('supabase_auth_admin','acadyra_auth_private.test_registration_allowlist','INSERT,UPDATE,DELETE,TRUNCATE')
    OR has_schema_privilege('supabase_auth_admin','acadyra_auth_private','CREATE')
  THEN RAISE EXCEPTION 'Unexpected Auth role privileges'; END IF;
  FOR i IN 1..3 LOOP
    IF has_schema_privilege((ARRAY['anon','authenticated','service_role'])[i],'acadyra_auth_private','USAGE,CREATE')
      OR has_function_privilege((ARRAY['anon','authenticated','service_role'])[i],'acadyra_auth_private.before_user_created(jsonb)','EXECUTE')
      OR has_table_privilege((ARRAY['anon','authenticated','service_role'])[i],'acadyra_auth_private.test_registration_allowlist','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
    THEN RAISE EXCEPTION 'API role can access registration control'; END IF;
  END LOOP;
  IF (SELECT prosecdef FROM pg_proc WHERE oid='acadyra_auth_private.before_user_created(jsonb)'::regprocedure)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='acadyra_auth_private.test_registration_allowlist'::regclass)
  THEN RAISE EXCEPTION 'Unexpected function security or RLS'; END IF;
END
$check$;
SET LOCAL ROLE supabase_auth_admin;
DO $empty$
BEGIN
  IF NOT (acadyra_auth_private.before_user_created('{"metadata":{"name":"before-user-created"},"user":{"email":"approved@example.invalid","is_anonymous":false,"app_metadata":{"provider":"google"}}}') ? 'error') THEN RAISE EXCEPTION 'Empty allowlist allowed signup'; END IF;
END
$empty$;
RESET ROLE;
INSERT INTO acadyra_auth_private.test_registration_allowlist VALUES
 ('approved@example.invalid',now()+interval '1 hour',true),
 ('expired@example.invalid',now()-interval '1 hour',true),
 ('disabled@example.invalid',now()+interval '1 hour',false);
SET LOCAL ROLE supabase_auth_admin;
DO $cases$
DECLARE payload jsonb := '{"metadata":{"name":"before-user-created"},"user":{"email":"approved@example.invalid","is_anonymous":false,"app_metadata":{"provider":"google"}}}';
  bad jsonb;
BEGIN
  IF acadyra_auth_private.before_user_created(payload) <> '{}'::jsonb THEN RAISE EXCEPTION 'Approved account denied'; END IF;
  IF acadyra_auth_private.before_user_created(jsonb_set(payload,'{user,email}','"APPROVED@example.invalid"')) <> '{}'::jsonb THEN RAISE EXCEPTION 'Case normalization failed'; END IF;
  FOR bad IN SELECT unnest(ARRAY[
    NULL::jsonb,'{}'::jsonb,'[]'::jsonb,
    payload #- '{user,is_anonymous}',
    payload #- '{user,email}',
    payload #- '{user,app_metadata}',
    jsonb_set(payload,'{user,is_anonymous}','true'),
    jsonb_set(payload,'{user,is_anonymous}','"false"'),
    jsonb_set(payload,'{user,email}','"unapproved@example.invalid"'),
    jsonb_set(payload,'{user,email}','"expired@example.invalid"'),
    jsonb_set(payload,'{user,email}','"disabled@example.invalid"'),
    jsonb_set(payload,'{user,email}','"approved+alias@example.invalid"'),
    jsonb_set(payload,'{user,email}','" approved@example.invalid"'),
    jsonb_set(payload,'{user,email}','null'),
    jsonb_set(payload,'{user,app_metadata,provider}','"email"'),
    jsonb_set(payload,'{user,app_metadata,provider}','"github"'),
    jsonb_set(payload,'{metadata,name}','"other"'),
    jsonb_set(payload #- '{user,app_metadata}','{user,user_metadata}','{"provider":"google"}')
  ]) LOOP
    IF NOT coalesce(acadyra_auth_private.before_user_created(bad) ? 'error',false) THEN RAISE EXCEPTION 'Unexpected allowed negative case'; END IF;
  END LOOP;
END
$cases$;
RESET ROLE;
