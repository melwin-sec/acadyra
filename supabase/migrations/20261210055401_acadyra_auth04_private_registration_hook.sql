-- AUTH-04: verified against merged develop 1674cf7d1553ed8f6a4c1d4190206493abeff205.
-- Apply as one recorded migration; assertions abort the migration on any failure.
DO $preflight$
BEGIN
 IF to_regnamespace('acadyra_auth_private') IS NOT NULL
 OR (SELECT count(*) FROM supabase_migrations.schema_migrations) <> 1
 OR NOT EXISTS(SELECT 1 FROM supabase_migrations.schema_migrations WHERE version='20261209144012' AND name='acadyra_db02_foundation_v2_inactive_cse')
 OR (SELECT count(*) FROM pg_tables WHERE schemaname='public') <> 11
 OR (SELECT count(*) FROM pg_tables WHERE schemaname='public' AND rowsecurity) <> 11
 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public') <> 25
 OR (SELECT count(*) FROM public.subjects) <> 101
 OR (SELECT count(*) FROM public.curriculum) <> 107
 OR EXISTS(SELECT 1 FROM public.branches WHERE is_active)
 OR EXISTS(SELECT 1 FROM public.subjects WHERE is_active)
 OR EXISTS(SELECT 1 FROM public.curriculum WHERE is_active)
 OR EXISTS(SELECT 1 FROM auth.users)
 OR EXISTS(SELECT 1 FROM auth.sessions)
 OR EXISTS(SELECT 1 FROM public.profiles)
 OR EXISTS(SELECT 1 FROM public.attendance)
 OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='supabase_auth_admin' AND NOT rolsuper AND NOT rolbypassrls)
 OR EXISTS(SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) AS r(role_name) WHERE pg_has_role(r.role_name,'supabase_auth_admin','MEMBER'))
 THEN RAISE EXCEPTION 'AUTH-04 hosted preconditions failed'; END IF;
END
$preflight$;

-- AUTH-03 candidate. Apply atomically only after review and explicit hosted approval.
-- Empty by default. Does not enable the managed Auth hook or change signup settings.
CREATE SCHEMA acadyra_auth_private;
REVOKE ALL ON SCHEMA acadyra_auth_private FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT USAGE ON SCHEMA acadyra_auth_private TO supabase_auth_admin;

CREATE TABLE acadyra_auth_private.test_registration_allowlist (
  email text PRIMARY KEY CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 3 AND 254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  expires_at timestamptz NOT NULL,
  enabled boolean NOT NULL DEFAULT false
);
ALTER TABLE acadyra_auth_private.test_registration_allowlist ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE acadyra_auth_private.test_registration_allowlist FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT SELECT ON TABLE acadyra_auth_private.test_registration_allowlist TO supabase_auth_admin;
CREATE POLICY auth_hook_read_allowlist ON acadyra_auth_private.test_registration_allowlist
  FOR SELECT TO supabase_auth_admin USING (true);

