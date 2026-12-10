-- Runner-local only. Positive and negative operations are rolled back.
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
 IF current_setting('cat03b.disposable_rehearsal',true) IS DISTINCT FROM 'ci-only'
 OR (SELECT count(*) FROM supabase_migrations.schema_migrations)<>4
 OR NOT EXISTS(SELECT 1 FROM supabase_migrations.schema_migrations WHERE name='cat03b_pilot_rehearsal')
 OR (SELECT count(*) FROM auth.users)<>1 OR (SELECT count(*) FROM public.profiles)<>1
 OR (SELECT count(*) FROM public.curriculum WHERE is_active)<>19
 OR (SELECT count(*) FROM public.subjects WHERE is_active)<>15
 OR EXISTS(SELECT 1 FROM public.curriculum WHERE is_active AND semester>2)
 THEN RAISE EXCEPTION 'Expected disposable S1/S2 publication'; END IF;
END $$;
INSERT INTO auth.users(id)
 SELECT format('73000000-0000-4000-8000-%s',lpad(i::text,12,'0'))::uuid FROM generate_series(1,4) i;
INSERT INTO public.profiles(id,full_name)
 SELECT format('73000000-0000-4000-8000-%s',lpad(i::text,12,'0'))::uuid,'Synthetic pilot '||i FROM generate_series(1,4) i;
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
 b uuid;
 i integer;
 n integer;
 u uuid;
 s1 uuid;
 s2 uuid;
 last_s2 uuid;
 chosen jsonb;
 complement jsonb;
 science text;
 wellness text;
 other_science text;
 other_wellness text;
 fixed1 constant text[] := ARRAY['GAMAT101','GMEST103','GXEST104','UCEST105','GXESL106'];
 fixed2 constant text[] := ARRAY['GAMAT201','GXEST203','GXEST204','PCCST205','UCEST206','GXESL208'];
BEGIN
 SELECT id INTO b FROM public.branches WHERE code='CSE';
 IF b IS NULL OR (SELECT count(*) FROM public.curriculum)<>19 OR (SELECT count(*) FROM public.subjects)<>15
 OR EXISTS(SELECT 1 FROM public.curriculum WHERE semester>2)
 OR EXISTS(SELECT 1 FROM public.subjects WHERE code='UCSEM129')
 THEN RAISE EXCEPTION 'Wrong student-visible pilot scope'; END IF;
 FOR i IN 1..4 LOOP
  u:=format('73000000-0000-4000-8000-%s',lpad(i::text,12,'0'))::uuid;
  PERFORM set_config('request.jwt.claim.sub',u::text,true);
  science:=CASE WHEN i<=2 THEN 'GAPHT121' ELSE 'GXCYT122' END;
  wellness:=CASE WHEN i%2=1 THEN 'UCHWT127' ELSE 'UCHUT128' END;
  other_science:=CASE WHEN science='GAPHT121' THEN 'GXCYT122' ELSE 'GAPHT121' END;
  other_wellness:=CASE WHEN wellness='UCHWT127' THEN 'UCHUT128' ELSE 'UCHWT127' END;
  SELECT jsonb_agg(c.id ORDER BY t.code) INTO chosen FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id WHERE c.branch_id=b AND c.semester=1 AND t.code IN (science,wellness);
  IF jsonb_array_length(chosen) IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'Fixture choice missing'; END IF;
  BEGIN
   PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id',b,'semester',1,'choices','[]'::jsonb));
   RAISE EXCEPTION 'Missing choice accepted' USING ERRCODE='ZX001';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Invalid selection cardinality' THEN RAISE; END IF; END;
  BEGIN
   PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id',b,'semester',1,'choices',chosen||chosen));
   RAISE EXCEPTION 'Duplicate choice accepted' USING ERRCODE='ZX001';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Duplicate choices' THEN RAISE; END IF; END;
  BEGIN
   PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id',b,'semester',1,'choices',(SELECT jsonb_agg(c.id) FROM public.curriculum c WHERE c.branch_id=b AND c.semester=1 AND c.selection_slot='science')));
   RAISE EXCEPTION 'Two options in one slot accepted' USING ERRCODE='ZX001';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Invalid selection cardinality' THEN RAISE; END IF; END;
  BEGIN
   PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id',b,'semester',1,'choices',jsonb_build_array(chosen->0,(SELECT c.id FROM public.curriculum c WHERE c.branch_id=b AND c.semester=2 AND c.selection_slot='science' LIMIT 1))));
   RAISE EXCEPTION 'Wrong semester option accepted' USING ERRCODE='ZX001';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Ineligible choice' THEN RAISE; END IF; END;
  IF EXISTS(SELECT 1 FROM public.student_semesters) OR EXISTS(SELECT 1 FROM public.student_subjects) THEN RAISE EXCEPTION 'Invalid request partially allocated'; END IF;
  s1:=(public.foundation_mutate('start_semester',jsonb_build_object('branch_id',b,'semester',1,'choices',chosen))->>'semester_id')::uuid;
  IF (SELECT count(*) FROM public.student_subjects WHERE student_semester_id=s1)<>7
  OR EXISTS(SELECT 1 FROM public.student_subjects WHERE student_semester_id=s1 AND NOT(code=ANY(fixed1||ARRAY[science,wellness])))
  THEN RAISE EXCEPTION 'S1 allocation mismatch for combination %',i; END IF;
  SELECT jsonb_agg(curriculum_id ORDER BY subject_code) INTO complement FROM public.foundation_rotation_suggestions(b,2::smallint) WHERE suggested;
  IF jsonb_array_length(complement) IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'Missing complementary suggestions'; END IF;
  s2:=(public.foundation_mutate('start_semester',jsonb_build_object('branch_id',b,'semester',2,'choices',complement,'archive_semester_id',s1))->>'semester_id')::uuid;
  IF (SELECT count(*) FROM public.student_subjects WHERE student_semester_id=s2)<>8
  OR EXISTS(SELECT 1 FROM public.student_subjects WHERE student_semester_id=s2 AND NOT(code=ANY(fixed2||ARRAY[other_science,other_wellness])))
  OR (SELECT status FROM public.student_semesters WHERE id=s1) IS DISTINCT FROM 'archived'
  OR (SELECT count(*) FROM public.student_subjects WHERE student_semester_id=s1)<>7
  THEN RAISE EXCEPTION 'S2 complementary allocation or history mismatch for combination %',i; END IF;
  FOR n IN 3..8 LOOP
   BEGIN
    PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id',b,'semester',n,'choices','[]'::jsonb,'archive_semester_id',s2));
    RAISE EXCEPTION 'Unpublished semester accepted' USING ERRCODE='ZX001';
   EXCEPTION WHEN SQLSTATE 'P0001' THEN
    IF SQLERRM IS DISTINCT FROM (CASE WHEN n<=5 THEN 'Semester not approved' ELSE 'Semester not supported' END) THEN RAISE; END IF;
   END;
  END LOOP;
  IF (SELECT status FROM public.student_semesters WHERE id=s2) IS DISTINCT FROM 'active' THEN RAISE EXCEPTION 'Rejected request changed current semester'; END IF;
  IF i>1 THEN
   IF EXISTS(SELECT 1 FROM public.student_semesters WHERE id=last_s2) OR EXISTS(SELECT 1 FROM public.student_subjects WHERE student_semester_id=last_s2) THEN RAISE EXCEPTION 'Cross-student visibility'; END IF;
   BEGIN
    PERFORM public.foundation_mutate('save_timetable',jsonb_build_object('semester_id',last_s2,'entries','[]'::jsonb));
    RAISE EXCEPTION 'Cross-student write accepted' USING ERRCODE='ZX001';
   EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  END IF;
  last_s2:=s2;
 END LOOP;
