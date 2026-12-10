-- FR-05B isolated candidate; only after bootstrap.sql on disposable DB.
BEGIN;
-- writer-role.sql and writer-auth-grants.sql must run before this file.
DO $$ BEGIN
 IF NOT has_schema_privilege('foundation_writer','auth','USAGE')
 OR NOT has_function_privilege('foundation_writer','auth.uid()','EXECUTE') THEN
  RAISE EXCEPTION 'Auth owner must grant writer access to auth.uid() before installation';
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='foundation_writer' AND (rolsuper OR rolbypassrls OR rolcanlogin OR rolcreaterole OR rolcreatedb OR rolreplication OR rolinherit)) THEN RAISE EXCEPTION 'Unsafe foundation writer role'; END IF;
END $$;
CREATE SCHEMA foundation_private;
REVOKE ALL ON SCHEMA foundation_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA foundation_private TO authenticated, foundation_writer;
GRANT CREATE ON SCHEMA foundation_private TO foundation_writer;
GRANT USAGE ON SCHEMA public TO foundation_writer;
CREATE FUNCTION foundation_private.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 NEW.updated_at := pg_catalog.clock_timestamp();
 RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION foundation_private.set_updated_at() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION foundation_private.set_updated_at();
CREATE TRIGGER timetable_set_updated_at BEFORE UPDATE ON public.timetable FOR EACH ROW EXECUTE FUNCTION foundation_private.set_updated_at();
CREATE TRIGGER timetable_exceptions_set_updated_at BEFORE UPDATE ON public.timetable_exceptions FOR EACH ROW EXECUTE FUNCTION foundation_private.set_updated_at();
CREATE TRIGGER attendance_set_updated_at BEFORE UPDATE ON public.attendance FOR EACH ROW EXECUTE FUNCTION foundation_private.set_updated_at();
CREATE TRIGGER attendance_baselines_set_updated_at BEFORE UPDATE ON public.attendance_baselines FOR EACH ROW EXECUTE FUNCTION foundation_private.set_updated_at();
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
-- Catalogue maintainers may declare source-backed AND dependencies; never infer them.
ALTER TABLE public.curriculum ADD COLUMN required_companion_ids uuid[] NOT NULL DEFAULT ARRAY[]::uuid[];
ALTER TABLE public.curriculum ADD CONSTRAINT companion_ids_valid CHECK(array_position(required_companion_ids,NULL) IS NULL AND NOT(id=ANY(required_companion_ids)));
ALTER TABLE public.attendance ADD COLUMN session_units integer CHECK(session_units>0);
ALTER TABLE public.attendance ADD CONSTRAINT attendance_units_snapshot CHECK(source='legacy' OR (session_units IS NOT NULL AND (units=session_units OR (status='cancelled' AND units=0))));
-- Store original request payload for stable retries even after corrections.
ALTER TABLE public.attendance ADD COLUMN original_request jsonb;
ALTER TABLE public.attendance ADD CONSTRAINT attendance_request_snapshot CHECK(source='legacy' OR original_request IS NOT NULL);
-- Legacy rows with exact recorded times must not be duplicated.
CREATE UNIQUE INDEX attendance_legacy_time_unique ON public.attendance(student_subject_id,attendance_date,start_time,end_time)
WHERE voided_at IS NULL AND start_time IS NOT NULL;
-- CAT-02: explicit administrator-maintained snapshot, never inferred from active rows.
-- RLS hides inactive catalogue rows from the worker. No new table or public RPC.
CREATE FUNCTION foundation_private.assert_semester_manifest(p_branch uuid,p_semester smallint)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $manifest$
DECLARE
 expected jsonb;
 actual jsonb;
 visible_count integer;
 distinct_count integer;
