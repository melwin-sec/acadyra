\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users(id) VALUES ('10000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000002');
INSERT INTO public.profiles(id,full_name) VALUES ('10000000-0000-0000-0000-000000000001','Synthetic A'),('10000000-0000-0000-0000-000000000002','Synthetic B');
INSERT INTO public.branches(id,code,name,is_active,catalogue_status,source_file,source_sha256,source_verification) VALUES ('20000000-0000-0000-0000-000000000001','TEST','Synthetic branch',true,'verified','synthetic-fixture',repeat('0',64),'hash_matched');
INSERT INTO public.subjects(id,code,name,type,is_active) VALUES
('40000000-0000-0000-0000-000000000001','TEST-A','Synthetic fixed','theory',true),
('40000000-0000-0000-0000-000000000002','TEST-B','Synthetic choice B','practical',true),
('40000000-0000-0000-0000-000000000003','TEST-C','Synthetic choice C','practical',true);
INSERT INTO public.subjects(id,code,name,type,is_active) VALUES
('40000000-0000-0000-0000-000000000007','TEST-U','Synthetic unverified','unverified',true);
INSERT INTO public.subjects(id,code,name,type,is_active) VALUES
('40000000-0000-0000-0000-000000000008','TEST-P','Synthetic pending source','theory',true);
INSERT INTO public.curriculum(id,branch_id,semester,subject_id,allocation_type,selection_slot,rotation_key,source_reference,is_active) VALUES
('50000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',1,'40000000-0000-0000-0000-000000000001','fixed',NULL,NULL,'synthetic',true),
('50000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001',1,'40000000-0000-0000-0000-000000000002','rotational','science','science','synthetic',true),
('50000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000001',1,'40000000-0000-0000-0000-000000000003','rotational','science','science','synthetic',true),
('50000000-0000-0000-0000-000000000004','20000000-0000-0000-0000-000000000001',2,'40000000-0000-0000-0000-000000000001','fixed',NULL,NULL,'synthetic',true);
INSERT INTO public.curriculum(id,branch_id,semester,subject_id,allocation_type,source_reference,is_active) VALUES
('50000000-0000-0000-0000-000000000007','20000000-0000-0000-0000-000000000001',3,'40000000-0000-0000-0000-000000000007','fixed','synthetic',true),
('50000000-0000-0000-0000-000000000008','20000000-0000-0000-0000-000000000001',4,'40000000-0000-0000-0000-000000000008','fixed','synthetic',true);
-- Synthetic linked choice: TEST-B requires the fixed subject in semester 1.
UPDATE public.curriculum SET required_companion_ids=ARRAY['50000000-0000-0000-0000-000000000001'::uuid] WHERE id='50000000-0000-0000-0000-000000000002';
INSERT INTO public.curriculum(id,branch_id,semester,subject_id,allocation_type,selection_slot,rotation_key,source_reference,is_active) VALUES
('50000000-0000-0000-0000-000000000005','20000000-0000-0000-0000-000000000001',2,'40000000-0000-0000-0000-000000000002','rotational','science','science','synthetic',true),
('50000000-0000-0000-0000-000000000006','20000000-0000-0000-0000-000000000001',2,'40000000-0000-0000-0000-000000000003','rotational','science','science','synthetic',true);
UPDATE public.curriculum SET source_status='source_verified';
UPDATE public.curriculum SET source_status='extracted_pending_revision_check' WHERE id='50000000-0000-0000-0000-000000000008';
-- Synthetic approval fixture only: snapshot the expected rows BEFORE tampering tests.
UPDATE public.branches b SET catalogue_metadata=jsonb_set(b.catalogue_metadata,'{approved_semesters}',
 (SELECT jsonb_object_agg(semester::text,expected) FROM (
  SELECT c.semester,jsonb_object_agg(t.code,jsonb_build_array(t.name,t.type,c.allocation_type,c.selection_slot,c.rotation_key,c.minimum_selections,c.maximum_selections,to_jsonb(c.required_companion_ids))) AS expected
  FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id
  WHERE c.branch_id=b.id AND c.is_active AND t.is_active GROUP BY c.semester
 ) x),true)
WHERE b.code='TEST';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='foundation_writer' AND (rolsuper OR rolbypassrls OR rolcanlogin OR rolcreaterole)) THEN RAISE EXCEPTION 'unsafe writer role'; END IF;
 IF pg_has_role('authenticated','foundation_writer','MEMBER') OR has_function_privilege('anon','public.foundation_mutate(text,jsonb)','EXECUTE') OR has_function_privilege('anon','foundation_private.mutate(text,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'unsafe function grants'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
-- The update trigger is installed by operations.sql; test it as the profile owner.
UPDATE public.profiles SET full_name='Synthetic A updated' WHERE id='10000000-0000-0000-0000-000000000001';
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id='10000000-0000-0000-0000-000000000001' AND updated_at>created_at) THEN
  RAISE EXCEPTION 'updated_at trigger did not advance profile timestamp';
 END IF;
