-- FR-05B isolated candidate; only after bootstrap.sql on disposable DB.
BEGIN;
CREATE ROLE foundation_writer NOLOGIN NOINHERIT NOBYPASSRLS;
CREATE SCHEMA foundation_private;
REVOKE ALL ON SCHEMA foundation_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA foundation_private TO authenticated, foundation_writer;
GRANT CREATE ON SCHEMA foundation_private TO foundation_writer;
GRANT USAGE ON SCHEMA public, auth TO foundation_writer;
GRANT EXECUTE ON FUNCTION auth.uid() TO foundation_writer;
GRANT SELECT ON public.profiles, public.branches, public.subjects, public.curriculum TO foundation_writer;
CREATE POLICY writer_profile_read ON public.profiles FOR SELECT TO foundation_writer USING(id=(select auth.uid()));
CREATE POLICY writer_catalogue_read ON public.branches FOR SELECT TO foundation_writer USING(is_active);
CREATE POLICY writer_catalogue_read ON public.subjects FOR SELECT TO foundation_writer USING(is_active);
CREATE POLICY writer_catalogue_read ON public.curriculum FOR SELECT TO foundation_writer USING(is_active);
GRANT SELECT, INSERT, UPDATE ON public.student_semesters TO foundation_writer;
CREATE POLICY writer_owned ON public.student_semesters FOR ALL TO foundation_writer USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
GRANT SELECT, INSERT, UPDATE ON public.student_subjects TO foundation_writer;
CREATE POLICY writer_owned ON public.student_subjects FOR ALL TO foundation_writer USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.timetable TO foundation_writer;
CREATE POLICY writer_owned ON public.timetable FOR ALL TO foundation_writer USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.timetable_exceptions TO foundation_writer;
CREATE POLICY writer_owned ON public.timetable_exceptions FOR ALL TO foundation_writer USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
GRANT SELECT, INSERT, UPDATE ON public.attendance TO foundation_writer;
CREATE POLICY writer_owned ON public.attendance FOR ALL TO foundation_writer USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
GRANT SELECT, INSERT, UPDATE ON public.attendance_baselines TO foundation_writer;
CREATE POLICY writer_owned ON public.attendance_baselines FOR ALL TO foundation_writer USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
GRANT SELECT, INSERT ON public.attendance_changes TO foundation_writer;
CREATE POLICY writer_audit_read ON public.attendance_changes FOR SELECT TO foundation_writer USING(user_id=(select auth.uid()));
CREATE POLICY writer_audit_insert ON public.attendance_changes FOR INSERT TO foundation_writer WITH CHECK(user_id=(select auth.uid()) AND actor_user_id=(select auth.uid()));
ALTER TABLE public.attendance ADD COLUMN session_units integer CHECK(session_units>0);
ALTER TABLE public.attendance ADD CONSTRAINT attendance_units_snapshot CHECK(source='legacy' OR (session_units IS NOT NULL AND (units=session_units OR (status='cancelled' AND units=0))));
-- Store original request payload for stable retries even after corrections.
ALTER TABLE public.attendance ADD COLUMN original_request jsonb;
ALTER TABLE public.attendance ADD CONSTRAINT attendance_request_snapshot CHECK(source='legacy' OR original_request IS NOT NULL);
-- Legacy rows with exact recorded times must not be duplicated.
CREATE UNIQUE INDEX attendance_legacy_time_unique ON public.attendance(student_subject_id,attendance_date,start_time,end_time)
WHERE voided_at IS NULL AND start_time IS NOT NULL;
CREATE FUNCTION foundation_private.mutate(p_action text,p_args jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 u uuid := auth.uid();
 s public.student_semesters%ROWTYPE;
 sub public.student_subjects%ROWTYPE;
 a public.attendance%ROWTYPE; olda public.attendance%ROWTYPE;
 bl public.attendance_baselines%ROWTYPE; oldbl public.attendance_baselines%ROWTYPE;
 v_id uuid; v_subject uuid; v_date date; v_start smallint; v_end smallint; v_units integer;
 v_status text; v_type text; v_reason text; v_request uuid; v_item jsonb; v_result jsonb := '[]'::jsonb;
 v_branch uuid; v_sem smallint; v_choices uuid[]; v_target numeric; v_expected integer; v_existing boolean;
 v_today date := (statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=u) THEN
  RAISE EXCEPTION 'Authenticated profile required' USING ERRCODE='42501';
 END IF;
 IF jsonb_typeof(p_args) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid arguments'; END IF;
 -- Serialize every mutation for a student, including baseline/attendance and rollover.
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text, 52705));
 IF p_action='start_semester' THEN
  v_branch := (p_args->>'branch_id')::uuid; v_sem := (p_args->>'semester')::smallint;
  IF v_sem IS NULL OR v_sem NOT BETWEEN 1 AND 8 OR NOT EXISTS(SELECT 1 FROM public.branches WHERE id=v_branch AND is_active) THEN RAISE EXCEPTION 'Invalid branch or semester'; END IF;
  IF jsonb_typeof(p_args->'choices') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Explicit choices array required'; END IF;
  SELECT coalesce(array_agg(x::uuid),ARRAY[]::uuid[]) INTO v_choices FROM jsonb_array_elements_text(p_args->'choices') AS x;
  IF cardinality(v_choices)<>(SELECT count(DISTINCT x) FROM unnest(v_choices) x) THEN RAISE EXCEPTION 'Duplicate choices'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND t.is_active) THEN RAISE EXCEPTION 'Catalogue unavailable'; END IF;
  IF EXISTS(SELECT 1 FROM unnest(v_choices) x WHERE NOT EXISTS(SELECT 1 FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id WHERE c.id=x AND c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND t.is_active AND c.allocation_type<>'fixed')) THEN RAISE EXCEPTION 'Ineligible choice'; END IF;
  IF EXISTS(SELECT 1 FROM public.curriculum c WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND c.selection_slot IS NOT NULL GROUP BY c.selection_slot HAVING min(c.minimum_selections)<>max(c.minimum_selections) OR min(c.maximum_selections)<>max(c.maximum_selections) OR count(*) FILTER(WHERE c.id=ANY(v_choices)) NOT BETWEEN max(c.minimum_selections) AND min(c.maximum_selections)) THEN RAISE EXCEPTION 'Invalid selection cardinality'; END IF;
  IF EXISTS(SELECT 1 FROM public.curriculum c WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND (c.allocation_type='fixed' OR c.id=ANY(v_choices)) GROUP BY c.subject_id HAVING count(*)>1) THEN RAISE EXCEPTION 'Duplicate subject allocation'; END IF;
  IF EXISTS(SELECT 1 FROM public.curriculum c WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND c.allocation_type='fixed' AND NOT EXISTS(SELECT 1 FROM public.subjects t WHERE t.id=c.subject_id AND t.is_active)) THEN RAISE EXCEPTION 'Incomplete catalogue'; END IF;
  SELECT * INTO s FROM public.student_semesters WHERE user_id=u AND status='active';
  IF FOUND THEN
   IF (p_args->>'archive_semester_id')::uuid IS DISTINCT FROM s.id THEN RAISE EXCEPTION 'Explicit current semester archive confirmation required'; END IF;
   UPDATE public.student_semesters SET status='archived',archived_at=now() WHERE id=s.id AND user_id=u;
  ELSIF p_args->>'archive_semester_id' IS NOT NULL THEN RAISE EXCEPTION 'No current semester to archive'; END IF;
  SELECT default_attendance_target INTO v_target FROM public.profiles WHERE id=u;
  INSERT INTO public.student_semesters(user_id,branch_id,semester,start_date) VALUES(u,v_branch,v_sem,(p_args->>'start_date')::date) RETURNING * INTO s;
  INSERT INTO public.student_subjects(student_semester_id,user_id,branch_id,semester,curriculum_id,name,code,short_name,type,source,attendance_target)
   SELECT s.id,u,v_branch,v_sem,c.id,t.name,t.code,t.short_name,t.type,'official',v_target FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id
   WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND t.is_active AND (c.allocation_type='fixed' OR c.id=ANY(v_choices));
  RETURN jsonb_build_object('semester_id',s.id);
 END IF;
 SELECT * INTO s FROM public.student_semesters WHERE id=(p_args->>'semester_id')::uuid AND user_id=u AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Active semester not found' USING ERRCODE='42501'; END IF;
 IF p_action='add_custom_subject' THEN
  IF length(trim(coalesce(p_args->>'name','')))=0 THEN RAISE EXCEPTION 'Subject name required'; END IF;
  SELECT default_attendance_target INTO v_target FROM public.profiles WHERE id=u;
  INSERT INTO public.student_subjects(student_semester_id,user_id,branch_id,semester,name,code,type,source,attendance_target)
   VALUES(s.id,u,s.branch_id,s.semester,trim(p_args->>'name'),nullif(trim(p_args->>'code'),''),p_args->>'type','custom',v_target) RETURNING id INTO v_id;
  RETURN jsonb_build_object('subject_id',v_id);
 ELSIF p_action='replace_choice' THEN
  -- Replace one approved choice by another in the same slot; never move attendance.
  SELECT * INTO sub FROM public.student_subjects WHERE id=(p_args->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active' AND source='official';
  IF NOT FOUND THEN RAISE EXCEPTION 'Active official subject not found'; END IF;
  v_id:=(p_args->>'curriculum_id')::uuid;
  IF NOT EXISTS(SELECT 1 FROM public.curriculum oldc JOIN public.curriculum newc ON newc.branch_id=oldc.branch_id AND newc.semester=oldc.semester AND newc.selection_slot=oldc.selection_slot JOIN public.subjects t ON t.id=newc.subject_id WHERE oldc.id=sub.curriculum_id AND newc.id=v_id AND newc.id<>oldc.id AND newc.is_active AND t.is_active AND oldc.allocation_type<>'fixed' AND newc.allocation_type=oldc.allocation_type) THEN RAISE EXCEPTION 'Replacement must belong to same choice slot'; END IF;
  IF EXISTS(SELECT 1 FROM public.student_subjects ss JOIN public.curriculum c ON c.id=v_id JOIN public.subjects t ON t.id=c.subject_id WHERE ss.student_semester_id=s.id AND ss.status='active' AND ss.code=t.code) THEN RAISE EXCEPTION 'Replacement already allocated'; END IF;
  IF (EXISTS(SELECT 1 FROM public.attendance WHERE student_subject_id=sub.id) OR EXISTS(SELECT 1 FROM public.attendance_baselines WHERE student_subject_id=sub.id) OR EXISTS(SELECT 1 FROM public.timetable WHERE student_subject_id=sub.id) OR EXISTS(SELECT 1 FROM public.timetable_exceptions WHERE student_subject_id=sub.id)) AND (p_args->'confirm_archive') IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'Explicit history and schedule confirmation required'; END IF;
  UPDATE public.student_subjects SET status='archived' WHERE id=sub.id AND user_id=u;
  DELETE FROM public.timetable WHERE student_subject_id=sub.id AND user_id=u;
  DELETE FROM public.timetable_exceptions WHERE student_subject_id=sub.id AND user_id=u;
  SELECT default_attendance_target INTO v_target FROM public.profiles WHERE id=u;
  INSERT INTO public.student_subjects(student_semester_id,user_id,branch_id,semester,curriculum_id,name,code,short_name,type,source,attendance_target)
  SELECT s.id,u,s.branch_id,s.semester,c.id,t.name,t.code,t.short_name,t.type,'official',v_target FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id WHERE c.id=v_id RETURNING id INTO v_id;
  RETURN jsonb_build_object('subject_id',v_id,'archived_subject_id',sub.id);
 ELSIF p_action='set_period_timings' THEN
  IF p_args->'timings' IS NULL THEN RAISE EXCEPTION 'Timings field required'; END IF;
  IF p_args->'timings'='null'::jsonb THEN
   UPDATE public.student_semesters SET period_timings=NULL WHERE id=s.id AND user_id=u;
  ELSE
   IF jsonb_typeof(p_args->'timings')<>'object' THEN RAISE EXCEPTION 'Invalid timings'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_each(p_args->'timings') AS e(k,v) WHERE k !~ '^[1-7]
  IF jsonb_typeof(p_args->'entries') IS DISTINCT FROM 'array' OR jsonb_array_length(p_args->'entries')>49 THEN RAISE EXCEPTION 'Invalid timetable'; END IF;
  -- Entire weekly schedule replaced atomically; no attendance changes.
  DELETE FROM public.timetable WHERE student_semester_id=s.id AND user_id=u;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_args->'entries') LOOP
   SELECT * INTO sub FROM public.student_subjects WHERE id=(v_item->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
   IF NOT FOUND THEN RAISE EXCEPTION 'Invalid timetable subject'; END IF;
   INSERT INTO public.timetable(student_semester_id,student_subject_id,user_id,day_of_week,start_period,end_period)
    VALUES(s.id,sub.id,u,(v_item->>'day')::smallint,(v_item->>'start_period')::smallint,(v_item->>'end_period')::smallint);
  END LOOP;
  RETURN jsonb_build_object('saved',jsonb_array_length(p_args->'entries'));
 ELSIF p_action='delete_exception' THEN
  DELETE FROM public.timetable_exceptions WHERE id=(p_args->>'exception_id')::uuid AND student_semester_id=s.id AND user_id=u;
  IF NOT FOUND THEN RAISE EXCEPTION 'Exception not found'; END IF;
  RETURN jsonb_build_object('deleted',true);
 ELSIF p_action='add_exception' THEN
  v_type:=p_args->>'type'; v_subject:=(p_args->>'subject_id')::uuid; v_date:=(p_args->>'date')::date;
  v_start:=(p_args->>'start_period')::smallint; v_end:=(p_args->>'end_period')::smallint;
  IF v_date IS NULL OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid exception date'; END IF;
  IF v_type<>'holiday' AND NOT EXISTS(SELECT 1 FROM public.student_subjects WHERE id=v_subject AND student_semester_id=s.id AND user_id=u AND status='active') THEN RAISE EXCEPTION 'Invalid exception subject'; END IF;
  IF EXISTS(SELECT 1 FROM public.timetable_exceptions e WHERE e.student_semester_id=s.id AND e.exception_date=v_date AND (e.type='holiday' OR v_type='holiday' OR (e.type=v_type AND e.start_period<=v_end AND e.end_period>=v_start))) THEN RAISE EXCEPTION 'Conflicting exception'; END IF;
  INSERT INTO public.timetable_exceptions(student_semester_id,student_subject_id,user_id,exception_date,type,start_period,end_period,reason)
   VALUES(s.id,v_subject,u,v_date,v_type,v_start,v_end,p_args->>'reason') RETURNING id INTO v_id;
  RETURN jsonb_build_object('exception_id',v_id);
 ELSIF p_action='mark_attendance' THEN
  v_date:=(p_args->>'date')::date;
  IF v_date IS NULL OR v_date>v_today OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid attendance date'; END IF;
  IF jsonb_typeof(p_args->'entries') IS DISTINCT FROM 'array' OR jsonb_array_length(p_args->'entries') NOT BETWEEN 1 AND 49 THEN RAISE EXCEPTION 'Invalid attendance batch'; END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_args->'entries') LOOP
   v_request:=(v_item->>'request_key')::uuid;
   IF v_request IS NULL THEN RAISE EXCEPTION 'Request key required'; END IF;
   SELECT * INTO a FROM public.attendance WHERE user_id=u AND request_key=v_request;
   IF FOUND THEN
    IF a.student_semester_id<>s.id OR a.attendance_date<>v_date OR a.original_request IS DISTINCT FROM v_item THEN RAISE EXCEPTION 'Request key conflict'; END IF;
    v_result:=v_result||jsonb_build_array(a.id); CONTINUE;
   END IF;
   SELECT * INTO sub FROM public.student_subjects WHERE id=(v_item->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
   IF NOT FOUND THEN RAISE EXCEPTION 'Invalid attendance subject'; END IF;
   v_start:=(v_item->>'start_period')::smallint; v_end:=(v_item->>'end_period')::smallint; v_status:=v_item->>'status';
   IF v_start IS NULL OR v_end IS NULL OR v_start NOT BETWEEN 1 AND 7 OR v_end NOT BETWEEN v_start AND 7 OR v_status IS NULL OR v_status NOT IN ('present','absent','cancelled') THEN RAISE EXCEPTION 'Invalid attendance entry'; END IF;
   IF coalesce(v_item->>'source','manual') NOT IN ('manual','timetable') THEN RAISE EXCEPTION 'Invalid attendance source'; END IF;
   IF EXISTS(SELECT 1 FROM public.attendance_baselines WHERE student_subject_id=sub.id AND cutoff_date>=v_date) THEN RAISE EXCEPTION 'Attendance overlaps baseline'; END IF;
   -- Unknown historical period cannot be reconciled automatically with a new period.
   IF EXISTS(SELECT 1 FROM public.attendance WHERE student_semester_id=s.id AND attendance_date=v_date AND voided_at IS NULL AND start_period IS NULL) THEN RAISE EXCEPTION 'Reconcile unknown historical period first'; END IF;
   v_units:=CASE WHEN sub.counting_mode='per_session' THEN 1 ELSE v_end-v_start+1 END;
   INSERT INTO public.attendance(student_subject_id,student_semester_id,user_id,attendance_date,start_period,end_period,status,units,session_units,source,request_key,original_request,notes)
    VALUES(sub.id,s.id,u,v_date,v_start,v_end,v_status,CASE WHEN v_status='cancelled' THEN 0 ELSE v_units END,v_units,coalesce(v_item->>'source','manual'),v_request,v_item,v_item->>'notes') RETURNING id INTO v_id;
   v_result:=v_result||jsonb_build_array(v_id);
  END LOOP;
  RETURN jsonb_build_object('attendance_ids',v_result);
 END IF;
 -- All remaining operations are scoped to an active owned subject.
 SELECT * INTO sub FROM public.student_subjects WHERE id=(p_args->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Active subject not found' USING ERRCODE='42501'; END IF;
 IF p_action='set_subject_preferences' THEN
  UPDATE public.student_subjects SET counting_mode=coalesce(p_args->>'counting_mode',counting_mode),attendance_target=coalesce((p_args->>'target')::numeric,attendance_target) WHERE id=sub.id AND user_id=u;
  RETURN jsonb_build_object('subject_id',sub.id);
 ELSIF p_action='save_baseline' THEN
  v_date:=(p_args->>'cutoff_date')::date; v_reason:=trim(coalesce(p_args->>'reason',''));
  IF v_date IS NULL OR v_date>v_today OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid baseline date'; END IF;
  IF EXISTS(SELECT 1 FROM public.attendance WHERE student_subject_id=sub.id AND attendance_date<=v_date AND voided_at IS NULL) THEN RAISE EXCEPTION 'Baseline overlaps attendance'; END IF;
  SELECT * INTO oldbl FROM public.attendance_baselines WHERE student_subject_id=sub.id;
  v_existing:=FOUND;
  IF v_existing AND v_reason='' THEN RAISE EXCEPTION 'Revision reason required'; END IF;
  INSERT INTO public.attendance_baselines(student_subject_id,user_id,cutoff_date,total_classes,attended_classes)
   VALUES(sub.id,u,v_date,(p_args->>'total')::integer,(p_args->>'attended')::integer)
   ON CONFLICT(student_subject_id) DO UPDATE SET cutoff_date=excluded.cutoff_date,total_classes=excluded.total_classes,attended_classes=excluded.attended_classes,updated_at=now()
   RETURNING * INTO bl;
  IF v_existing THEN
   INSERT INTO public.attendance_changes(baseline_id,user_id,actor_user_id,change_type,previous_values,new_values,reason)
    VALUES(bl.id,u,u,'baseline_revision',to_jsonb(oldbl),to_jsonb(bl),v_reason);
  END IF;
  RETURN jsonb_build_object('baseline_id',bl.id);
 ELSIF p_action IN ('correct_attendance','void_attendance') THEN
  v_reason:=trim(coalesce(p_args->>'reason',''));
  IF v_reason='' THEN RAISE EXCEPTION 'Correction reason required'; END IF;
  SELECT * INTO olda FROM public.attendance WHERE id=(p_args->>'attendance_id')::uuid AND student_subject_id=sub.id AND user_id=u AND voided_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Attendance not found'; END IF;
  IF p_action='void_attendance' THEN
   UPDATE public.attendance SET voided_at=now(),void_reason=v_reason,updated_at=now() WHERE id=olda.id AND user_id=u RETURNING * INTO a;
  ELSE
   v_status:=p_args->>'status';
   IF olda.source='legacy' OR v_status IS NULL OR v_status NOT IN ('present','absent','cancelled') THEN RAISE EXCEPTION 'Unsupported status correction'; END IF;
   UPDATE public.attendance SET status=v_status,units=CASE WHEN v_status='cancelled' THEN 0 ELSE session_units END,updated_at=now() WHERE id=olda.id AND user_id=u RETURNING * INTO a;
  END IF;
  INSERT INTO public.attendance_changes(attendance_id,user_id,actor_user_id,change_type,previous_values,new_values,reason)
   VALUES(a.id,u,u,CASE WHEN p_action='void_attendance' THEN 'invalidation' ELSE 'correction' END,to_jsonb(olda),to_jsonb(a),v_reason);
  RETURN jsonb_build_object('attendance_id',a.id);
 END IF;
 RAISE EXCEPTION 'Unsupported operation';
END $$;
ALTER FUNCTION foundation_private.mutate(text,jsonb) OWNER TO foundation_writer;
REVOKE CREATE ON SCHEMA foundation_private FROM foundation_writer;
REVOKE ALL ON FUNCTION foundation_private.mutate(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION foundation_private.mutate(text,jsonb) TO authenticated;
-- Public entry is invoker, while the private worker is a restricted non-owner RLS role.
CREATE FUNCTION public.foundation_mutate(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT foundation_private.mutate(p_action,p_args)
$$;
REVOKE ALL ON FUNCTION public.foundation_mutate(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.foundation_mutate(text,jsonb) TO authenticated;
COMMIT;
 OR jsonb_typeof(v)<>'object' OR coalesce(v->>'start','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]
  IF jsonb_typeof(p_args->'entries') IS DISTINCT FROM 'array' OR jsonb_array_length(p_args->'entries')>49 THEN RAISE EXCEPTION 'Invalid timetable'; END IF;
  -- Entire weekly schedule replaced atomically; no attendance changes.
  DELETE FROM public.timetable WHERE student_semester_id=s.id AND user_id=u;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_args->'entries') LOOP
   SELECT * INTO sub FROM public.student_subjects WHERE id=(v_item->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
   IF NOT FOUND THEN RAISE EXCEPTION 'Invalid timetable subject'; END IF;
   INSERT INTO public.timetable(student_semester_id,student_subject_id,user_id,day_of_week,start_period,end_period)
    VALUES(s.id,sub.id,u,(v_item->>'day')::smallint,(v_item->>'start_period')::smallint,(v_item->>'end_period')::smallint);
  END LOOP;
  RETURN jsonb_build_object('saved',jsonb_array_length(p_args->'entries'));
 ELSIF p_action='delete_exception' THEN
  DELETE FROM public.timetable_exceptions WHERE id=(p_args->>'exception_id')::uuid AND student_semester_id=s.id AND user_id=u;
  IF NOT FOUND THEN RAISE EXCEPTION 'Exception not found'; END IF;
  RETURN jsonb_build_object('deleted',true);
 ELSIF p_action='add_exception' THEN
  v_type:=p_args->>'type'; v_subject:=(p_args->>'subject_id')::uuid; v_date:=(p_args->>'date')::date;
  v_start:=(p_args->>'start_period')::smallint; v_end:=(p_args->>'end_period')::smallint;
  IF v_date IS NULL OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid exception date'; END IF;
  IF v_type<>'holiday' AND NOT EXISTS(SELECT 1 FROM public.student_subjects WHERE id=v_subject AND student_semester_id=s.id AND user_id=u AND status='active') THEN RAISE EXCEPTION 'Invalid exception subject'; END IF;
  IF EXISTS(SELECT 1 FROM public.timetable_exceptions e WHERE e.student_semester_id=s.id AND e.exception_date=v_date AND (e.type='holiday' OR v_type='holiday' OR (e.type=v_type AND e.start_period<=v_end AND e.end_period>=v_start))) THEN RAISE EXCEPTION 'Conflicting exception'; END IF;
  INSERT INTO public.timetable_exceptions(student_semester_id,student_subject_id,user_id,exception_date,type,start_period,end_period,reason)
   VALUES(s.id,v_subject,u,v_date,v_type,v_start,v_end,p_args->>'reason') RETURNING id INTO v_id;
  RETURN jsonb_build_object('exception_id',v_id);
 ELSIF p_action='mark_attendance' THEN
  v_date:=(p_args->>'date')::date;
  IF v_date IS NULL OR v_date>v_today OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid attendance date'; END IF;
  IF jsonb_typeof(p_args->'entries') IS DISTINCT FROM 'array' OR jsonb_array_length(p_args->'entries') NOT BETWEEN 1 AND 49 THEN RAISE EXCEPTION 'Invalid attendance batch'; END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_args->'entries') LOOP
   v_request:=(v_item->>'request_key')::uuid;
   IF v_request IS NULL THEN RAISE EXCEPTION 'Request key required'; END IF;
   SELECT * INTO a FROM public.attendance WHERE user_id=u AND request_key=v_request;
   IF FOUND THEN
    IF a.student_semester_id<>s.id OR a.attendance_date<>v_date OR a.original_request IS DISTINCT FROM v_item THEN RAISE EXCEPTION 'Request key conflict'; END IF;
    v_result:=v_result||jsonb_build_array(a.id); CONTINUE;
   END IF;
   SELECT * INTO sub FROM public.student_subjects WHERE id=(v_item->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
   IF NOT FOUND THEN RAISE EXCEPTION 'Invalid attendance subject'; END IF;
   v_start:=(v_item->>'start_period')::smallint; v_end:=(v_item->>'end_period')::smallint; v_status:=v_item->>'status';
   IF v_start IS NULL OR v_end IS NULL OR v_start NOT BETWEEN 1 AND 7 OR v_end NOT BETWEEN v_start AND 7 OR v_status IS NULL OR v_status NOT IN ('present','absent','cancelled') THEN RAISE EXCEPTION 'Invalid attendance entry'; END IF;
   IF coalesce(v_item->>'source','manual') NOT IN ('manual','timetable') THEN RAISE EXCEPTION 'Invalid attendance source'; END IF;
   IF EXISTS(SELECT 1 FROM public.attendance_baselines WHERE student_subject_id=sub.id AND cutoff_date>=v_date) THEN RAISE EXCEPTION 'Attendance overlaps baseline'; END IF;
   -- Unknown historical period cannot be reconciled automatically with a new period.
   IF EXISTS(SELECT 1 FROM public.attendance WHERE student_semester_id=s.id AND attendance_date=v_date AND voided_at IS NULL AND start_period IS NULL) THEN RAISE EXCEPTION 'Reconcile unknown historical period first'; END IF;
   v_units:=CASE WHEN sub.counting_mode='per_session' THEN 1 ELSE v_end-v_start+1 END;
   INSERT INTO public.attendance(student_subject_id,student_semester_id,user_id,attendance_date,start_period,end_period,status,units,session_units,source,request_key,original_request,notes)
    VALUES(sub.id,s.id,u,v_date,v_start,v_end,v_status,CASE WHEN v_status='cancelled' THEN 0 ELSE v_units END,v_units,coalesce(v_item->>'source','manual'),v_request,v_item,v_item->>'notes') RETURNING id INTO v_id;
   v_result:=v_result||jsonb_build_array(v_id);
  END LOOP;
  RETURN jsonb_build_object('attendance_ids',v_result);
 END IF;
 -- All remaining operations are scoped to an active owned subject.
 SELECT * INTO sub FROM public.student_subjects WHERE id=(p_args->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Active subject not found' USING ERRCODE='42501'; END IF;
 IF p_action='set_subject_preferences' THEN
  UPDATE public.student_subjects SET counting_mode=coalesce(p_args->>'counting_mode',counting_mode),attendance_target=coalesce((p_args->>'target')::numeric,attendance_target) WHERE id=sub.id AND user_id=u;
  RETURN jsonb_build_object('subject_id',sub.id);
 ELSIF p_action='save_baseline' THEN
  v_date:=(p_args->>'cutoff_date')::date; v_reason:=trim(coalesce(p_args->>'reason',''));
  IF v_date IS NULL OR v_date>v_today OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid baseline date'; END IF;
  IF EXISTS(SELECT 1 FROM public.attendance WHERE student_subject_id=sub.id AND attendance_date<=v_date AND voided_at IS NULL) THEN RAISE EXCEPTION 'Baseline overlaps attendance'; END IF;
  SELECT * INTO oldbl FROM public.attendance_baselines WHERE student_subject_id=sub.id;
  v_existing:=FOUND;
  IF v_existing AND v_reason='' THEN RAISE EXCEPTION 'Revision reason required'; END IF;
  INSERT INTO public.attendance_baselines(student_subject_id,user_id,cutoff_date,total_classes,attended_classes)
   VALUES(sub.id,u,v_date,(p_args->>'total')::integer,(p_args->>'attended')::integer)
   ON CONFLICT(student_subject_id) DO UPDATE SET cutoff_date=excluded.cutoff_date,total_classes=excluded.total_classes,attended_classes=excluded.attended_classes,updated_at=now()
   RETURNING * INTO bl;
  IF v_existing THEN
   INSERT INTO public.attendance_changes(baseline_id,user_id,actor_user_id,change_type,previous_values,new_values,reason)
    VALUES(bl.id,u,u,'baseline_revision',to_jsonb(oldbl),to_jsonb(bl),v_reason);
  END IF;
  RETURN jsonb_build_object('baseline_id',bl.id);
 ELSIF p_action IN ('correct_attendance','void_attendance') THEN
  v_reason:=trim(coalesce(p_args->>'reason',''));
  IF v_reason='' THEN RAISE EXCEPTION 'Correction reason required'; END IF;
  SELECT * INTO olda FROM public.attendance WHERE id=(p_args->>'attendance_id')::uuid AND student_subject_id=sub.id AND user_id=u AND voided_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Attendance not found'; END IF;
  IF p_action='void_attendance' THEN
   UPDATE public.attendance SET voided_at=now(),void_reason=v_reason,updated_at=now() WHERE id=olda.id AND user_id=u RETURNING * INTO a;
  ELSE
   v_status:=p_args->>'status';
   IF olda.source='legacy' OR v_status IS NULL OR v_status NOT IN ('present','absent','cancelled') THEN RAISE EXCEPTION 'Unsupported status correction'; END IF;
   UPDATE public.attendance SET status=v_status,units=CASE WHEN v_status='cancelled' THEN 0 ELSE session_units END,updated_at=now() WHERE id=olda.id AND user_id=u RETURNING * INTO a;
  END IF;
  INSERT INTO public.attendance_changes(attendance_id,user_id,actor_user_id,change_type,previous_values,new_values,reason)
   VALUES(a.id,u,u,CASE WHEN p_action='void_attendance' THEN 'invalidation' ELSE 'correction' END,to_jsonb(olda),to_jsonb(a),v_reason);
  RETURN jsonb_build_object('attendance_id',a.id);
 END IF;
 RAISE EXCEPTION 'Unsupported operation';
END $$;
ALTER FUNCTION foundation_private.mutate(text,jsonb) OWNER TO foundation_writer;
REVOKE CREATE ON SCHEMA foundation_private FROM foundation_writer;
REVOKE ALL ON FUNCTION foundation_private.mutate(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION foundation_private.mutate(text,jsonb) TO authenticated;
-- Public entry is invoker, while the private worker is a restricted non-owner RLS role.
CREATE FUNCTION public.foundation_mutate(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT foundation_private.mutate(p_action,p_args)
$$;
REVOKE ALL ON FUNCTION public.foundation_mutate(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.foundation_mutate(text,jsonb) TO authenticated;
COMMIT;
 OR coalesce(v->>'end','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]
  IF jsonb_typeof(p_args->'entries') IS DISTINCT FROM 'array' OR jsonb_array_length(p_args->'entries')>49 THEN RAISE EXCEPTION 'Invalid timetable'; END IF;
  -- Entire weekly schedule replaced atomically; no attendance changes.
  DELETE FROM public.timetable WHERE student_semester_id=s.id AND user_id=u;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_args->'entries') LOOP
   SELECT * INTO sub FROM public.student_subjects WHERE id=(v_item->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
   IF NOT FOUND THEN RAISE EXCEPTION 'Invalid timetable subject'; END IF;
   INSERT INTO public.timetable(student_semester_id,student_subject_id,user_id,day_of_week,start_period,end_period)
    VALUES(s.id,sub.id,u,(v_item->>'day')::smallint,(v_item->>'start_period')::smallint,(v_item->>'end_period')::smallint);
  END LOOP;
  RETURN jsonb_build_object('saved',jsonb_array_length(p_args->'entries'));
 ELSIF p_action='delete_exception' THEN
  DELETE FROM public.timetable_exceptions WHERE id=(p_args->>'exception_id')::uuid AND student_semester_id=s.id AND user_id=u;
  IF NOT FOUND THEN RAISE EXCEPTION 'Exception not found'; END IF;
  RETURN jsonb_build_object('deleted',true);
 ELSIF p_action='add_exception' THEN
  v_type:=p_args->>'type'; v_subject:=(p_args->>'subject_id')::uuid; v_date:=(p_args->>'date')::date;
  v_start:=(p_args->>'start_period')::smallint; v_end:=(p_args->>'end_period')::smallint;
  IF v_date IS NULL OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid exception date'; END IF;
  IF v_type<>'holiday' AND NOT EXISTS(SELECT 1 FROM public.student_subjects WHERE id=v_subject AND student_semester_id=s.id AND user_id=u AND status='active') THEN RAISE EXCEPTION 'Invalid exception subject'; END IF;
  IF EXISTS(SELECT 1 FROM public.timetable_exceptions e WHERE e.student_semester_id=s.id AND e.exception_date=v_date AND (e.type='holiday' OR v_type='holiday' OR (e.type=v_type AND e.start_period<=v_end AND e.end_period>=v_start))) THEN RAISE EXCEPTION 'Conflicting exception'; END IF;
  INSERT INTO public.timetable_exceptions(student_semester_id,student_subject_id,user_id,exception_date,type,start_period,end_period,reason)
   VALUES(s.id,v_subject,u,v_date,v_type,v_start,v_end,p_args->>'reason') RETURNING id INTO v_id;
  RETURN jsonb_build_object('exception_id',v_id);
 ELSIF p_action='mark_attendance' THEN
  v_date:=(p_args->>'date')::date;
  IF v_date IS NULL OR v_date>v_today OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid attendance date'; END IF;
  IF jsonb_typeof(p_args->'entries') IS DISTINCT FROM 'array' OR jsonb_array_length(p_args->'entries') NOT BETWEEN 1 AND 49 THEN RAISE EXCEPTION 'Invalid attendance batch'; END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_args->'entries') LOOP
   v_request:=(v_item->>'request_key')::uuid;
   IF v_request IS NULL THEN RAISE EXCEPTION 'Request key required'; END IF;
   SELECT * INTO a FROM public.attendance WHERE user_id=u AND request_key=v_request;
   IF FOUND THEN
    IF a.student_semester_id<>s.id OR a.attendance_date<>v_date OR a.original_request IS DISTINCT FROM v_item THEN RAISE EXCEPTION 'Request key conflict'; END IF;
    v_result:=v_result||jsonb_build_array(a.id); CONTINUE;
   END IF;
   SELECT * INTO sub FROM public.student_subjects WHERE id=(v_item->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
   IF NOT FOUND THEN RAISE EXCEPTION 'Invalid attendance subject'; END IF;
   v_start:=(v_item->>'start_period')::smallint; v_end:=(v_item->>'end_period')::smallint; v_status:=v_item->>'status';
   IF v_start IS NULL OR v_end IS NULL OR v_start NOT BETWEEN 1 AND 7 OR v_end NOT BETWEEN v_start AND 7 OR v_status IS NULL OR v_status NOT IN ('present','absent','cancelled') THEN RAISE EXCEPTION 'Invalid attendance entry'; END IF;
   IF coalesce(v_item->>'source','manual') NOT IN ('manual','timetable') THEN RAISE EXCEPTION 'Invalid attendance source'; END IF;
   IF EXISTS(SELECT 1 FROM public.attendance_baselines WHERE student_subject_id=sub.id AND cutoff_date>=v_date) THEN RAISE EXCEPTION 'Attendance overlaps baseline'; END IF;
   -- Unknown historical period cannot be reconciled automatically with a new period.
   IF EXISTS(SELECT 1 FROM public.attendance WHERE student_semester_id=s.id AND attendance_date=v_date AND voided_at IS NULL AND start_period IS NULL) THEN RAISE EXCEPTION 'Reconcile unknown historical period first'; END IF;
   v_units:=CASE WHEN sub.counting_mode='per_session' THEN 1 ELSE v_end-v_start+1 END;
   INSERT INTO public.attendance(student_subject_id,student_semester_id,user_id,attendance_date,start_period,end_period,status,units,session_units,source,request_key,original_request,notes)
    VALUES(sub.id,s.id,u,v_date,v_start,v_end,v_status,CASE WHEN v_status='cancelled' THEN 0 ELSE v_units END,v_units,coalesce(v_item->>'source','manual'),v_request,v_item,v_item->>'notes') RETURNING id INTO v_id;
   v_result:=v_result||jsonb_build_array(v_id);
  END LOOP;
  RETURN jsonb_build_object('attendance_ids',v_result);
 END IF;
 -- All remaining operations are scoped to an active owned subject.
 SELECT * INTO sub FROM public.student_subjects WHERE id=(p_args->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Active subject not found' USING ERRCODE='42501'; END IF;
 IF p_action='set_subject_preferences' THEN
  UPDATE public.student_subjects SET counting_mode=coalesce(p_args->>'counting_mode',counting_mode),attendance_target=coalesce((p_args->>'target')::numeric,attendance_target) WHERE id=sub.id AND user_id=u;
  RETURN jsonb_build_object('subject_id',sub.id);
 ELSIF p_action='save_baseline' THEN
  v_date:=(p_args->>'cutoff_date')::date; v_reason:=trim(coalesce(p_args->>'reason',''));
  IF v_date IS NULL OR v_date>v_today OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid baseline date'; END IF;
  IF EXISTS(SELECT 1 FROM public.attendance WHERE student_subject_id=sub.id AND attendance_date<=v_date AND voided_at IS NULL) THEN RAISE EXCEPTION 'Baseline overlaps attendance'; END IF;
  SELECT * INTO oldbl FROM public.attendance_baselines WHERE student_subject_id=sub.id;
  v_existing:=FOUND;
  IF v_existing AND v_reason='' THEN RAISE EXCEPTION 'Revision reason required'; END IF;
  INSERT INTO public.attendance_baselines(student_subject_id,user_id,cutoff_date,total_classes,attended_classes)
   VALUES(sub.id,u,v_date,(p_args->>'total')::integer,(p_args->>'attended')::integer)
   ON CONFLICT(student_subject_id) DO UPDATE SET cutoff_date=excluded.cutoff_date,total_classes=excluded.total_classes,attended_classes=excluded.attended_classes,updated_at=now()
   RETURNING * INTO bl;
  IF v_existing THEN
   INSERT INTO public.attendance_changes(baseline_id,user_id,actor_user_id,change_type,previous_values,new_values,reason)
    VALUES(bl.id,u,u,'baseline_revision',to_jsonb(oldbl),to_jsonb(bl),v_reason);
  END IF;
  RETURN jsonb_build_object('baseline_id',bl.id);
 ELSIF p_action IN ('correct_attendance','void_attendance') THEN
  v_reason:=trim(coalesce(p_args->>'reason',''));
  IF v_reason='' THEN RAISE EXCEPTION 'Correction reason required'; END IF;
  SELECT * INTO olda FROM public.attendance WHERE id=(p_args->>'attendance_id')::uuid AND student_subject_id=sub.id AND user_id=u AND voided_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Attendance not found'; END IF;
  IF p_action='void_attendance' THEN
   UPDATE public.attendance SET voided_at=now(),void_reason=v_reason,updated_at=now() WHERE id=olda.id AND user_id=u RETURNING * INTO a;
  ELSE
   v_status:=p_args->>'status';
   IF olda.source='legacy' OR v_status IS NULL OR v_status NOT IN ('present','absent','cancelled') THEN RAISE EXCEPTION 'Unsupported status correction'; END IF;
   UPDATE public.attendance SET status=v_status,units=CASE WHEN v_status='cancelled' THEN 0 ELSE session_units END,updated_at=now() WHERE id=olda.id AND user_id=u RETURNING * INTO a;
  END IF;
  INSERT INTO public.attendance_changes(attendance_id,user_id,actor_user_id,change_type,previous_values,new_values,reason)
   VALUES(a.id,u,u,CASE WHEN p_action='void_attendance' THEN 'invalidation' ELSE 'correction' END,to_jsonb(olda),to_jsonb(a),v_reason);
  RETURN jsonb_build_object('attendance_id',a.id);
 END IF;
 RAISE EXCEPTION 'Unsupported operation';
END $$;
ALTER FUNCTION foundation_private.mutate(text,jsonb) OWNER TO foundation_writer;
REVOKE CREATE ON SCHEMA foundation_private FROM foundation_writer;
REVOKE ALL ON FUNCTION foundation_private.mutate(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION foundation_private.mutate(text,jsonb) TO authenticated;
-- Public entry is invoker, while the private worker is a restricted non-owner RLS role.
CREATE FUNCTION public.foundation_mutate(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT foundation_private.mutate(p_action,p_args)
$$;
REVOKE ALL ON FUNCTION public.foundation_mutate(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.foundation_mutate(text,jsonb) TO authenticated;
COMMIT;
 OR v->>'start'>=v->>'end') THEN RAISE EXCEPTION 'Invalid period timing'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_each(p_args->'timings') AS e(k,v) CROSS JOIN jsonb_each(p_args->'timings') AS f(k,v) WHERE e.k<f.k AND e.v->>'end'>f.v->>'start') THEN RAISE EXCEPTION 'Period timings overlap or out of order'; END IF;
   UPDATE public.student_semesters SET period_timings=p_args->'timings' WHERE id=s.id AND user_id=u;
  END IF;
  RETURN jsonb_build_object('semester_id',s.id);
 ELSIF p_action='save_timetable' THEN
  IF jsonb_typeof(p_args->'entries') IS DISTINCT FROM 'array' OR jsonb_array_length(p_args->'entries')>49 THEN RAISE EXCEPTION 'Invalid timetable'; END IF;
  -- Entire weekly schedule replaced atomically; no attendance changes.
  DELETE FROM public.timetable WHERE student_semester_id=s.id AND user_id=u;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_args->'entries') LOOP
   SELECT * INTO sub FROM public.student_subjects WHERE id=(v_item->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
   IF NOT FOUND THEN RAISE EXCEPTION 'Invalid timetable subject'; END IF;
   INSERT INTO public.timetable(student_semester_id,student_subject_id,user_id,day_of_week,start_period,end_period)
    VALUES(s.id,sub.id,u,(v_item->>'day')::smallint,(v_item->>'start_period')::smallint,(v_item->>'end_period')::smallint);
  END LOOP;
  RETURN jsonb_build_object('saved',jsonb_array_length(p_args->'entries'));
 ELSIF p_action='delete_exception' THEN
  DELETE FROM public.timetable_exceptions WHERE id=(p_args->>'exception_id')::uuid AND student_semester_id=s.id AND user_id=u;
  IF NOT FOUND THEN RAISE EXCEPTION 'Exception not found'; END IF;
  RETURN jsonb_build_object('deleted',true);
 ELSIF p_action='add_exception' THEN
  v_type:=p_args->>'type'; v_subject:=(p_args->>'subject_id')::uuid; v_date:=(p_args->>'date')::date;
  v_start:=(p_args->>'start_period')::smallint; v_end:=(p_args->>'end_period')::smallint;
  IF v_date IS NULL OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid exception date'; END IF;
  IF v_type<>'holiday' AND NOT EXISTS(SELECT 1 FROM public.student_subjects WHERE id=v_subject AND student_semester_id=s.id AND user_id=u AND status='active') THEN RAISE EXCEPTION 'Invalid exception subject'; END IF;
  IF EXISTS(SELECT 1 FROM public.timetable_exceptions e WHERE e.student_semester_id=s.id AND e.exception_date=v_date AND (e.type='holiday' OR v_type='holiday' OR (e.type=v_type AND e.start_period<=v_end AND e.end_period>=v_start))) THEN RAISE EXCEPTION 'Conflicting exception'; END IF;
  INSERT INTO public.timetable_exceptions(student_semester_id,student_subject_id,user_id,exception_date,type,start_period,end_period,reason)
   VALUES(s.id,v_subject,u,v_date,v_type,v_start,v_end,p_args->>'reason') RETURNING id INTO v_id;
  RETURN jsonb_build_object('exception_id',v_id);
 ELSIF p_action='mark_attendance' THEN
  v_date:=(p_args->>'date')::date;
  IF v_date IS NULL OR v_date>v_today OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid attendance date'; END IF;
  IF jsonb_typeof(p_args->'entries') IS DISTINCT FROM 'array' OR jsonb_array_length(p_args->'entries') NOT BETWEEN 1 AND 49 THEN RAISE EXCEPTION 'Invalid attendance batch'; END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_args->'entries') LOOP
   v_request:=(v_item->>'request_key')::uuid;
   IF v_request IS NULL THEN RAISE EXCEPTION 'Request key required'; END IF;
   SELECT * INTO a FROM public.attendance WHERE user_id=u AND request_key=v_request;
   IF FOUND THEN
    IF a.student_semester_id<>s.id OR a.attendance_date<>v_date OR a.original_request IS DISTINCT FROM v_item THEN RAISE EXCEPTION 'Request key conflict'; END IF;
    v_result:=v_result||jsonb_build_array(a.id); CONTINUE;
   END IF;
   SELECT * INTO sub FROM public.student_subjects WHERE id=(v_item->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
   IF NOT FOUND THEN RAISE EXCEPTION 'Invalid attendance subject'; END IF;
   v_start:=(v_item->>'start_period')::smallint; v_end:=(v_item->>'end_period')::smallint; v_status:=v_item->>'status';
   IF v_start IS NULL OR v_end IS NULL OR v_start NOT BETWEEN 1 AND 7 OR v_end NOT BETWEEN v_start AND 7 OR v_status IS NULL OR v_status NOT IN ('present','absent','cancelled') THEN RAISE EXCEPTION 'Invalid attendance entry'; END IF;
   IF coalesce(v_item->>'source','manual') NOT IN ('manual','timetable') THEN RAISE EXCEPTION 'Invalid attendance source'; END IF;
   IF EXISTS(SELECT 1 FROM public.attendance_baselines WHERE student_subject_id=sub.id AND cutoff_date>=v_date) THEN RAISE EXCEPTION 'Attendance overlaps baseline'; END IF;
   -- Unknown historical period cannot be reconciled automatically with a new period.
   IF EXISTS(SELECT 1 FROM public.attendance WHERE student_semester_id=s.id AND attendance_date=v_date AND voided_at IS NULL AND start_period IS NULL) THEN RAISE EXCEPTION 'Reconcile unknown historical period first'; END IF;
   v_units:=CASE WHEN sub.counting_mode='per_session' THEN 1 ELSE v_end-v_start+1 END;
   INSERT INTO public.attendance(student_subject_id,student_semester_id,user_id,attendance_date,start_period,end_period,status,units,session_units,source,request_key,original_request,notes)
    VALUES(sub.id,s.id,u,v_date,v_start,v_end,v_status,CASE WHEN v_status='cancelled' THEN 0 ELSE v_units END,v_units,coalesce(v_item->>'source','manual'),v_request,v_item,v_item->>'notes') RETURNING id INTO v_id;
   v_result:=v_result||jsonb_build_array(v_id);
  END LOOP;
  RETURN jsonb_build_object('attendance_ids',v_result);
 END IF;
 -- All remaining operations are scoped to an active owned subject.
 SELECT * INTO sub FROM public.student_subjects WHERE id=(p_args->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Active subject not found' USING ERRCODE='42501'; END IF;
 IF p_action='set_subject_preferences' THEN
  UPDATE public.student_subjects SET counting_mode=coalesce(p_args->>'counting_mode',counting_mode),attendance_target=coalesce((p_args->>'target')::numeric,attendance_target) WHERE id=sub.id AND user_id=u;
  RETURN jsonb_build_object('subject_id',sub.id);
 ELSIF p_action='save_baseline' THEN
  v_date:=(p_args->>'cutoff_date')::date; v_reason:=trim(coalesce(p_args->>'reason',''));
  IF v_date IS NULL OR v_date>v_today OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid baseline date'; END IF;
  IF EXISTS(SELECT 1 FROM public.attendance WHERE student_subject_id=sub.id AND attendance_date<=v_date AND voided_at IS NULL) THEN RAISE EXCEPTION 'Baseline overlaps attendance'; END IF;
  SELECT * INTO oldbl FROM public.attendance_baselines WHERE student_subject_id=sub.id;
  v_existing:=FOUND;
  IF v_existing AND v_reason='' THEN RAISE EXCEPTION 'Revision reason required'; END IF;
  INSERT INTO public.attendance_baselines(student_subject_id,user_id,cutoff_date,total_classes,attended_classes)
   VALUES(sub.id,u,v_date,(p_args->>'total')::integer,(p_args->>'attended')::integer)
   ON CONFLICT(student_subject_id) DO UPDATE SET cutoff_date=excluded.cutoff_date,total_classes=excluded.total_classes,attended_classes=excluded.attended_classes,updated_at=now()
   RETURNING * INTO bl;
  IF v_existing THEN
   INSERT INTO public.attendance_changes(baseline_id,user_id,actor_user_id,change_type,previous_values,new_values,reason)
    VALUES(bl.id,u,u,'baseline_revision',to_jsonb(oldbl),to_jsonb(bl),v_reason);
  END IF;
  RETURN jsonb_build_object('baseline_id',bl.id);
 ELSIF p_action IN ('correct_attendance','void_attendance') THEN
  v_reason:=trim(coalesce(p_args->>'reason',''));
  IF v_reason='' THEN RAISE EXCEPTION 'Correction reason required'; END IF;
  SELECT * INTO olda FROM public.attendance WHERE id=(p_args->>'attendance_id')::uuid AND student_subject_id=sub.id AND user_id=u AND voided_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Attendance not found'; END IF;
  IF p_action='void_attendance' THEN
   UPDATE public.attendance SET voided_at=now(),void_reason=v_reason,updated_at=now() WHERE id=olda.id AND user_id=u RETURNING * INTO a;
  ELSE
   v_status:=p_args->>'status';
   IF olda.source='legacy' OR v_status IS NULL OR v_status NOT IN ('present','absent','cancelled') THEN RAISE EXCEPTION 'Unsupported status correction'; END IF;
   UPDATE public.attendance SET status=v_status,units=CASE WHEN v_status='cancelled' THEN 0 ELSE session_units END,updated_at=now() WHERE id=olda.id AND user_id=u RETURNING * INTO a;
  END IF;
  INSERT INTO public.attendance_changes(attendance_id,user_id,actor_user_id,change_type,previous_values,new_values,reason)
   VALUES(a.id,u,u,CASE WHEN p_action='void_attendance' THEN 'invalidation' ELSE 'correction' END,to_jsonb(olda),to_jsonb(a),v_reason);
  RETURN jsonb_build_object('attendance_id',a.id);
 END IF;
 RAISE EXCEPTION 'Unsupported operation';
END $$;
ALTER FUNCTION foundation_private.mutate(text,jsonb) OWNER TO foundation_writer;
REVOKE CREATE ON SCHEMA foundation_private FROM foundation_writer;
REVOKE ALL ON FUNCTION foundation_private.mutate(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION foundation_private.mutate(text,jsonb) TO authenticated;
-- Public entry is invoker, while the private worker is a restricted non-owner RLS role.
CREATE FUNCTION public.foundation_mutate(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT foundation_private.mutate(p_action,p_args)
$$;
REVOKE ALL ON FUNCTION public.foundation_mutate(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.foundation_mutate(text,jsonb) TO authenticated;
COMMIT;