BEGIN
 IF p_semester IS NULL OR p_semester NOT BETWEEN 1 AND 5 THEN
  RAISE EXCEPTION 'Semester not supported';
 END IF;
 SELECT catalogue_metadata->'approved_semesters'->p_semester::text INTO expected
 FROM public.branches WHERE id=p_branch AND is_active AND catalogue_status='verified' AND source_verification='hash_matched';
 IF jsonb_typeof(expected) IS DISTINCT FROM 'object' OR expected='{}'::jsonb THEN
  RAISE EXCEPTION 'Semester not approved';
 END IF;
 SELECT jsonb_object_agg(t.code,jsonb_build_array(t.name,t.type,c.allocation_type,c.selection_slot,c.rotation_key,c.minimum_selections,c.maximum_selections,to_jsonb(c.required_companion_ids))),
        count(*)::integer,count(DISTINCT t.code)::integer
 INTO actual,visible_count,distinct_count
 FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id
 WHERE c.branch_id=p_branch AND c.semester=p_semester AND c.is_active AND t.is_active;
 IF actual IS DISTINCT FROM expected OR visible_count<>distinct_count
 OR visible_count<>(SELECT count(*) FROM public.curriculum c WHERE c.branch_id=p_branch AND c.semester=p_semester AND c.is_active)
 THEN RAISE EXCEPTION 'Incomplete or changed semester catalogue'; END IF;
 IF EXISTS(SELECT 1 FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id
  WHERE c.branch_id=p_branch AND c.semester=p_semester AND c.is_active
  AND (c.source_status<>'source_verified' OR t.type='unverified' OR c.minimum_selections<>1 OR c.maximum_selections<>1))
 OR EXISTS(SELECT 1 FROM public.curriculum c WHERE c.branch_id=p_branch AND c.semester=p_semester AND c.is_active AND c.selection_slot IS NOT NULL
  GROUP BY c.selection_slot HAVING count(DISTINCT c.allocation_type)<>1 OR count(DISTINCT coalesce(c.rotation_key,''))<>1)
 THEN RAISE EXCEPTION 'Invalid approved semester rules'; END IF;
