-- ONLY disposable runner-local Supabase. Never execute in a hosted database.
BEGIN;
DO $$ BEGIN
 IF current_setting('foundation.disposable_seed',true) IS DISTINCT FROM 'ci-only' OR current_database()<>'postgres' OR to_regprocedure('public.foundation_mutate(text,jsonb)') IS NULL THEN RAISE EXCEPTION 'Disposable native test publication only'; END IF;
 IF (SELECT count(*) FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE')<>107 OR EXISTS(SELECT 1 FROM public.branches WHERE code='CSE' AND is_active) OR EXISTS(SELECT 1 FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND c.is_active) THEN RAISE EXCEPTION 'Expected inactive draft'; END IF;
END $$;
UPDATE public.branches SET is_active=true,catalogue_status='verified',source_file='synthetic-fixture',source_sha256=repeat('0',64),source_verification='hash_matched' WHERE code='CSE';
UPDATE public.curriculum SET is_active=true,source_status='source_verified' WHERE branch_id=(SELECT id FROM public.branches WHERE code='CSE') AND semester BETWEEN 1 AND 5;
UPDATE public.subjects SET is_active=true WHERE id IN (SELECT c.subject_id FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND c.is_active);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND c.is_active)<>61 OR EXISTS(SELECT 1 FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND c.is_active AND c.semester>=6) THEN RAISE EXCEPTION 'Unexpected test publication scope'; END IF;
END $$;
COMMIT;
