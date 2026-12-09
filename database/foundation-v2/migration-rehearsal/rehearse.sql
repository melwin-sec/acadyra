-- Disposable synthetic rehearsal only. No real exports, remote targets or commits.
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
 IF current_database()<>'foundation_test' OR current_setting('foundation.rehearsal',true) IS DISTINCT FROM 'synthetic-ci-only'
 OR to_regprocedure('public.foundation_mutate(text,jsonb)') IS NULL
 OR (SELECT count(*) FROM pg_tables WHERE schemaname='public')<>11
 OR EXISTS(SELECT 1 FROM public.profiles) OR EXISTS(SELECT 1 FROM public.attendance)
 THEN RAISE EXCEPTION 'Disposable empty foundation rehearsal required'; END IF;
 IF (SELECT count(*) FROM public.branches WHERE code='CSE' AND NOT is_active)<>1 THEN RAISE EXCEPTION 'Inactive candidate catalogue required'; END IF;
END $$;

-- Synthetic, minimal projection of legacy Prisma columns; not a dump of actual data.
CREATE TEMP TABLE legacy_users(id uuid PRIMARY KEY,auth_id uuid UNIQUE NOT NULL,name text);
CREATE TEMP TABLE legacy_profiles(id uuid PRIMARY KEY,user_id uuid UNIQUE NOT NULL,branch_code text,current_semester integer,admission_year integer,attendance_target integer);
CREATE TEMP TABLE legacy_semesters(id uuid PRIMARY KEY,student_profile_id uuid NOT NULL,semester integer,cycle_key text,created_at timestamptz);
CREATE TEMP TABLE legacy_subjects(id uuid PRIMARY KEY,student_semester_id uuid NOT NULL,student_profile_id uuid NOT NULL,subject_code text,subject_name text,status text,created_at timestamptz);
CREATE TEMP TABLE legacy_baselines(id uuid PRIMARY KEY,student_subject_id uuid UNIQUE NOT NULL,attended integer,conducted integer,cutoff_date date,updated_at timestamptz);
CREATE TEMP TABLE legacy_records(id uuid PRIMARY KEY,student_subject_id uuid NOT NULL,session_date date,start_time time,end_time time,status text,legacy_session_status text,created_at timestamptz,updated_at timestamptz);
CREATE TEMP TABLE legacy_changes(id uuid PRIMARY KEY,record_id uuid,baseline_id uuid,kind text,previous jsonb,next jsonb,actor_user_id uuid,reason text,changed_at timestamptz);
-- Explicit review decisions, not inferred from cycle order, code or times.
CREATE TEMP TABLE semester_review(id uuid PRIMARY KEY,branch_id uuid NOT NULL,status text NOT NULL,archived_at timestamptz);
CREATE TEMP TABLE subject_review(id uuid PRIMARY KEY,curriculum_id uuid,source text NOT NULL,type text NOT NULL,counting_mode text NOT NULL,target numeric NOT NULL,status text NOT NULL);
-- Unsupported families must be explicitly inventoried; nonzero is a blocker.
CREATE TEMP TABLE deferred_inventory(family text PRIMARY KEY,unresolved_count integer NOT NULL CHECK(unresolved_count>=0));
INSERT INTO deferred_inventory VALUES ('personal_timetable_entries',0),('personal_timetable_exceptions',0),('unreconciled_shared_records',0),('unmapped_audit',0);
INSERT INTO auth.users(id) VALUES ('91000000-0000-0000-0000-000000000001'),('91000000-0000-0000-0000-000000000002'),('91000000-0000-0000-0000-000000000003');
INSERT INTO legacy_users VALUES
 ('92000000-0000-0000-0000-000000000001','91000000-0000-0000-0000-000000000001','Synthetic migration A'),
 ('92000000-0000-0000-0000-000000000002','91000000-0000-0000-0000-000000000002','Synthetic migration B'),
 ('92000000-0000-0000-0000-000000000003','91000000-0000-0000-0000-000000000003',NULL);
