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
