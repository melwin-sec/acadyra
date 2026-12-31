-- Disposable candidate only. Install after native Storage and authorization.
BEGIN;
DO $$ BEGIN
 IF current_setting('acadyra.deletion_install_mode',true) IS DISTINCT FROM 'disposable-ci-only'
 THEN RAISE EXCEPTION 'Disposable deletion receipt installation required'; END IF;
END $$;
CREATE TABLE foundation_private.account_deletion_receipt (
 receipt_hash text PRIMARY KEY CHECK(receipt_hash ~ '^[0-9a-f]{64}$'),
 user_id uuid UNIQUE REFERENCES foundation_private.account_deletion_fence(user_id),
 completed_at timestamptz,
 CHECK ((user_id IS NULL) = (completed_at IS NOT NULL))
);
ALTER TABLE foundation_private.account_deletion_receipt ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON foundation_private.account_deletion_receipt
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer, foundation_deletion_authorizer, foundation_deletion_worker;

-- Receipt registration and fencing commit together. No separate status lookup
-- by email or user ID, no raw receipt or Google proof stored.
CREATE FUNCTION foundation_private.authorize_google_deletion_with_receipt(
 u uuid, s uuid, google_sub text, n uuid, verified_at timestamptz, h text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $body$
BEGIN
 IF h IS NULL OR h !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid receipt'; END IF;
 PERFORM foundation_private.authorize_google_deletion(u,s,google_sub,n,verified_at);
 INSERT INTO foundation_private.account_deletion_receipt(receipt_hash,user_id) VALUES(h,u);
END;
$body$;
REVOKE ALL ON FUNCTION foundation_private.authorize_google_deletion_with_receipt(uuid,uuid,text,uuid,timestamptz,text)
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer, foundation_deletion_worker;
REVOKE EXECUTE ON FUNCTION foundation_private.authorize_google_deletion(uuid,uuid,text,uuid,timestamptz) FROM foundation_deletion_authorizer;
GRANT EXECUTE ON FUNCTION foundation_private.authorize_google_deletion_with_receipt(uuid,uuid,text,uuid,timestamptz,text)
 TO foundation_deletion_authorizer;

-- Only a separately scoped server role can resolve a high-entropy capability.
CREATE ROLE foundation_deletion_status NOLOGIN NOINHERIT NOBYPASSRLS NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION;
GRANT USAGE ON SCHEMA foundation_private TO foundation_deletion_status;
CREATE FUNCTION foundation_private.deletion_receipt_status(h text)
RETURNS text LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog AS $body$
 SELECT coalesce((SELECT CASE WHEN completed_at IS NULL THEN 'pending' ELSE 'complete' END
 FROM foundation_private.account_deletion_receipt
 WHERE receipt_hash=h AND (completed_at IS NULL OR completed_at > clock_timestamp()-interval '30 days')), 'unknown')
$body$;
REVOKE ALL ON FUNCTION foundation_private.deletion_receipt_status(text)
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer, foundation_deletion_authorizer, foundation_deletion_worker;
GRANT EXECUTE ON FUNCTION foundation_private.deletion_receipt_status(text) TO foundation_deletion_status;

-- The existing verified final checkpoint fires this transactionally. Remove
-- intent/session/nonce metadata and detach the receipt from the user identity.
CREATE FUNCTION foundation_private.finish_deletion_receipt()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $body$
BEGIN
 UPDATE foundation_private.account_deletion_receipt SET user_id=NULL,completed_at=clock_timestamp()
 WHERE user_id=NEW.user_id AND completed_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Deletion receipt missing'; END IF;
 DELETE FROM foundation_private.account_deletion_intent WHERE user_id=NEW.user_id;
 RETURN NEW;
END;
$body$;
REVOKE ALL ON FUNCTION foundation_private.finish_deletion_receipt()
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer, foundation_deletion_authorizer, foundation_deletion_worker, foundation_deletion_status;
CREATE TRIGGER deletion_receipt_complete AFTER UPDATE OF stage ON foundation_private.account_deletion_fence
 FOR EACH ROW WHEN (OLD.stage IS DISTINCT FROM NEW.stage AND NEW.stage='complete')
 EXECUTE FUNCTION foundation_private.finish_deletion_receipt();

-- Expire completed receipts and abandoned intents; never remove pending jobs
-- or the identity fence until residual JWT lifetime has been reviewed.
CREATE FUNCTION foundation_private.expire_deletion_metadata()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $body$
BEGIN
 DELETE FROM foundation_private.account_deletion_receipt WHERE completed_at <= clock_timestamp()-interval '30 days';
 DELETE FROM foundation_private.account_deletion_intent i
 WHERE i.created_at < clock_timestamp()-interval '5 minutes'
 AND NOT EXISTS (SELECT 1 FROM foundation_private.account_deletion_fence f WHERE f.user_id=i.user_id);
END;
$body$;
REVOKE ALL ON FUNCTION foundation_private.expire_deletion_metadata()
 FROM PUBLIC, anon, authenticated, service_role, foundation_writer, foundation_deletion_authorizer, foundation_deletion_status;
GRANT EXECUTE ON FUNCTION foundation_private.expire_deletion_metadata() TO foundation_deletion_worker;
COMMIT;