CREATE FUNCTION acadyra_auth_private.before_user_created(event jsonb)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $hook$
  SELECT CASE WHEN
    event #>> '{metadata,name}' = 'before-user-created'
    AND jsonb_typeof(event->'user') = 'object'
    AND event #> '{user,is_anonymous}' = 'false'::jsonb
    AND event #>> '{user,app_metadata,provider}' = 'google'
    AND jsonb_typeof(event #> '{user,email}') = 'string'
    AND EXISTS (
      SELECT 1 FROM acadyra_auth_private.test_registration_allowlist a
      WHERE a.email = lower(event #>> '{user,email}')
      AND a.enabled AND a.expires_at > now()
    )
  THEN '{}'::jsonb
  ELSE '{"error":{"http_code":403,"message":"Registration is not available for this account."}}'::jsonb
  END
$hook$;
REVOKE ALL ON FUNCTION acadyra_auth_private.before_user_created(jsonb) FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION acadyra_auth_private.before_user_created(jsonb) TO supabase_auth_admin;

-- Intentionally no seed data. Private schema must never be exposed via Data API.
-- Hook checks creation only; removing an allowlist entry does not revoke an existing account/session.

DO $postflight$
DECLARE
 schema_name constant text := 'acadyra_auth_private';
 table_name constant text := 'acadyra_auth_private.test_registration_allowlist';
 function_name constant text := 'acadyra_auth_private.before_user_created(jsonb)';
BEGIN
 IF (SELECT count(*) FROM pg_tables WHERE schemaname='public') <> 11
 OR (SELECT count(*) FROM pg_tables WHERE schemaname='public' AND rowsecurity) <> 11
 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public') <> 25
 OR (SELECT count(*) FROM public.subjects) <> 101
 OR (SELECT count(*) FROM public.curriculum) <> 107
 OR EXISTS(SELECT 1 FROM public.branches WHERE is_active)
 OR EXISTS(SELECT 1 FROM public.subjects WHERE is_active)
 OR EXISTS(SELECT 1 FROM public.curriculum WHERE is_active)
 OR EXISTS(SELECT 1 FROM auth.users)
 OR EXISTS(SELECT 1 FROM auth.sessions)
 OR EXISTS(SELECT 1 FROM public.profiles)
 OR EXISTS(SELECT 1 FROM public.attendance)
 OR EXISTS(SELECT 1 FROM acadyra_auth_private.test_registration_allowlist)
 OR (SELECT count(*) FROM pg_tables WHERE schemaname=schema_name) <> 1
 OR NOT EXISTS(SELECT 1 FROM pg_tables WHERE schemaname=schema_name AND tablename='test_registration_allowlist' AND rowsecurity)
 OR (SELECT count(*) FROM pg_policies WHERE schemaname=schema_name) <> 1
 OR NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname=schema_name AND tablename='test_registration_allowlist' AND policyname='auth_hook_read_allowlist' AND cmd='SELECT' AND roles=ARRAY['supabase_auth_admin']::name[])
 OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure(function_name) AND NOT prosecdef AND provolatile='s' AND proconfig=ARRAY['search_path=""'])
 OR NOT has_schema_privilege('supabase_auth_admin',schema_name,'USAGE')
 OR has_schema_privilege('supabase_auth_admin',schema_name,'CREATE')
 OR NOT has_table_privilege('supabase_auth_admin',table_name,'SELECT')
 OR EXISTS(SELECT 1 FROM unnest(ARRAY['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) AS p(privilege) WHERE has_table_privilege('supabase_auth_admin',table_name,p.privilege))
 OR NOT has_function_privilege('supabase_auth_admin',function_name,'EXECUTE')
 OR EXISTS(SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) AS r(role_name) WHERE has_schema_privilege(r.role_name,schema_name,'USAGE') OR has_schema_privilege(r.role_name,schema_name,'CREATE') OR has_function_privilege(r.role_name,function_name,'EXECUTE') OR EXISTS(SELECT 1 FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) AS p(privilege) WHERE has_table_privilege(r.role_name,table_name,p.privilege)))
 OR EXISTS(SELECT 1 FROM pg_namespace n CROSS JOIN LATERAL aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) a WHERE n.nspname=schema_name AND a.grantee=0)
 OR EXISTS(SELECT 1 FROM pg_class c CROSS JOIN LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a WHERE c.oid=to_regclass(table_name) AND a.grantee=0)
 OR EXISTS(SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE p.oid=to_regprocedure(function_name) AND a.grantee=0)
 OR acadyra_auth_private.before_user_created('{"metadata":{"name":"before-user-created"},"user":{"email":"synthetic@example.invalid","is_anonymous":false,"app_metadata":{"provider":"google"}}}'::jsonb) #>> '{error,http_code}' IS DISTINCT FROM '403'
 OR acadyra_auth_private.before_user_created('{}'::jsonb) #>> '{error,http_code}' IS DISTINCT FROM '403'
 THEN RAISE EXCEPTION 'AUTH-04 hosted postconditions failed'; END IF;
END
$postflight$;
