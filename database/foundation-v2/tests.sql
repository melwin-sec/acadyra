\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
 IF (SELECT count(*) FROM pg_tables WHERE schemaname='public')<>11 THEN RAISE EXCEPTION 'wrong table count'; END IF;
 IF EXISTS(SELECT 1 FROM pg_tables WHERE schemaname='public' AND NOT rowsecurity) THEN RAISE EXCEPTION 'RLS missing'; END IF;
 IF EXISTS(SELECT 1 FROM pg_tables WHERE schemaname='public' AND (has_table_privilege('anon',format('%I.%I',schemaname,tablename),'SELECT') OR has_table_privilege('anon',format('%I.%I',schemaname,tablename),'INSERT'))) THEN RAISE EXCEPTION 'anonymous grant'; END IF;
END $$;
INSERT INTO auth.users(id) VALUES ('10000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000002');
INSERT INTO public.profiles(id,full_name) VALUES ('10000000-0000-0000-0000-000000000001','Synthetic A'),('10000000-0000-0000-0000-000000000002','Synthetic B');
INSERT INTO public.branches(id,code,name,is_active,catalogue_status,source_file,source_sha256,source_verification) VALUES ('20000000-0000-0000-0000-000000000001','TEST','Synthetic branch',true,'verified','synthetic-fixture',repeat('0',64),'hash_matched');
INSERT INTO public.branches(id,code,name) VALUES ('20000000-0000-0000-0000-000000000002','DRAFT','Unverified branch');
DO $$ BEGIN
 BEGIN
  UPDATE public.branches SET is_active=true WHERE code='DRAFT';
  RAISE EXCEPTION 'test failure: unverified branch activated' USING ERRCODE='ZX001';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
INSERT INTO public.student_semesters(id,user_id,branch_id,semester) VALUES ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',1),('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001',1);
INSERT INTO public.student_subjects(id,student_semester_id,user_id,branch_id,semester,name,type,source) VALUES ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',1,'Synthetic lab','practical','custom');
INSERT INTO public.timetable(student_semester_id,student_subject_id,user_id,day_of_week,start_period,end_period) VALUES ('30000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',7,5,7);
DO $$ BEGIN
 BEGIN
 INSERT INTO public.timetable(student_semester_id,student_subject_id,user_id,day_of_week,start_period,end_period) VALUES ('30000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',7,6,7);
 RAISE EXCEPTION 'overlap accepted';
 EXCEPTION WHEN exclusion_violation THEN NULL; END;
 BEGIN
 INSERT INTO public.student_semesters(user_id,branch_id,semester) VALUES ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',2);
 RAISE EXCEPTION 'second active semester accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
 INSERT INTO public.attendance_baselines(student_subject_id,user_id,cutoff_date,total_classes,attended_classes) VALUES ('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','2026-01-01',3,4);
 RAISE EXCEPTION 'invalid baseline accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
 INSERT INTO public.attendance_baselines(student_subject_id,user_id,cutoff_date,total_classes,attended_classes) VALUES ('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','2026-01-01',3,2);
 RAISE EXCEPTION 'cross-owner FK accepted';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
UPDATE public.profiles SET full_name='Synthetic A updated' WHERE id='10000000-0000-0000-0000-000000000001';
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id='10000000-0000-0000-0000-000000000001' AND updated_at>created_at) THEN
  RAISE EXCEPTION 'updated_at trigger did not advance profile timestamp';
 END IF;
END $$;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.profiles)<>1 THEN RAISE EXCEPTION 'profile RLS failure'; END IF;
 IF (SELECT count(*) FROM public.student_semesters)<>1 THEN RAISE EXCEPTION 'semester RLS failure'; END IF;
 IF (SELECT count(*) FROM public.timetable)<>1 THEN RAISE EXCEPTION 'own timetable hidden'; END IF;
 IF has_table_privilege(current_user,'public.attendance','INSERT') THEN RAISE EXCEPTION 'premature attendance write grant'; END IF;
 IF has_table_privilege(current_user,'public.attendance_changes','UPDATE') THEN RAISE EXCEPTION 'audit editable'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.timetable)<>0 OR (SELECT count(*) FROM public.student_subjects)<>0 THEN RAISE EXCEPTION 'cross-student data visible'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
