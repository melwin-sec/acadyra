-- Disposable rehearsal only. Synthetic existing account/profile; no real identity.
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
 IF current_database()<>'postgres' OR current_setting('cat02b.disposable_rehearsal',true) IS DISTINCT FROM 'ci-only'
 OR (SELECT count(*) FROM auth.users)<>0 OR (SELECT count(*) FROM public.profiles)<>0
 OR (SELECT count(*) FROM supabase_migrations.schema_migrations)<>2
 THEN RAISE EXCEPTION 'Not a clean disposable rehearsal'; END IF;
END $$;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_app_meta_data)
VALUES ('72000000-0000-4000-8000-000000000001','cat02b-existing@example.invalid',now(),'{"provider":"google"}');
INSERT INTO public.profiles(id,full_name) VALUES ('72000000-0000-4000-8000-000000000001','Synthetic existing profile');
INSERT INTO acadyra_auth_private.test_registration_allowlist(email,expires_at,enabled)
VALUES ('cat02b-existing@example.invalid',now()-interval '1 hour',false);
COMMIT;
