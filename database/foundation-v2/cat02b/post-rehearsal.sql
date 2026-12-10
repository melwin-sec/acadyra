-- Disposable rehearsal assertions after recorded third migration.
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
 IF current_setting('cat02b.disposable_rehearsal',true) IS DISTINCT FROM 'ci-only'
 OR (SELECT count(*) FROM supabase_migrations.schema_migrations)<>3
 OR NOT EXISTS(SELECT 1 FROM supabase_migrations.schema_migrations WHERE name='cat02b_semester_allocation_guard')
 OR (SELECT count(*) FROM auth.users)<>1 OR (SELECT count(*) FROM public.profiles)<>1
 OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id='72000000-0000-4000-8000-000000000001' AND full_name='Synthetic existing profile')
 OR (SELECT count(*) FROM acadyra_auth_private.test_registration_allowlist)<>1
 OR EXISTS(SELECT 1 FROM acadyra_auth_private.test_registration_allowlist WHERE enabled)
 OR EXISTS(SELECT 1 FROM public.student_semesters) OR EXISTS(SELECT 1 FROM public.student_subjects)
 OR EXISTS(SELECT 1 FROM public.curriculum WHERE is_active)
 OR EXISTS(SELECT 1 FROM public.branches WHERE is_active OR catalogue_metadata ? 'approved_semesters')
 THEN RAISE EXCEPTION 'CAT-02B recorded rehearsal state mismatch'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','72000000-0000-4000-8000-000000000001',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.profiles)<>1 OR EXISTS(SELECT 1 FROM public.branches) OR EXISTS(SELECT 1 FROM public.curriculum) THEN RAISE EXCEPTION 'Unexpected visibility'; END IF;
 BEGIN
  PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id','72000000-0000-4000-8000-000000000002','semester',1,'choices','[]'::jsonb));
  RAISE EXCEPTION 'Inactive branch accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN
  IF SQLERRM<>'Invalid branch or semester' THEN RAISE; END IF;
 END;
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'CAT-02B recorded upgrade preserves existing profile and draft state' AS result;
