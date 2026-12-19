DO $preflight$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('acadyra_auth_private.before_user_created(jsonb)') AND NOT prosecdef AND provolatile='s' AND proconfig=ARRAY['search_path=""'] AND position('test_registration_allowlist' in prosrc)>0)
 OR NOT has_function_privilege('supabase_auth_admin','acadyra_auth_private.before_user_created(jsonb)','EXECUTE')
 OR EXISTS(SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) r(role_name) WHERE has_schema_privilege(r.role_name,'acadyra_auth_private','USAGE') OR has_function_privilege(r.role_name,'acadyra_auth_private.before_user_created(jsonb)','EXECUTE'))
 THEN RAISE EXCEPTION 'Unexpected existing auth hook or grants; no change made'; END IF;
END
$preflight$;

CREATE OR REPLACE FUNCTION acadyra_auth_private.before_user_created(event jsonb)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $hook$
 SELECT CASE WHEN
   event #>> '{metadata,name}' = 'before-user-created'
   AND jsonb_typeof(event->'user') = 'object'
   AND event #> '{user,is_anonymous}' = 'false'::jsonb
   AND event #>> '{user,app_metadata,provider}' = 'google'
   AND jsonb_typeof(event #> '{user,email}') = 'string'
   AND length(event #>> '{user,email}') BETWEEN 3 AND 254
   AND (event #>> '{user,email}') ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
 THEN '{}'::jsonb
 ELSE '{"error":{"http_code":403,"message":"Registration is not available for this account."}}'::jsonb
 END
$hook$;

DO $postflight$
DECLARE
 good jsonb := '{"metadata":{"name":"before-user-created"},"user":{"email":"synthetic@example.invalid","is_anonymous":false,"app_metadata":{"provider":"google"}}}';
 bad jsonb;
BEGIN
 IF acadyra_auth_private.before_user_created(good) IS DISTINCT FROM '{}'::jsonb THEN RAISE EXCEPTION 'Google signup not accepted'; END IF;
 FOR bad IN SELECT v FROM (VALUES
   ('{}'::jsonb),
   (NULL::jsonb),
   (jsonb_set(good,'{user,app_metadata,provider}','"email"')),
   (jsonb_set(good,'{user,app_metadata,provider}','"github"')),
   (jsonb_set(good,'{user,app_metadata,provider}','"phone"')),
   (jsonb_set(good,'{user,is_anonymous}','true')),
   (good #- '{user,is_anonymous}'),
   (good #- '{user,email}'),
   (jsonb_set(good,'{user,email}','"invalid"')),
   (jsonb_set(good,'{metadata,name}','"wrong-hook"')),
   ((good #- '{user,app_metadata}') || '{"user_metadata":{"provider":"google"}}'::jsonb)
 ) t(v) LOOP
 IF acadyra_auth_private.before_user_created(bad) #>> '{error,http_code}' IS DISTINCT FROM '403' THEN RAISE EXCEPTION 'Unexpected signup accepted'; END IF;
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('acadyra_auth_private.before_user_created(jsonb)') AND NOT prosecdef AND provolatile='s' AND proconfig=ARRAY['search_path=""'])
 OR NOT has_function_privilege('supabase_auth_admin','acadyra_auth_private.before_user_created(jsonb)','EXECUTE')
 OR EXISTS(SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) r(role_name) WHERE has_schema_privilege(r.role_name,'acadyra_auth_private','USAGE') OR has_function_privilege(r.role_name,'acadyra_auth_private.before_user_created(jsonb)','EXECUTE'))
 THEN RAISE EXCEPTION 'Auth hook security postconditions failed'; END IF;
END
$postflight$;