INSERT INTO legacy_profiles VALUES
 ('93000000-0000-0000-0000-000000000001','92000000-0000-0000-0000-000000000001','CSE',2,2024,85),
 ('93000000-0000-0000-0000-000000000002','92000000-0000-0000-0000-000000000002','CSE',1,2024,75);
INSERT INTO legacy_semesters VALUES
 ('94000000-0000-0000-0000-000000000001','93000000-0000-0000-0000-000000000001',1,'old-cycle','2025-01-01T00:00:00Z'),
 ('94000000-0000-0000-0000-000000000002','93000000-0000-0000-0000-000000000001',2,'current-cycle','2025-06-01T00:00:00Z'),
 ('94000000-0000-0000-0000-000000000003','93000000-0000-0000-0000-000000000002',1,'other-cycle','2025-01-01T00:00:00Z');
INSERT INTO semester_review SELECT s.id,b.id,CASE WHEN s.id='94000000-0000-0000-0000-000000000001' THEN 'archived' ELSE 'active' END,
 CASE WHEN s.id='94000000-0000-0000-0000-000000000001' THEN '2025-06-01T00:00:00Z'::timestamptz END
 FROM legacy_semesters s CROSS JOIN public.branches b WHERE b.code='CSE';
INSERT INTO legacy_subjects VALUES
 ('95000000-0000-0000-0000-000000000001','94000000-0000-0000-0000-000000000001','93000000-0000-0000-0000-000000000001','GAPHT121','Synthetic historical physics','COMPLETED','2025-01-01T00:00:00Z'),
 ('95000000-0000-0000-0000-000000000002','94000000-0000-0000-0000-000000000002','93000000-0000-0000-0000-000000000001','PRIVATE-LAB','Synthetic personal lab','REGISTERED','2025-06-01T00:00:00Z'),
 ('95000000-0000-0000-0000-000000000003','94000000-0000-0000-0000-000000000003','93000000-0000-0000-0000-000000000002','OTHER','Synthetic other student subject','REGISTERED','2025-01-01T00:00:00Z');
INSERT INTO subject_review SELECT s.id,c.id,'official',t.type,'per_session',85,'active'
 FROM legacy_subjects s JOIN public.subjects t ON t.code=s.subject_code JOIN public.curriculum c ON c.subject_id=t.id AND c.semester=1
 JOIN public.branches b ON b.id=c.branch_id AND b.code='CSE' WHERE s.id='95000000-0000-0000-0000-000000000001';
INSERT INTO subject_review VALUES
 ('95000000-0000-0000-0000-000000000002',NULL,'custom','practical','per_period',85,'active'),
 ('95000000-0000-0000-0000-000000000003',NULL,'custom','theory','per_session',75,'active');
INSERT INTO legacy_baselines VALUES ('96000000-0000-0000-0000-000000000001','95000000-0000-0000-0000-000000000002',3,4,'2025-06-02','2025-06-02T00:00:00Z');
INSERT INTO legacy_records VALUES
 ('97000000-0000-0000-0000-000000000001','95000000-0000-0000-0000-000000000001','2025-01-03','09:00','10:00','PRESENT',NULL,'2025-01-03T00:00:00Z','2025-01-03T00:00:00Z'),
 ('97000000-0000-0000-0000-000000000002','95000000-0000-0000-0000-000000000002','2025-06-03','09:00','12:00','PRESENT',NULL,'2025-06-03T00:00:00Z','2025-06-03T00:00:00Z'),
 ('97000000-0000-0000-0000-000000000003','95000000-0000-0000-0000-000000000002','2025-06-04','09:00','10:00','ABSENT',NULL,'2025-06-04T00:00:00Z','2025-06-04T00:00:00Z'),
 ('97000000-0000-0000-0000-000000000004','95000000-0000-0000-0000-000000000002','2025-06-05','09:00','10:00','LATE',NULL,'2025-06-05T00:00:00Z','2025-06-05T00:00:00Z'),
 ('97000000-0000-0000-0000-000000000005','95000000-0000-0000-0000-000000000002','2025-06-06','09:00','10:00','EXCUSED',NULL,'2025-06-06T00:00:00Z','2025-06-06T00:00:00Z'),
 ('97000000-0000-0000-0000-000000000006','95000000-0000-0000-0000-000000000002','2025-06-07','09:00','10:00','PRESENT','CANCELLED','2025-06-07T00:00:00Z','2025-06-07T00:00:00Z'),
 ('97000000-0000-0000-0000-000000000007','95000000-0000-0000-0000-000000000003','2025-01-03','09:00','10:00','ABSENT',NULL,'2025-01-03T00:00:00Z','2025-01-03T00:00:00Z');
