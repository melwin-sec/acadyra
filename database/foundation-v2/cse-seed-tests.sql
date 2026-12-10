\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE')<>107 THEN RAISE EXCEPTION 'Draft row count mismatch'; END IF;
 IF (SELECT count(DISTINCT c.subject_id) FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE')<>101 THEN RAISE EXCEPTION 'Draft subject count mismatch'; END IF;
 IF EXISTS(SELECT 1 FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id JOIN public.subjects t ON t.id=c.subject_id WHERE b.code='CSE' AND (b.is_active OR c.is_active OR t.is_active OR t.code LIKE 'OECST%' OR t.code LIKE '%/%')) THEN RAISE EXCEPTION 'Draft exposed or invalid subject'; END IF;
 IF (SELECT array_agg(n ORDER BY semester) FROM (SELECT c.semester,count(*)::int n FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' GROUP BY c.semester) x) IS DISTINCT FROM ARRAY[9,10,9,18,15,16,21,9] THEN RAISE EXCEPTION 'Semester coverage mismatch'; END IF;
END $$;
INSERT INTO auth.users(id) VALUES ('70000000-0000-0000-0000-000000000001'),('70000000-0000-0000-0000-000000000002');
INSERT INTO public.profiles(id,full_name) VALUES ('70000000-0000-0000-0000-000000000001','Synthetic catalogue A'),('70000000-0000-0000-0000-000000000002','Synthetic catalogue B');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','70000000-0000-0000-0000-000000000001',true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.branches WHERE code='CSE') OR EXISTS(SELECT 1 FROM public.subjects WHERE code='GAPHT121') THEN RAISE EXCEPTION 'Inactive catalogue visible'; END IF;
END $$;
RESET ROLE;
-- Test-only activation, rolled back below. S6–S8 deliberately remain unavailable.
UPDATE public.branches SET is_active=true,catalogue_status='verified',source_file='synthetic-fixture',source_sha256=repeat('0',64),source_verification='hash_matched' WHERE code='CSE';
UPDATE public.curriculum SET is_active=true,source_status='source_verified' WHERE branch_id=(SELECT id FROM public.branches WHERE code='CSE') AND semester<=5;
UPDATE public.subjects SET is_active=true WHERE id IN (SELECT c.subject_id FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND c.is_active);
-- Synthetic approval fixture only: snapshot the expected rows BEFORE tampering tests.
UPDATE public.branches b SET catalogue_metadata=jsonb_set(b.catalogue_metadata,'{approved_semesters}',
 (SELECT jsonb_object_agg(semester::text,expected) FROM (
  SELECT c.semester,jsonb_object_agg(t.code,jsonb_build_array(t.name,t.type,c.allocation_type,c.selection_slot,c.rotation_key,c.minimum_selections,c.maximum_selections,to_jsonb(c.required_companion_ids))) AS expected
  FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id
  WHERE c.branch_id=b.id AND c.is_active AND t.is_active GROUP BY c.semester
 ) x),true)
WHERE b.code='CSE';
SET LOCAL ROLE authenticated;
DO $test$
DECLARE branch uuid; a_sem uuid; b_sem uuid; next_sem uuid; choices_a jsonb; choices_b jsonb; selected jsonb; n integer;
BEGIN
 SELECT id INTO branch FROM public.branches WHERE code='CSE';
 SELECT jsonb_agg(c.id ORDER BY t.code) INTO choices_a FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id WHERE c.branch_id=branch AND c.semester=1 AND t.code IN ('GAPHT121','UCHWT127');
 SELECT jsonb_agg(c.id ORDER BY t.code) INTO choices_b FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id WHERE c.branch_id=branch AND c.semester=1 AND t.code IN ('GXCYT122','UCHUT128');
 BEGIN
  PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id',branch,'semester',1,'choices','[]'::jsonb));
  RAISE EXCEPTION 'Missing choices accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 BEGIN
  PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id',branch,'semester',1,'choices',choices_a||choices_b));
  RAISE EXCEPTION 'Both alternatives accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 a_sem:=(public.foundation_mutate('start_semester',jsonb_build_object('branch_id',branch,'semester',1,'choices',choices_a))->>'semester_id')::uuid;
 IF (SELECT count(*) FROM public.student_subjects WHERE student_semester_id=a_sem)<>7 OR EXISTS(SELECT 1 FROM public.student_subjects WHERE student_semester_id=a_sem AND code IN ('GXCYT122','UCHUT128','UCSEM129')) THEN RAISE EXCEPTION 'Incorrect A allocation'; END IF;
 PERFORM set_config('request.jwt.claim.sub','70000000-0000-0000-0000-000000000002',true);
 b_sem:=(public.foundation_mutate('start_semester',jsonb_build_object('branch_id',branch,'semester',1,'choices',choices_b))->>'semester_id')::uuid;
 IF (SELECT count(*) FROM public.student_subjects WHERE student_semester_id=b_sem)<>7 OR EXISTS(SELECT 1 FROM public.student_subjects WHERE student_semester_id=b_sem AND code IN ('GAPHT121','UCHWT127')) OR EXISTS(SELECT 1 FROM public.student_subjects WHERE student_semester_id=a_sem) THEN RAISE EXCEPTION 'Incorrect B allocation or ownership'; END IF;
 PERFORM set_config('request.jwt.claim.sub','70000000-0000-0000-0000-000000000001',true);
 SELECT jsonb_agg(curriculum_id ORDER BY subject_code) INTO selected FROM public.foundation_rotation_suggestions(branch,2::smallint) WHERE suggested;
 IF jsonb_array_length(selected) IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'Missing complementary suggestions'; END IF;
 next_sem:=(public.foundation_mutate('start_semester',jsonb_build_object('branch_id',branch,'semester',2,'choices',selected,'archive_semester_id',a_sem))->>'semester_id')::uuid;
 IF (SELECT count(*) FROM public.student_subjects WHERE student_semester_id=next_sem)<>8 OR (SELECT count(*) FROM public.student_subjects WHERE student_semester_id=next_sem AND code IN ('GXCYT122','UCHUT128'))<>2 THEN RAISE EXCEPTION 'S2 complement allocation failed'; END IF;
 FOR n IN 3..5 LOOP
  SELECT coalesce(jsonb_agg(id ORDER BY selection_slot),'[]'::jsonb) INTO selected FROM (SELECT DISTINCT ON (selection_slot) id,selection_slot FROM public.curriculum WHERE branch_id=branch AND semester=n AND selection_slot IS NOT NULL ORDER BY selection_slot,id) x;
  next_sem:=(public.foundation_mutate('start_semester',jsonb_build_object('branch_id',branch,'semester',n,'choices',selected,'archive_semester_id',next_sem))->>'semester_id')::uuid;
  IF (SELECT count(*) FROM public.student_subjects WHERE student_semester_id=next_sem)<>(CASE n WHEN 3 THEN 8 WHEN 4 THEN 8 ELSE 7 END) THEN RAISE EXCEPTION 'Allocation count mismatch S%',n; END IF;
 END LOOP;
 FOR n IN 6..8 LOOP
  BEGIN
   PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id',branch,'semester',n,'choices','[]'::jsonb,'archive_semester_id',next_sem));
   RAISE EXCEPTION 'Incomplete semester accepted' USING ERRCODE='ZX001';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 END LOOP;
 IF (SELECT status FROM public.student_semesters WHERE id=next_sem) IS DISTINCT FROM 'active' THEN RAISE EXCEPTION 'Failed allocation archived current semester'; END IF;
END $test$;
RESET ROLE;
ROLLBACK;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.branches WHERE code='CSE' AND is_active) OR EXISTS(SELECT 1 FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND c.is_active) THEN RAISE EXCEPTION 'Test activation persisted'; END IF;
END $$;