END
$manifest$;
REVOKE ALL ON FUNCTION foundation_private.assert_semester_manifest(uuid,smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION foundation_private.assert_semester_manifest(uuid,smallint) TO foundation_writer;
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
 v_branch uuid; v_sem smallint; v_choices uuid[]; v_target numeric; v_expected integer; v_existing boolean; v_expected_ids uuid[];
 v_today date := (statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=u) THEN
  RAISE EXCEPTION 'Authenticated profile required' USING ERRCODE='42501';
 END IF;
 IF jsonb_typeof(p_args) IS DISTINCT FROM 'object' OR octet_length(p_args::text)>65536 THEN RAISE EXCEPTION 'Invalid arguments'; END IF;
 IF current_setting('transaction_isolation') <> 'read committed' THEN RAISE EXCEPTION 'Read committed transaction required'; END IF;
 -- Serialize every mutation for a student, including baseline/attendance and rollover.
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text, 52705));
 IF p_action='start_semester' THEN
  v_branch := (p_args->>'branch_id')::uuid; v_sem := (p_args->>'semester')::smallint;
  IF v_sem IS NULL OR v_sem NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'Semester not supported'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.branches WHERE id=v_branch AND is_active AND catalogue_status='verified' AND source_verification='hash_matched') THEN RAISE EXCEPTION 'Invalid branch or semester'; END IF;
  IF EXISTS(
   SELECT 1 FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id
   WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND t.is_active AND t.type='unverified'
  ) THEN RAISE EXCEPTION 'Catalogue subject type is unverified'; END IF;
  IF EXISTS(
   SELECT 1 FROM public.curriculum c
   WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND c.source_status<>'source_verified'
  ) THEN RAISE EXCEPTION 'Catalogue source row is not verified'; END IF;
  PERFORM foundation_private.assert_semester_manifest(v_branch,v_sem);
  IF jsonb_typeof(p_args->'choices') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Explicit choices array required'; END IF;
  IF jsonb_array_length(p_args->'choices')>32 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_args->'choices') x WHERE jsonb_typeof(x)<>'string') THEN RAISE EXCEPTION 'Invalid choices array'; END IF;
  SELECT coalesce(array_agg(x::uuid),ARRAY[]::uuid[]) INTO v_choices FROM jsonb_array_elements_text(p_args->'choices') AS x;
  IF cardinality(v_choices)<>(SELECT count(DISTINCT x) FROM unnest(v_choices) x) THEN RAISE EXCEPTION 'Duplicate choices'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND t.is_active) THEN RAISE EXCEPTION 'Catalogue unavailable'; END IF;
  IF EXISTS(SELECT 1 FROM unnest(v_choices) x WHERE NOT EXISTS(SELECT 1 FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id WHERE c.id=x AND c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND t.is_active AND c.allocation_type<>'fixed')) THEN RAISE EXCEPTION 'Ineligible choice'; END IF;
  IF EXISTS(SELECT 1 FROM public.curriculum c WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND c.selection_slot IS NOT NULL GROUP BY c.selection_slot HAVING min(c.minimum_selections)<>max(c.minimum_selections) OR min(c.maximum_selections)<>max(c.maximum_selections) OR count(*) FILTER(WHERE c.id=ANY(v_choices)) NOT BETWEEN max(c.minimum_selections) AND min(c.maximum_selections)) THEN RAISE EXCEPTION 'Invalid selection cardinality'; END IF;
  IF EXISTS(SELECT 1 FROM public.curriculum c WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND (c.allocation_type='fixed' OR c.id=ANY(v_choices)) GROUP BY c.subject_id HAVING count(*)>1) THEN RAISE EXCEPTION 'Duplicate subject allocation'; END IF;
  IF EXISTS(SELECT 1 FROM public.curriculum c WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND c.allocation_type='fixed' AND NOT EXISTS(SELECT 1 FROM public.subjects t WHERE t.id=c.subject_id AND t.is_active)) THEN RAISE EXCEPTION 'Incomplete catalogue'; END IF;
  SELECT array_agg(c.id ORDER BY c.id) INTO v_expected_ids FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id WHERE c.branch_id=v_branch AND c.semester=v_sem AND c.is_active AND t.is_active AND (c.allocation_type='fixed' OR c.id=ANY(v_choices));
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
  IF EXISTS(SELECT 1 FROM public.student_subjects ss JOIN public.curriculum c ON c.id=ss.curriculum_id CROSS JOIN LATERAL unnest(c.required_companion_ids) AS req(required_id) WHERE ss.student_semester_id=s.id AND ss.status='active' AND NOT EXISTS(SELECT 1 FROM public.student_subjects companion WHERE companion.student_semester_id=s.id AND companion.status='active' AND companion.curriculum_id=req.required_id)) THEN RAISE EXCEPTION 'Required companion subject missing'; END IF;
  PERFORM foundation_private.assert_semester_manifest(v_branch,v_sem);
  IF (SELECT array_agg(curriculum_id ORDER BY curriculum_id) FROM public.student_subjects WHERE student_semester_id=s.id AND source='official' AND status='active') IS DISTINCT FROM v_expected_ids THEN RAISE EXCEPTION 'Semester allocation changed'; END IF;
  RETURN jsonb_build_object('semester_id',s.id);
 END IF;
 SELECT * INTO s FROM public.student_semesters WHERE id=(p_args->>'semester_id')::uuid AND user_id=u AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Active semester not found' USING ERRCODE='42501'; END IF;
 IF p_action='add_custom_subject' THEN
  IF length(trim(coalesce(p_args->>'name',''))) NOT BETWEEN 1 AND 100 OR length(trim(coalesce(p_args->>'code','')))>30 THEN RAISE EXCEPTION 'Invalid custom subject name or code'; END IF;
  -- Student-level transaction lock makes repeat submissions fail closed.
  IF EXISTS(SELECT 1 FROM public.student_subjects ss WHERE ss.student_semester_id=s.id AND ss.status='active' AND (lower(trim(ss.name))=lower(trim(p_args->>'name')) OR (nullif(trim(p_args->>'code'),'') IS NOT NULL AND lower(trim(ss.code))=lower(trim(p_args->>'code'))))) THEN RAISE EXCEPTION 'Duplicate active subject'; END IF;
  SELECT default_attendance_target INTO v_target FROM public.profiles WHERE id=u;
  INSERT INTO public.student_subjects(student_semester_id,user_id,branch_id,semester,name,code,type,source,attendance_target)
   VALUES(s.id,u,s.branch_id,s.semester,trim(p_args->>'name'),nullif(trim(p_args->>'code'),''),p_args->>'type','custom',v_target) RETURNING id INTO v_id;
  RETURN jsonb_build_object('subject_id',v_id);
 ELSIF p_action='replace_choice' THEN
  -- Replace one approved choice by another in the same slot; never move attendance.
  PERFORM foundation_private.assert_semester_manifest(s.branch_id,s.semester);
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
  IF EXISTS(SELECT 1 FROM public.student_subjects ss JOIN public.curriculum c ON c.id=ss.curriculum_id CROSS JOIN LATERAL unnest(c.required_companion_ids) AS req(required_id) WHERE ss.student_semester_id=s.id AND ss.status='active' AND NOT EXISTS(SELECT 1 FROM public.student_subjects companion WHERE companion.student_semester_id=s.id AND companion.status='active' AND companion.curriculum_id=req.required_id)) THEN RAISE EXCEPTION 'Required companion subject missing'; END IF;
  PERFORM foundation_private.assert_semester_manifest(s.branch_id,s.semester);
  IF v_id IS NULL THEN RAISE EXCEPTION 'Choice allocation changed'; END IF;
  RETURN jsonb_build_object('subject_id',v_id,'archived_subject_id',sub.id);
 ELSIF p_action='set_period_timings' THEN
  -- Preview supplies the observed snapshot; check under the existing user lock.
  IF p_args ? 'expected_timings' AND p_args->'expected_timings' IS DISTINCT FROM coalesce(s.period_timings,'null'::jsonb) THEN RAISE EXCEPTION 'Period timings changed; reload before saving' USING ERRCODE='40001'; END IF;
  IF p_args->'timings' IS NULL THEN RAISE EXCEPTION 'Timings field required'; END IF;
  IF p_args->'timings'='null'::jsonb THEN
   UPDATE public.student_semesters SET period_timings=NULL WHERE id=s.id AND user_id=u;
  ELSE
   IF jsonb_typeof(p_args->'timings')<>'object' THEN RAISE EXCEPTION 'Invalid timings'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_each(p_args->'timings') AS e(k,v) WHERE k !~ '^[1-7]$' OR jsonb_typeof(v)<>'object' OR coalesce(v->>'start','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' OR coalesce(v->>'end','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' OR v->>'start'>=v->>'end') THEN RAISE EXCEPTION 'Invalid period timing'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_each(p_args->'timings') AS e(k,v) CROSS JOIN jsonb_each(p_args->'timings') AS f(k,v) WHERE e.k<f.k AND e.v->>'end'>f.v->>'start') THEN RAISE EXCEPTION 'Period timings overlap or out of order'; END IF;
   UPDATE public.student_semesters SET period_timings=p_args->'timings' WHERE id=s.id AND user_id=u;
  END IF;
  RETURN jsonb_build_object('semester_id',s.id);
 ELSIF p_action='save_timetable' THEN
  IF jsonb_typeof(p_args->'entries') IS DISTINCT FROM 'array' OR jsonb_array_length(p_args->'entries')>49 THEN RAISE EXCEPTION 'Invalid timetable'; END IF;
  -- Optional compare-and-swap for interactive editors, within the user lock.
  IF p_args ? 'expected_ids' AND p_args->'expected_ids' IS DISTINCT FROM (SELECT coalesce(jsonb_agg(id::text ORDER BY id::text),'[]'::jsonb) FROM public.timetable WHERE student_semester_id=s.id AND user_id=u) THEN RAISE EXCEPTION 'Timetable changed; reload before saving' USING ERRCODE='40001'; END IF;
  -- Entire weekly schedule replaced atomically; no attendance changes.
  DELETE FROM public.timetable WHERE student_semester_id=s.id AND user_id=u;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_args->'entries') LOOP
   SELECT * INTO sub FROM public.student_subjects WHERE id=(v_item->>'subject_id')::uuid AND student_semester_id=s.id AND user_id=u AND status='active';
   IF NOT FOUND THEN RAISE EXCEPTION 'Invalid timetable subject'; END IF;
   INSERT INTO public.timetable(student_semester_id,student_subject_id,user_id,day_of_week,start_period,end_period)
    VALUES(s.id,sub.id,u,(v_item->>'day')::smallint,(v_item->>'start_period')::smallint,(v_item->>'end_period')::smallint);
  END LOOP;
  -- Future exceptions must remain coherent with the replacement schedule.
  IF EXISTS(SELECT 1 FROM public.timetable_exceptions e WHERE e.student_semester_id=s.id AND e.exception_date>=v_today AND e.type='cancelled' AND NOT EXISTS(SELECT 1 FROM public.timetable t WHERE t.student_semester_id=s.id AND t.student_subject_id=e.student_subject_id AND t.day_of_week=extract(isodow FROM e.exception_date) AND t.start_period=e.start_period AND t.end_period=e.end_period)) THEN RAISE EXCEPTION 'Remove or reconcile future cancelled classes before changing timetable'; END IF;
  IF EXISTS(SELECT 1 FROM public.timetable_exceptions e JOIN public.timetable t ON t.student_semester_id=e.student_semester_id AND t.day_of_week=extract(isodow FROM e.exception_date) AND t.start_period<=e.end_period AND t.end_period>=e.start_period WHERE e.student_semester_id=s.id AND e.exception_date>=v_today AND e.type='extra' AND NOT EXISTS(SELECT 1 FROM public.timetable_exceptions k WHERE k.student_semester_id=s.id AND k.exception_date=e.exception_date AND k.type='cancelled' AND k.student_subject_id=t.student_subject_id AND k.start_period=t.start_period AND k.end_period=t.end_period)) THEN RAISE EXCEPTION 'Future extra class conflicts with timetable'; END IF;
  RETURN jsonb_build_object('saved',jsonb_array_length(p_args->'entries'));
 ELSIF p_action='delete_exception' THEN
  IF EXISTS(SELECT 1 FROM public.timetable_exceptions k JOIN public.timetable_exceptions e ON e.student_semester_id=k.student_semester_id AND e.exception_date=k.exception_date AND e.type='extra' AND e.start_period<=k.end_period AND e.end_period>=k.start_period WHERE k.id=(p_args->>'exception_id')::uuid AND k.student_semester_id=s.id AND k.user_id=u AND k.type='cancelled') THEN RAISE EXCEPTION 'Remove conflicting extra class before restoring scheduled class'; END IF;
  DELETE FROM public.timetable_exceptions WHERE id=(p_args->>'exception_id')::uuid AND student_semester_id=s.id AND user_id=u;
  IF NOT FOUND THEN RAISE EXCEPTION 'Exception not found'; END IF;
  RETURN jsonb_build_object('deleted',true);
 ELSIF p_action='add_exception' THEN
  v_type:=p_args->>'type'; v_subject:=(p_args->>'subject_id')::uuid; v_date:=(p_args->>'date')::date;
  v_start:=(p_args->>'start_period')::smallint; v_end:=(p_args->>'end_period')::smallint;
  IF v_date IS NULL OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid exception date'; END IF;
  IF v_type<>'holiday' AND NOT EXISTS(SELECT 1 FROM public.student_subjects WHERE id=v_subject AND student_semester_id=s.id AND user_id=u AND status='active') THEN RAISE EXCEPTION 'Invalid exception subject'; END IF;
  IF EXISTS(SELECT 1 FROM public.timetable_exceptions e WHERE e.student_semester_id=s.id AND e.exception_date=v_date AND (e.type='holiday' OR v_type='holiday' OR (e.type=v_type AND e.start_period<=v_end AND e.end_period>=v_start))) THEN RAISE EXCEPTION 'Conflicting exception'; END IF;
  IF v_type='cancelled' AND NOT EXISTS(SELECT 1 FROM public.timetable t WHERE t.student_semester_id=s.id AND t.student_subject_id=v_subject AND t.day_of_week=extract(isodow FROM v_date) AND t.start_period=v_start AND t.end_period=v_end) THEN RAISE EXCEPTION 'Cancellation must match a scheduled class'; END IF;
  IF v_type='extra' AND EXISTS(SELECT 1 FROM public.timetable t WHERE t.student_semester_id=s.id AND t.day_of_week=extract(isodow FROM v_date) AND t.start_period<=v_end AND t.end_period>=v_start AND NOT EXISTS(SELECT 1 FROM public.timetable_exceptions e WHERE e.student_semester_id=s.id AND e.exception_date=v_date AND e.type='cancelled' AND e.student_subject_id=t.student_subject_id AND e.start_period=t.start_period AND e.end_period=t.end_period)) THEN RAISE EXCEPTION 'Extra class overlaps scheduled class'; END IF;
  INSERT INTO public.timetable_exceptions(student_semester_id,student_subject_id,user_id,exception_date,type,start_period,end_period,reason)
   VALUES(s.id,v_subject,u,v_date,v_type,v_start,v_end,p_args->>'reason') RETURNING id INTO v_id;
  RETURN jsonb_build_object('exception_id',v_id);
 ELSIF p_action='mark_attendance' THEN
  v_date:=(p_args->>'date')::date;
  IF v_date IS NULL OR v_date>v_today OR (s.start_date IS NOT NULL AND v_date<s.start_date) OR (s.end_date IS NOT NULL AND v_date>s.end_date) THEN RAISE EXCEPTION 'Invalid attendance date'; END IF;
  IF jsonb_typeof(p_args->'entries') IS DISTINCT FROM 'array' OR jsonb_array_length(p_args->'entries') NOT BETWEEN 1 AND 49 THEN RAISE EXCEPTION 'Invalid attendance batch'; END IF;
  IF (SELECT count(DISTINCT x->>'request_key') FROM jsonb_array_elements(p_args->'entries') x)<>jsonb_array_length(p_args->'entries') THEN RAISE EXCEPTION 'Missing or duplicate request key'; END IF;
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
   IF coalesce(v_item->>'source','manual')='timetable' AND NOT (
    EXISTS(SELECT 1 FROM public.timetable_exceptions e WHERE e.student_semester_id=s.id AND e.exception_date=v_date AND e.type='extra' AND e.student_subject_id=sub.id AND e.start_period=v_start AND e.end_period=v_end)
    OR (EXISTS(SELECT 1 FROM public.timetable t WHERE t.student_semester_id=s.id AND t.student_subject_id=sub.id AND t.day_of_week=extract(isodow FROM v_date) AND t.start_period=v_start AND t.end_period=v_end)
    AND NOT EXISTS(SELECT 1 FROM public.timetable_exceptions e WHERE e.student_semester_id=s.id AND e.exception_date=v_date AND (e.type='holiday' OR (e.type='cancelled' AND e.student_subject_id=sub.id AND e.start_period=v_start AND e.end_period=v_end)))))
   THEN RAISE EXCEPTION 'Class not in effective timetable'; END IF;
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
-- Supabase postgres is not necessarily a superuser. Grant installation-only
-- membership so PostgreSQL permits the ownership transfer, then revoke it.
GRANT foundation_writer TO CURRENT_USER WITH INHERIT TRUE, SET TRUE;
ALTER FUNCTION foundation_private.mutate(text,jsonb) OWNER TO foundation_writer;
REVOKE CREATE ON SCHEMA foundation_private FROM foundation_writer;
REVOKE ALL ON FUNCTION foundation_private.mutate(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION foundation_private.mutate(text,jsonb) TO authenticated;
REVOKE foundation_writer FROM CURRENT_USER;
-- Public entry is invoker, while the private worker is a restricted non-owner RLS role.
CREATE FUNCTION public.foundation_mutate(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT foundation_private.mutate(p_action,p_args)
$$;
REVOKE ALL ON FUNCTION public.foundation_mutate(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.foundation_mutate(text,jsonb) TO authenticated;
-- Read-only suggestions; they do not allocate subjects or assert college group rules.
CREATE FUNCTION public.foundation_rotation_suggestions(p_branch uuid,p_semester smallint)
RETURNS TABLE(curriculum_id uuid,rotation_key text,subject_code text,suggested boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 WITH previous AS (
  SELECT s.id FROM public.student_semesters s
  WHERE s.user_id=auth.uid() AND s.branch_id=p_branch AND s.semester=p_semester-1
  ORDER BY s.created_at DESC,s.id DESC LIMIT 1
 ), taken AS (
  SELECT c.rotation_key,t.subject_id FROM previous p
  JOIN public.student_subjects ss ON ss.student_semester_id=p.id
  JOIN public.curriculum c ON c.id=ss.curriculum_id
  JOIN public.curriculum t ON t.id=c.id
  WHERE ss.status='active' AND c.allocation_type='rotational'
 ), candidates AS (
  SELECT c.id,c.rotation_key,c.subject_id,t.code,
   count(*) OVER(PARTITION BY c.rotation_key) AS option_count
  FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id
  WHERE c.branch_id=p_branch AND c.semester=p_semester AND c.allocation_type='rotational' AND c.is_active AND t.is_active
 )
 SELECT n.id,n.rotation_key,n.code,
  n.option_count=2 AND (SELECT count(*) FROM taken x WHERE x.rotation_key=n.rotation_key)=1
  AND NOT EXISTS(SELECT 1 FROM taken x WHERE x.rotation_key=n.rotation_key AND x.subject_id=n.subject_id)
  AND EXISTS(SELECT 1 FROM taken x JOIN candidates other ON other.subject_id=x.subject_id AND other.rotation_key=x.rotation_key WHERE x.rotation_key=n.rotation_key)
 FROM candidates n
$$;
REVOKE ALL ON FUNCTION public.foundation_rotation_suggestions(uuid,smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.foundation_rotation_suggestions(uuid,smallint) TO authenticated;
COMMIT;