END
$test$;
RESET ROLE;
ROLLBACK;
-- Corruption scenarios use separate transactions; catalogue changes never persist.
BEGIN;
UPDATE public.curriculum c SET is_active=false FROM public.subjects t WHERE c.subject_id=t.id AND c.semester=1 AND t.code='GAMAT101';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','72000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE b uuid; BEGIN
 SELECT id INTO b FROM public.branches WHERE code='CSE';
 BEGIN
  PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id',b,'semester',1,'choices','[]'::jsonb));
  RAISE EXCEPTION 'Missing fixed accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Incomplete or changed semester catalogue' THEN RAISE; END IF; END;
 IF EXISTS(SELECT 1 FROM public.student_semesters) THEN RAISE EXCEPTION 'Unexpected allocation'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
BEGIN;
UPDATE public.curriculum SET is_active=false WHERE semester=1 AND selection_slot='wellness';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','72000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE b uuid; BEGIN
 SELECT id INTO b FROM public.branches WHERE code='CSE';
 BEGIN
  PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id',b,'semester',1,'choices','[]'::jsonb));
  RAISE EXCEPTION 'Missing rotation group accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Incomplete or changed semester catalogue' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
ROLLBACK;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.curriculum WHERE is_active)<>19 OR (SELECT count(*) FROM public.subjects WHERE is_active)<>15
 OR (SELECT count(*) FROM auth.users)<>1 OR (SELECT count(*) FROM public.profiles)<>1
 OR EXISTS(SELECT 1 FROM public.student_semesters) OR EXISTS(SELECT 1 FROM public.student_subjects) OR EXISTS(SELECT 1 FROM public.attendance)
 THEN RAISE EXCEPTION 'Disposable tests leaked state'; END IF;
END $$;
SELECT 'CAT-03B all four S1/S2 combinations, archive, isolation and fail-closed allocation passed' AS result;