INSERT INTO legacy_changes VALUES
 ('98000000-0000-0000-0000-000000000001','97000000-0000-0000-0000-000000000003',NULL,'STATUS','{"status":"PRESENT","legacySessionStatus":null}','{"status":"ABSENT"}','92000000-0000-0000-0000-000000000001','Synthetic correction','2025-06-04T12:00:00Z');

CREATE FUNCTION pg_temp.effective_status(s text,session_status text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
 SELECT lower(CASE WHEN session_status='CANCELLED' THEN 'CANCELLED' ELSE s END)
$$;
CREATE FUNCTION pg_temp.validate_projection() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM deferred_inventory WHERE unresolved_count<>0) THEN RAISE EXCEPTION 'Unresolved source family' USING ERRCODE='P1301'; END IF;
 IF EXISTS(SELECT 1 FROM legacy_users u LEFT JOIN auth.users a ON a.id=u.auth_id WHERE a.id IS NULL) OR EXISTS(SELECT 1 FROM legacy_profiles p LEFT JOIN legacy_users u ON u.id=p.user_id WHERE u.id IS NULL OR nullif(trim(u.name),'') IS NULL OR p.attendance_target IS NULL OR p.attendance_target NOT BETWEEN 75 AND 100) THEN RAISE EXCEPTION 'Unresolved identity/profile' USING ERRCODE='P1302'; END IF;
 IF EXISTS(SELECT 1 FROM legacy_semesters s LEFT JOIN legacy_profiles p ON p.id=s.student_profile_id LEFT JOIN semester_review m ON m.id=s.id LEFT JOIN public.branches b ON b.id=m.branch_id WHERE p.id IS NULL OR m.id IS NULL OR b.id IS NULL OR b.code IS DISTINCT FROM p.branch_code OR s.semester IS NULL OR s.semester NOT BETWEEN 1 AND 8 OR nullif(trim(s.cycle_key),'') IS NULL OR s.created_at IS NULL OR m.status NOT IN ('active','archived') OR (m.status='archived')<>(m.archived_at IS NOT NULL) OR (m.archived_at IS NOT NULL AND m.archived_at<s.created_at) OR (m.status='active' AND s.semester IS DISTINCT FROM p.current_semester))
 OR EXISTS(SELECT 1 FROM semester_review m LEFT JOIN legacy_semesters s ON s.id=m.id WHERE s.id IS NULL)
 OR EXISTS(SELECT 1 FROM legacy_semesters s JOIN semester_review m ON m.id=s.id WHERE m.status='active' GROUP BY s.student_profile_id HAVING count(*)>1)
 OR EXISTS(SELECT 1 FROM legacy_profiles p WHERE p.current_semester IS NOT NULL AND NOT EXISTS(SELECT 1 FROM legacy_semesters s JOIN semester_review m ON m.id=s.id WHERE s.student_profile_id=p.id AND m.status='active'))
 THEN RAISE EXCEPTION 'Unresolved semester cycle' USING ERRCODE='P1303'; END IF;
 IF EXISTS(SELECT 1 FROM legacy_subjects s LEFT JOIN legacy_semesters sem ON sem.id=s.student_semester_id LEFT JOIN semester_review sr ON sr.id=sem.id LEFT JOIN subject_review m ON m.id=s.id LEFT JOIN public.curriculum c ON c.id=m.curriculum_id LEFT JOIN public.subjects t ON t.id=c.subject_id WHERE sem.id IS NULL OR s.student_profile_id<>sem.student_profile_id OR m.id IS NULL OR nullif(trim(s.subject_name),'') IS NULL OR nullif(trim(s.subject_code),'') IS NULL OR s.created_at IS NULL OR s.status IS NULL OR s.status NOT IN ('REGISTERED','COMPLETED','WITHDRAWN','AUDIT') OR m.status NOT IN ('active','archived') OR (s.status IN ('WITHDRAWN','AUDIT') AND m.status<>'archived') OR m.type NOT IN ('theory','practical','combined') OR m.source NOT IN ('official','custom') OR m.counting_mode NOT IN ('per_period','per_session') OR m.target NOT BETWEEN 75 AND 100 OR m.target<>round(m.target,2) OR (m.source='official')<>(m.curriculum_id IS NOT NULL) OR (m.source='official' AND (c.id IS NULL OR c.branch_id<>sr.branch_id OR c.semester<>sem.semester OR t.code IS DISTINCT FROM s.subject_code OR t.type IS DISTINCT FROM m.type)))
 OR EXISTS(SELECT 1 FROM subject_review m LEFT JOIN legacy_subjects s ON s.id=m.id WHERE s.id IS NULL)
 OR EXISTS(SELECT 1 FROM legacy_subjects s JOIN subject_review m ON m.id=s.id WHERE m.status='active' GROUP BY s.student_semester_id,lower(s.subject_code) HAVING count(*)>1)
 THEN RAISE EXCEPTION 'Unresolved subject mapping' USING ERRCODE='P1304'; END IF;
 IF EXISTS(SELECT 1 FROM legacy_baselines b LEFT JOIN legacy_subjects s ON s.id=b.student_subject_id WHERE s.id IS NULL OR b.attended IS NULL OR b.conducted IS NULL OR b.attended<0 OR b.conducted<b.attended OR b.cutoff_date IS NULL OR b.cutoff_date>(statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date OR b.updated_at IS NULL)
 OR EXISTS(SELECT 1 FROM legacy_records r JOIN legacy_baselines b ON b.student_subject_id=r.student_subject_id AND r.session_date<=b.cutoff_date)
 THEN RAISE EXCEPTION 'Invalid or overlapping baseline' USING ERRCODE='P1305'; END IF;
 IF EXISTS(SELECT 1 FROM legacy_records r LEFT JOIN legacy_subjects s ON s.id=r.student_subject_id WHERE s.id IS NULL OR r.session_date IS NULL OR r.session_date>(statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date OR r.start_time IS NULL OR r.end_time IS NULL OR r.end_time<=r.start_time OR r.status IS NULL OR r.status NOT IN ('PRESENT','ABSENT','LATE','EXCUSED','CANCELLED') OR (r.legacy_session_status IS NOT NULL AND r.legacy_session_status NOT IN ('PROPOSED','CONFIRMED','CANCELLED')) OR r.created_at IS NULL OR r.updated_at IS NULL)
 OR EXISTS(SELECT 1 FROM legacy_records a JOIN legacy_subjects sa ON sa.id=a.student_subject_id JOIN legacy_records b ON b.id>a.id AND b.session_date=a.session_date AND b.start_time<a.end_time AND a.start_time<b.end_time JOIN legacy_subjects sb ON sb.id=b.student_subject_id AND sb.student_semester_id=sa.student_semester_id)
 THEN RAISE EXCEPTION 'Invalid or ambiguous attendance record' USING ERRCODE='P1306'; END IF;
 IF EXISTS(SELECT 1 FROM legacy_changes c LEFT JOIN legacy_records r ON r.id=c.record_id LEFT JOIN legacy_subjects s ON s.id=r.student_subject_id LEFT JOIN legacy_profiles p ON p.id=s.student_profile_id LEFT JOIN legacy_users actor ON actor.id=c.actor_user_id WHERE c.kind IS DISTINCT FROM 'STATUS' OR c.baseline_id IS NOT NULL OR r.id IS NULL OR actor.id IS NULL OR actor.id<>p.user_id OR nullif(trim(c.reason),'') IS NULL OR c.changed_at IS NULL OR jsonb_typeof(c.previous) IS DISTINCT FROM 'object' OR jsonb_typeof(c.next) IS DISTINCT FROM 'object' OR coalesce(c.previous->>'status','') NOT IN ('PRESENT','ABSENT','CANCELLED','LATE','EXCUSED') OR coalesce(c.next->>'status','') NOT IN ('PRESENT','ABSENT','CANCELLED','LATE','EXCUSED'))
 THEN RAISE EXCEPTION 'Unresolved audit mapping' USING ERRCODE='P1307'; END IF;
END $$;
-- Negative fixtures are rolled back independently; never silently skip a row.
DO $$ BEGIN
 PERFORM pg_temp.validate_projection();
 BEGIN UPDATE legacy_users SET auth_id='ffffffff-ffff-ffff-ffff-ffffffffffff' WHERE id='92000000-0000-0000-0000-000000000001'; PERFORM pg_temp.validate_projection(); RAISE EXCEPTION 'missing identity accepted'; EXCEPTION WHEN SQLSTATE 'P1302' THEN NULL; END;
 BEGIN DELETE FROM semester_review WHERE id='94000000-0000-0000-0000-000000000001'; PERFORM pg_temp.validate_projection(); RAISE EXCEPTION 'unmapped semester accepted'; EXCEPTION WHEN SQLSTATE 'P1303' THEN NULL; END;
 BEGIN DELETE FROM subject_review WHERE id='95000000-0000-0000-0000-000000000002'; PERFORM pg_temp.validate_projection(); RAISE EXCEPTION 'unmapped subject accepted'; EXCEPTION WHEN SQLSTATE 'P1304' THEN NULL; END;
 BEGIN UPDATE legacy_baselines SET cutoff_date='2025-06-03'; PERFORM pg_temp.validate_projection(); RAISE EXCEPTION 'baseline overlap accepted'; EXCEPTION WHEN SQLSTATE 'P1305' THEN NULL; END;
 BEGIN UPDATE legacy_records SET session_date='2025-06-03' WHERE id='97000000-0000-0000-0000-000000000003'; PERFORM pg_temp.validate_projection(); RAISE EXCEPTION 'overlap accepted'; EXCEPTION WHEN SQLSTATE 'P1306' THEN NULL; END;
 BEGIN UPDATE legacy_changes SET actor_user_id='92000000-0000-0000-0000-000000000002'; PERFORM pg_temp.validate_projection(); RAISE EXCEPTION 'foreign actor accepted'; EXCEPTION WHEN SQLSTATE 'P1307' THEN NULL; END;
 BEGIN UPDATE deferred_inventory SET unresolved_count=1 WHERE family='personal_timetable_entries'; PERFORM pg_temp.validate_projection(); RAISE EXCEPTION 'unresolved timetable accepted'; EXCEPTION WHEN SQLSTATE 'P1301' THEN NULL; END;
 PERFORM pg_temp.validate_projection();
END $$;
-- The only executable transform is in this disposable fixture transaction.
INSERT INTO public.profiles(id,full_name,admission_year,default_attendance_target)
 SELECT u.auth_id,u.name,p.admission_year,p.attendance_target FROM legacy_profiles p JOIN legacy_users u ON u.id=p.user_id;
INSERT INTO public.student_semesters(id,user_id,branch_id,semester,status,created_at,archived_at)
 SELECT s.id,u.auth_id,m.branch_id,s.semester,m.status,s.created_at,m.archived_at FROM legacy_semesters s JOIN semester_review m ON m.id=s.id JOIN legacy_profiles p ON p.id=s.student_profile_id JOIN legacy_users u ON u.id=p.user_id;
INSERT INTO public.student_subjects(id,student_semester_id,user_id,branch_id,semester,curriculum_id,name,code,type,source,attendance_target,counting_mode,status,created_at)
 SELECT s.id,s.student_semester_id,sem.user_id,sem.branch_id,sem.semester,m.curriculum_id,s.subject_name,s.subject_code,m.type,m.source,m.target,m.counting_mode,m.status,s.created_at FROM legacy_subjects s JOIN subject_review m ON m.id=s.id JOIN public.student_semesters sem ON sem.id=s.student_semester_id;
INSERT INTO public.attendance_baselines(id,student_subject_id,user_id,cutoff_date,total_classes,attended_classes,updated_at)
 SELECT b.id,b.student_subject_id,s.user_id,b.cutoff_date,b.conducted,b.attended,b.updated_at FROM legacy_baselines b JOIN public.student_subjects s ON s.id=b.student_subject_id;
INSERT INTO public.attendance(id,student_subject_id,student_semester_id,user_id,attendance_date,start_time,end_time,status,units,source,request_key,created_at,updated_at)
 SELECT r.id,s.id,s.student_semester_id,s.user_id,r.session_date,r.start_time,r.end_time,pg_temp.effective_status(r.status,r.legacy_session_status),
 CASE WHEN pg_temp.effective_status(r.status,r.legacy_session_status) IN ('present','absent','late') THEN 1 ELSE 0 END,'legacy',r.id,r.created_at,r.updated_at FROM legacy_records r JOIN public.student_subjects s ON s.id=r.student_subject_id;
INSERT INTO public.attendance_changes(id,attendance_id,user_id,actor_user_id,change_type,previous_values,new_values,reason,created_at)
 SELECT c.id,a.id,a.user_id,u.auth_id,'correction',
 jsonb_build_object('status',pg_temp.effective_status(c.previous->>'status',c.previous->>'legacySessionStatus'),'units',CASE WHEN pg_temp.effective_status(c.previous->>'status',c.previous->>'legacySessionStatus') IN ('present','absent','late') THEN 1 ELSE 0 END,'legacy_snapshot',c.previous),
 jsonb_build_object('status',pg_temp.effective_status(c.next->>'status',c.next->>'legacySessionStatus'),'units',CASE WHEN pg_temp.effective_status(c.next->>'status',c.next->>'legacySessionStatus') IN ('present','absent','late') THEN 1 ELSE 0 END,'legacy_snapshot',c.next),
 c.reason,c.changed_at FROM legacy_changes c JOIN public.attendance a ON a.id=c.record_id JOIN legacy_users u ON u.id=c.actor_user_id;
-- Compare every imported subject's old aggregate to target aggregate independently.
CREATE TEMP VIEW source_totals AS SELECT s.id,
 coalesce(b.attended,0)+count(r.id) FILTER(WHERE r.legacy_session_status IS DISTINCT FROM 'CANCELLED' AND r.status IN ('PRESENT','LATE')) AS attended,
 coalesce(b.conducted,0)+count(r.id) FILTER(WHERE r.legacy_session_status IS DISTINCT FROM 'CANCELLED' AND r.status IN ('PRESENT','ABSENT','LATE')) AS total
 FROM legacy_subjects s LEFT JOIN legacy_baselines b ON b.student_subject_id=s.id LEFT JOIN legacy_records r ON r.student_subject_id=s.id GROUP BY s.id,b.attended,b.conducted;
CREATE TEMP VIEW target_totals AS SELECT s.id,
 coalesce(b.attended_classes,0)+coalesce(sum(a.units) FILTER(WHERE a.status IN ('present','late') AND a.voided_at IS NULL AND (b.cutoff_date IS NULL OR a.attendance_date>b.cutoff_date)),0) AS attended,
 coalesce(b.total_classes,0)+coalesce(sum(a.units) FILTER(WHERE a.status IN ('present','absent','late') AND a.voided_at IS NULL AND (b.cutoff_date IS NULL OR a.attendance_date>b.cutoff_date)),0) AS total
 FROM public.student_subjects s LEFT JOIN public.attendance_baselines b ON b.student_subject_id=s.id LEFT JOIN public.attendance a ON a.student_subject_id=s.id GROUP BY s.id,b.attended_classes,b.total_classes,b.cutoff_date;
DO $$ BEGIN
 IF EXISTS((SELECT * FROM source_totals EXCEPT SELECT * FROM target_totals) UNION ALL (SELECT * FROM target_totals EXCEPT SELECT * FROM source_totals)) THEN RAISE EXCEPTION 'Subject total reconciliation failed'; END IF;
 IF (SELECT count(*) FROM public.profiles)<>(SELECT count(*) FROM legacy_profiles) OR (SELECT count(*) FROM public.student_semesters)<>(SELECT count(*) FROM legacy_semesters) OR (SELECT count(*) FROM public.student_subjects)<>(SELECT count(*) FROM legacy_subjects) OR (SELECT count(*) FROM public.attendance_baselines)<>(SELECT count(*) FROM legacy_baselines) OR (SELECT count(*) FROM public.attendance)<>(SELECT count(*) FROM legacy_records) OR (SELECT count(*) FROM public.attendance_changes)<>(SELECT count(*) FROM legacy_changes) THEN RAISE EXCEPTION 'Row count reconciliation failed'; END IF;
 IF EXISTS(SELECT 1 FROM legacy_records r LEFT JOIN public.attendance a ON a.id=r.id WHERE a.id IS NULL OR a.student_subject_id<>r.student_subject_id OR a.attendance_date<>r.session_date OR a.start_time<>r.start_time OR a.end_time<>r.end_time OR a.status<>pg_temp.effective_status(r.status,r.legacy_session_status) OR a.start_period IS NOT NULL OR a.end_period IS NOT NULL OR a.request_key<>r.id) THEN RAISE EXCEPTION 'Attendance identity/time/status changed'; END IF;
 IF EXISTS(SELECT 1 FROM legacy_profiles p JOIN legacy_users u ON u.id=p.user_id LEFT JOIN public.profiles t ON t.id=u.auth_id WHERE t.id IS NULL OR t.full_name<>u.name) THEN RAISE EXCEPTION 'Auth UUID mapping failed'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id='91000000-0000-0000-0000-000000000003') OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id='91000000-0000-0000-0000-000000000003') THEN RAISE EXCEPTION 'Unprofiled account fabricated or lost'; END IF;
 IF NOT EXISTS(SELECT 1 FROM target_totals WHERE id='95000000-0000-0000-0000-000000000002' AND attended=5 AND total=7) THEN RAISE EXCEPTION 'Unexpected baseline plus legacy totals'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.profiles)<>1 OR (SELECT count(*) FROM public.student_semesters)<>2 OR (SELECT count(*) FROM public.attendance)<>6 OR (SELECT count(*) FROM public.attendance_changes)<>1 THEN RAISE EXCEPTION 'Migrated owner visibility failed'; END IF;
 BEGIN PERFORM public.foundation_mutate('mark_attendance','{"semester_id":"94000000-0000-0000-0000-000000000002","date":"2025-06-03","entries":[{"subject_id":"95000000-0000-0000-0000-000000000002","start_period":1,"end_period":1,"status":"present","request_key":"99000000-0000-0000-0000-000000000001"}]}'::jsonb); RAISE EXCEPTION 'Unknown historical period accepted'; EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM <> 'Reconcile unknown historical period first' THEN RAISE; END IF; END;
END $$;
SELECT set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000002',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.student_semesters)<>1 OR (SELECT count(*) FROM public.attendance)<>1 OR EXISTS(SELECT 1 FROM public.attendance_changes) OR EXISTS(SELECT 1 FROM public.attendance_baselines) THEN RAISE EXCEPTION 'Migrated cross-owner isolation failed'; END IF;
END $$;
RESET ROLE;
SELECT 'FR-13A synthetic rehearsal: 3 auth IDs, 2 profiles, 3 semesters, 3 subjects, 1 baseline, 7 attendance records, 1 audit row; exact subject totals and RLS reconciled' AS result;
ROLLBACK;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.profiles) OR EXISTS(SELECT 1 FROM public.attendance) OR EXISTS(SELECT 1 FROM auth.users WHERE id='91000000-0000-0000-0000-000000000001') THEN RAISE EXCEPTION 'Rehearsal persisted data'; END IF;
END $$;
SELECT 'FR-13A rollback verified' AS result;
