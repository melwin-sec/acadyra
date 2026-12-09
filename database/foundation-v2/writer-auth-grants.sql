-- Run as the owner of the Auth schema/function (supabase_admin on local Supabase).
-- Do not grant the writer any Auth table privileges or administrative membership.
BEGIN;
GRANT USAGE ON SCHEMA auth TO foundation_writer;
GRANT EXECUTE ON FUNCTION auth.uid() TO foundation_writer;
DO $$ BEGIN
 IF NOT has_schema_privilege('foundation_writer','auth','USAGE') OR NOT has_function_privilege('foundation_writer','auth.uid()','EXECUTE') THEN
 RAISE EXCEPTION 'Auth grants not effective';
 END IF;
 IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='auth' AND c.relkind IN ('r','p','v','m') AND (has_table_privilege('foundation_writer',c.oid,'SELECT') OR has_table_privilege('foundation_writer',c.oid,'INSERT') OR has_table_privilege('foundation_writer',c.oid,'UPDATE') OR has_table_privilege('foundation_writer',c.oid,'DELETE'))) THEN RAISE EXCEPTION 'Unexpected Auth table access'; END IF;
END $$;
COMMIT;