END $$;
DO $$ BEGIN
 BEGIN
  PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id','20000000-0000-0000-0000-000000000001','semester',3,'choices','[]'::jsonb));
  RAISE EXCEPTION 'test failure: unverified catalogue type accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN
  IF SQLERRM<>'Catalogue subject type is unverified' THEN RAISE; END IF;
 END;
END $$;
DO $$ BEGIN
 BEGIN
  PERFORM public.foundation_mutate('start_semester',jsonb_build_object('branch_id','20000000-0000-0000-0000-000000000001','semester',4,'choices','[]'::jsonb));
  RAISE EXCEPTION 'test failure: pending source row accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN
  IF SQLERRM<>'Catalogue source row is not verified' THEN RAISE; END IF;
 END;
END $$;
DO $test$
DECLARE base jsonb; sem uuid; nextsem uuid; sub uuid; custom uuid; a uuid; response jsonb; batch jsonb; item jsonb; args jsonb;
BEGIN
 base:=jsonb_build_object('branch_id','20000000-0000-0000-0000-000000000001','semester',1,'choices',jsonb_build_array('50000000-0000-0000-0000-000000000002'));
 BEGIN
 PERFORM public.foundation_mutate('start_semester',base||'{"choices":[]}'::jsonb);
 RAISE EXCEPTION 'test failure: missing choice accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 sem:=(public.foundation_mutate('start_semester',base)->>'semester_id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM public.foundation_rotation_suggestions('20000000-0000-0000-0000-000000000001',2::smallint) WHERE subject_code='TEST-C' AND suggested) THEN RAISE EXCEPTION 'complementary choice suggestion missing'; END IF;
 IF (SELECT count(*) FROM public.student_subjects WHERE student_semester_id=sem)<>2 THEN RAISE EXCEPTION 'fixed/selected allocation failed'; END IF;
 SELECT id INTO sub FROM public.student_subjects WHERE student_semester_id=sem AND code='TEST-B';
 args:=jsonb_build_object('semester_id',sem,'subject_id',sub);
 custom:=(public.foundation_mutate('add_custom_subject',jsonb_build_object('semester_id',sem,'name','Private synthetic subject','type','theory'))->>'subject_id')::uuid;
 BEGIN
 PERFORM public.foundation_mutate('add_custom_subject',jsonb_build_object('semester_id',sem,'name',' PRIVATE SYNTHETIC SUBJECT ','type','theory'));
 RAISE EXCEPTION 'duplicate custom subject accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Duplicate active subject' THEN RAISE; END IF; END;
 BEGIN
 PERFORM public.foundation_mutate('add_custom_subject',jsonb_build_object('semester_id',sem,'name','Another subject','code','test-a','type','theory'));
 RAISE EXCEPTION 'duplicate official code accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Duplicate active subject' THEN RAISE; END IF; END;
 PERFORM public.foundation_mutate('set_subject_preferences',jsonb_build_object('semester_id',sem,'subject_id',custom,'target',82.5,'counting_mode','per_session'));
 IF NOT EXISTS(SELECT 1 FROM public.student_subjects WHERE id=custom AND attendance_target=82.5 AND counting_mode='per_session') THEN RAISE EXCEPTION 'preferences not persisted'; END IF;
 BEGIN
 PERFORM public.foundation_mutate('set_subject_preferences',jsonb_build_object('semester_id',sem,'subject_id',custom,'target',101));
 RAISE EXCEPTION 'invalid target accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
 PERFORM public.foundation_mutate('replace_choice',jsonb_build_object('semester_id',sem,'subject_id',(SELECT id FROM public.student_subjects WHERE student_semester_id=sem AND code='TEST-A'),'curriculum_id','50000000-0000-0000-0000-000000000003','confirm_archive',true));
 RAISE EXCEPTION 'fixed subject replaced' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 PERFORM public.foundation_mutate('set_period_timings',jsonb_build_object('semester_id',sem,'timings','{"1":{"start":"09:00","end":"10:00"}}'::jsonb));
 PERFORM public.foundation_mutate('save_timetable',jsonb_build_object('semester_id',sem,'entries',jsonb_build_array(jsonb_build_object('subject_id',sub,'day',1,'start_period',2,'end_period',4))));
 BEGIN
 PERFORM public.foundation_mutate('save_timetable',jsonb_build_object('semester_id',sem,'entries',jsonb_build_array(jsonb_build_object('subject_id',sub,'day',1,'start_period',2,'end_period',4),jsonb_build_object('subject_id',custom,'day',1,'start_period',3,'end_period',3))));
 RAISE EXCEPTION 'test failure: overlap accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN exclusion_violation THEN NULL; END;
 IF (SELECT count(*) FROM public.timetable WHERE student_semester_id=sem)<>1 THEN RAISE EXCEPTION 'schedule rollback failed'; END IF;
 -- FR-09: compare-and-swap must reject stale editors, including empty saves.
 BEGIN
 PERFORM public.foundation_mutate('save_timetable',jsonb_build_object('semester_id',sem,'entries','[]'::jsonb,'expected_ids','[]'::jsonb));
 RAISE EXCEPTION 'stale schedule accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN serialization_failure THEN NULL; END;
 BEGIN
 PERFORM public.foundation_mutate('set_period_timings',jsonb_build_object('semester_id',sem,'timings',NULL,'expected_timings',NULL));
 RAISE EXCEPTION 'stale timings accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN serialization_failure THEN NULL; END;
 PERFORM public.foundation_mutate('save_timetable',jsonb_build_object('semester_id',sem,'expected_ids',(SELECT jsonb_agg(id::text ORDER BY id::text) FROM public.timetable WHERE student_semester_id=sem),'entries',jsonb_build_array(jsonb_build_object('subject_id',sub,'day',1,'start_period',2,'end_period',4),jsonb_build_object('subject_id',custom,'day',7,'start_period',2,'end_period',4))));
 IF (SELECT count(*) FROM public.timetable WHERE student_semester_id=sem)<>2 OR NOT EXISTS(SELECT 1 FROM public.timetable WHERE student_semester_id=sem AND day_of_week=7 AND start_period=2 AND end_period=4) THEN RAISE EXCEPTION 'weekend lab not saved'; END IF;
 -- Future exception cannot be orphaned by a subsequent weekly replacement.
 PERFORM public.foundation_mutate('add_exception',jsonb_build_object('semester_id',sem,'date',((statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date+ (7-extract(isodow FROM statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::int)+7),'type','cancelled','subject_id',custom,'start_period',2,'end_period',4));
 BEGIN
 PERFORM public.foundation_mutate('save_timetable',jsonb_build_object('semester_id',sem,'entries','[]'::jsonb,'expected_ids',(SELECT jsonb_agg(id::text ORDER BY id::text) FROM public.timetable WHERE student_semester_id=sem)));
 RAISE EXCEPTION 'future cancellation orphaned' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM NOT LIKE 'Remove or reconcile future%' THEN RAISE; END IF; END;
 IF (SELECT count(*) FROM public.timetable WHERE student_semester_id=sem)<>2 THEN RAISE EXCEPTION 'future conflict rollback failed'; END IF;
 PERFORM public.foundation_mutate('delete_exception',jsonb_build_object('semester_id',sem,'exception_id',(SELECT id FROM public.timetable_exceptions WHERE student_semester_id=sem AND type='cancelled')));
 PERFORM public.foundation_mutate('save_timetable',jsonb_build_object('semester_id',sem,'entries','[]'::jsonb,'expected_ids',(SELECT jsonb_agg(id::text ORDER BY id::text) FROM public.timetable WHERE student_semester_id=sem)));
 IF EXISTS(SELECT 1 FROM public.timetable WHERE student_semester_id=sem) OR EXISTS(SELECT 1 FROM public.attendance WHERE student_semester_id=sem) THEN RAISE EXCEPTION 'clearing timetable created data'; END IF;
 PERFORM public.foundation_mutate('save_timetable',jsonb_build_object('semester_id',sem,'entries',jsonb_build_array(jsonb_build_object('subject_id',sub,'day',1,'start_period',2,'end_period',4)),'expected_ids','[]'::jsonb));

 PERFORM public.foundation_mutate('add_exception',jsonb_build_object('semester_id',sem,'date','2026-01-04','type','holiday'));
 BEGIN
 PERFORM public.foundation_mutate('set_period_timings',jsonb_build_object('semester_id',sem,'timings','{"1":{"start":"09:00","end":"10:00"},"2":{"start":"09:30","end":"11:00"}}'::jsonb));
 RAISE EXCEPTION 'test failure: overlapping timings accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 BEGIN
 PERFORM public.foundation_mutate('add_exception',jsonb_build_object('semester_id',sem,'date','2026-01-05','type','extra','subject_id',custom,'start_period',3,'end_period',3));
 RAISE EXCEPTION 'test failure: extra overlaps regular class' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 PERFORM public.foundation_mutate('add_exception',jsonb_build_object('semester_id',sem,'date','2026-01-05','type','cancelled','subject_id',sub,'start_period',2,'end_period',4));
 PERFORM public.foundation_mutate('add_exception',jsonb_build_object('semester_id',sem,'date','2026-01-05','type','extra','subject_id',custom,'start_period',3,'end_period',3));
 BEGIN
 PERFORM public.foundation_mutate('delete_exception',jsonb_build_object('semester_id',sem,'exception_id',(SELECT id FROM public.timetable_exceptions WHERE student_semester_id=sem AND type='cancelled')));
 RAISE EXCEPTION 'test failure: conflicting restoration accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 PERFORM public.foundation_mutate('delete_exception',jsonb_build_object('semester_id',sem,'exception_id',(SELECT id FROM public.timetable_exceptions WHERE student_semester_id=sem AND type='extra')));
 PERFORM public.foundation_mutate('delete_exception',jsonb_build_object('semester_id',sem,'exception_id',(SELECT id FROM public.timetable_exceptions WHERE student_semester_id=sem AND type='cancelled')));

 PERFORM public.foundation_mutate('save_baseline',args||'{"cutoff_date":"2026-01-01","total":5,"attended":4}'::jsonb);
 PERFORM public.foundation_mutate('save_baseline',args||'{"cutoff_date":"2026-01-01","total":6,"attended":5,"reason":"synthetic correction"}'::jsonb);
 item:=jsonb_build_object('subject_id',sub,'start_period',2,'end_period',4,'status','present','request_key','60000000-0000-0000-0000-000000000001');
 batch:=jsonb_build_object('semester_id',sem,'date','2026-01-02','entries',jsonb_build_array(item));
 BEGIN
 PERFORM public.foundation_mutate('mark_attendance',batch||'{"date":"2026-01-01"}'::jsonb);
 RAISE EXCEPTION 'test failure: cutoff overlap accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 BEGIN
 PERFORM public.foundation_mutate('mark_attendance',batch||jsonb_build_object('entries',jsonb_build_array(item,item||'{"request_key":"60000000-0000-0000-0000-000000000002"}'::jsonb)));
 RAISE EXCEPTION 'test failure: overlapping batch accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN exclusion_violation THEN NULL; END;
 IF EXISTS(SELECT 1 FROM public.attendance) THEN RAISE EXCEPTION 'batch rollback failed'; END IF;
 response:=public.foundation_mutate('mark_attendance',batch);
 a:=(response->'attendance_ids'->>0)::uuid;
 IF (SELECT units FROM public.attendance WHERE id=a) IS DISTINCT FROM 3 THEN RAISE EXCEPTION 'period units incorrect'; END IF;
 IF public.foundation_mutate('mark_attendance',batch) IS DISTINCT FROM response OR (SELECT count(*) FROM public.attendance)<>1 THEN RAISE EXCEPTION 'retry duplicated attendance'; END IF;
 PERFORM public.foundation_mutate('set_subject_preferences',args||'{"counting_mode":"per_session"}'::jsonb);
 PERFORM public.foundation_mutate('correct_attendance',args||jsonb_build_object('attendance_id',a,'status','cancelled','reason','synthetic cancellation'));
 PERFORM public.foundation_mutate('correct_attendance',args||jsonb_build_object('attendance_id',a,'status','absent','reason','synthetic correction'));
 IF (SELECT units FROM public.attendance WHERE id=a) IS DISTINCT FROM 3 THEN RAISE EXCEPTION 'historical units changed'; END IF;
 IF (SELECT count(*) FROM public.attendance_changes)<>3 THEN RAISE EXCEPTION 'missing correction history'; END IF;
 -- FR-10: future records and baselines overlapping existing rows are rejected.
 BEGIN
 PERFORM public.foundation_mutate('mark_attendance',batch||jsonb_build_object('date',((statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date+1)));
 RAISE EXCEPTION 'future attendance accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Invalid attendance date' THEN RAISE; END IF; END;
 BEGIN
 PERFORM public.foundation_mutate('save_baseline',args||'{"cutoff_date":"2026-01-02","total":9,"attended":6,"reason":"overlap"}'::jsonb);
 RAISE EXCEPTION 'overlapping baseline accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Baseline overlaps attendance' THEN RAISE; END IF; END;
 -- A mixed-source batch: per-session custom lab and cancelled regular class.
 item:=jsonb_build_object('subject_id',custom,'start_period',5,'end_period',7,'status','present','source','manual','request_key','60000000-0000-0000-0000-000000000003');
 batch:=jsonb_build_object('semester_id',sem,'date','2026-01-05','entries',jsonb_build_array(item,jsonb_build_object('subject_id',sub,'start_period',2,'end_period',4,'status','cancelled','source','timetable','request_key','60000000-0000-0000-0000-000000000004')));
 response:=public.foundation_mutate('mark_attendance',batch);
 IF (SELECT units FROM public.attendance WHERE id=(response->'attendance_ids'->>0)::uuid) IS DISTINCT FROM 1 OR (SELECT units FROM public.attendance WHERE id=(response->'attendance_ids'->>1)::uuid) IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'session or cancelled units incorrect'; END IF;
 IF public.foundation_mutate('mark_attendance',batch) IS DISTINCT FROM response THEN RAISE EXCEPTION 'mixed batch replay not idempotent'; END IF;
 BEGIN
 PERFORM public.foundation_mutate('mark_attendance',batch||jsonb_build_object('entries',jsonb_build_array(item||'{"status":"absent"}'::jsonb)));
 RAISE EXCEPTION 'changed request replay accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Request key conflict' THEN RAISE; END IF; END;
 PERFORM public.foundation_mutate('void_attendance',jsonb_build_object('semester_id',sem,'subject_id',custom,'attendance_id',(response->'attendance_ids'->>0),'reason','synthetic void'));
 IF NOT EXISTS(SELECT 1 FROM public.attendance WHERE id=(response->'attendance_ids'->>0)::uuid AND voided_at IS NOT NULL AND units=1) OR NOT EXISTS(SELECT 1 FROM public.attendance_changes WHERE attendance_id=(response->'attendance_ids'->>0)::uuid AND change_type='invalidation') THEN RAISE EXCEPTION 'void or audit missing'; END IF;

 BEGIN
 PERFORM public.foundation_mutate('replace_choice',args||'{"curriculum_id":"50000000-0000-0000-0000-000000000003"}'::jsonb);
 RAISE EXCEPTION 'test failure: unconfirmed replacement accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 PERFORM public.foundation_mutate('replace_choice',args||'{"curriculum_id":"50000000-0000-0000-0000-000000000003","confirm_archive":true}'::jsonb);
 IF (SELECT student_subject_id FROM public.attendance WHERE id=a) IS DISTINCT FROM sub OR (SELECT status FROM public.student_subjects WHERE id=sub)<>'archived' THEN RAISE EXCEPTION 'choice history lost'; END IF;
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
 IF EXISTS(SELECT 1 FROM public.attendance) THEN RAISE EXCEPTION 'foreign attendance visible'; END IF;
 BEGIN
 PERFORM public.foundation_mutate('set_subject_preferences',jsonb_build_object('semester_id',sem,'subject_id',custom,'target',90));
 RAISE EXCEPTION 'foreign preference mutation accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 PERFORM public.foundation_mutate('save_timetable',jsonb_build_object('semester_id',sem,'entries','[]'::jsonb));
 RAISE EXCEPTION 'test failure: cross-owner mutation accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
 nextsem:=(public.foundation_mutate('start_semester',base||jsonb_build_object('semester',2,'choices',jsonb_build_array('50000000-0000-0000-0000-000000000005'),'archive_semester_id',sem))->>'semester_id')::uuid;
 IF nextsem=sem OR (SELECT status FROM public.student_semesters WHERE id=sem)<>'archived' THEN RAISE EXCEPTION 'rollover failed'; END IF;
 BEGIN
 PERFORM public.foundation_mutate('save_timetable',jsonb_build_object('semester_id',sem,'entries','[]'::jsonb));
 RAISE EXCEPTION 'test failure: archived semester mutation accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF NOT EXISTS(SELECT 1 FROM public.attendance WHERE id=a) THEN RAISE EXCEPTION 'archive lost attendance'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.attendance_baselines WHERE student_subject_id=sub AND total_classes=6) THEN RAISE EXCEPTION 'archive lost baseline'; END IF;
 BEGIN
 PERFORM public.foundation_mutate('set_subject_preferences',jsonb_build_object('semester_id',sem,'subject_id',custom,'target',90));
 RAISE EXCEPTION 'archived subject mutation accepted' USING ERRCODE='ZX001';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF has_table_privilege(current_user,'public.attendance','INSERT') OR has_table_privilege(current_user,'public.attendance_changes','UPDATE') THEN RAISE EXCEPTION 'direct writes allowed'; END IF;
END $test$;
RESET ROLE;
ROLLBACK;
