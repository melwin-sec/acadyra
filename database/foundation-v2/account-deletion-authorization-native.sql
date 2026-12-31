-- Disposable native candidate; no production credentials or migration.
BEGIN;
CREATE ROLE foundation_deletion_authorizer NOLOGIN NOINHERIT NOBYPASSRLS NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION;
GRANT USAGE ON SCHEMA foundation_private TO foundation_deletion_authorizer;
ALTER TABLE foundation_private.account_deletion_intent ADD COLUMN provider_nonce uuid;
CREATE FUNCTION foundation_private.start_google_deletion(u uuid, s uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $body$
DECLARE n uuid := gen_random_uuid();
BEGIN
 IF NOT EXISTS (SELECT 1 FROM auth.sessions WHERE id=s AND user_id=u)
 OR NOT EXISTS (SELECT 1 FROM auth.identities WHERE user_id=u AND provider='google') THEN
 RAISE EXCEPTION 'Verified Google session required'; END IF;
 PERFORM foundation_private.begin_deletion_intent(u,s);
 UPDATE foundation_private.account_deletion_intent SET provider_nonce=n WHERE user_id=u;
 RETURN n;
END;
$body$;
CREATE FUNCTION foundation_private.authorize_google_deletion(u uuid, s uuid, google_sub text, n uuid, verified_at timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $body$
DECLARE intent foundation_private.account_deletion_intent%ROWTYPE;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,52705));
 SELECT * INTO intent FROM foundation_private.account_deletion_intent WHERE user_id=u;
 IF NOT FOUND OR n IS NULL OR intent.provider_nonce IS DISTINCT FROM n
 OR NOT EXISTS (SELECT 1 FROM auth.identities WHERE user_id=u AND provider='google' AND provider_id=google_sub)
 OR NOT EXISTS (SELECT 1 FROM auth.sessions WHERE id=intent.session_id AND user_id=u)
 OR NOT EXISTS (SELECT 1 FROM auth.sessions WHERE id=s AND user_id=u AND created_at>=intent.created_at)
 THEN RAISE EXCEPTION 'Google identity or session mismatch'; END IF;
 PERFORM foundation_private.consume_deletion_intent(u,intent.session_id,s,verified_at);
END;
$body$;
REVOKE ALL ON FUNCTION foundation_private.start_google_deletion(uuid,uuid),foundation_private.authorize_google_deletion(uuid,uuid,text,uuid,timestamptz)
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer, foundation_deletion_worker;
GRANT EXECUTE ON FUNCTION foundation_private.start_google_deletion(uuid,uuid),foundation_private.authorize_google_deletion(uuid,uuid,text,uuid,timestamptz) TO foundation_deletion_authorizer;
-- Preflight before exchanging a Google ID token for a separate Supabase
-- session. The original session must own the unconsumed intent.
CREATE FUNCTION foundation_private.verify_google_deletion_proof(u uuid, s uuid, google_sub text, n uuid, verified_at timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $body$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM foundation_private.account_deletion_intent i
   WHERE i.user_id=u AND i.session_id=s AND i.provider_nonce=n AND i.consumed_at IS NULL
   AND i.created_at >= clock_timestamp()-interval '5 minutes'
   AND verified_at BETWEEN i.created_at AND clock_timestamp())
 OR NOT EXISTS (SELECT 1 FROM auth.sessions WHERE id=s AND user_id=u)
 OR NOT EXISTS (SELECT 1 FROM auth.identities WHERE user_id=u AND provider='google' AND provider_id=google_sub)
 OR EXISTS (SELECT 1 FROM foundation_private.account_deletion_fence WHERE user_id=u)
 THEN RAISE EXCEPTION 'Invalid deletion proof'; END IF;
END;
$body$;
REVOKE ALL ON FUNCTION foundation_private.verify_google_deletion_proof(uuid,uuid,text,uuid,timestamptz)
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer, foundation_deletion_worker;
GRANT EXECUTE ON FUNCTION foundation_private.verify_google_deletion_proof(uuid,uuid,text,uuid,timestamptz) TO foundation_deletion_authorizer;
COMMIT;
