-- CAT-03B review-only candidate. NOT authorized for hosted execution.
-- Static scope from CAT-03A review manifest blob 9253b1370e30d66a26032d27ae49a70079e30618.
-- No source-status changes, no new tables, policies, functions or grants.
DO $publication$
DECLARE
 expected constant jsonb := $pilot${"1":{"GAMAT101":["Mathematics for Information Science-1","theory","fixed",null,null,1,1,[]],"GAPHT121":["Physics for Information Science","combined","rotational","science","first-year-science",1,1,[]],"GMEST103":["Engineering Graphics and Computer Aided Drawing","combined","fixed",null,null,1,1,[]],"GXCYT122":["Chemistry for Information Science","combined","rotational","science","first-year-science",1,1,[]],"GXESL106":["Basic Electrical and Electronics Engineering Workshop","practical","fixed",null,null,1,1,[]],"GXEST104":["Introduction to Electrical & Electronics Engineering","theory","fixed",null,null,1,1,[]],"UCEST105":["Algorithmic Thinking with Python","combined","fixed",null,null,1,1,[]],"UCHUT128":["Life Skills and Professional Communication","combined","rotational","wellness","first-year-wellness",1,1,[]],"UCHWT127":["Health and Wellness","combined","rotational","wellness","first-year-wellness",1,1,[]]},"2":{"GAMAT201":["Mathematics for Information Science-2","theory","fixed",null,null,1,1,[]],"GAPHT121":["Physics for Information Science","combined","rotational","science","first-year-science",1,1,[]],"GXCYT122":["Chemistry for Information Science","combined","rotational","science","first-year-science",1,1,[]],"GXESL208":["IT Workshop","practical","fixed",null,null,1,1,[]],"GXEST203":["Foundations of Computing: From Hardware Essentials to Web Design","theory","fixed",null,null,1,1,[]],"GXEST204":["Programming in C","combined","fixed",null,null,1,1,[]],"PCCST205":["Discrete Mathematics","theory","fixed",null,null,1,1,[]],"UCEST206":["Engineering Entrepreneurship & IPR","theory","fixed",null,null,1,1,[]],"UCHUT128":["Life Skills and Professional Communication","combined","rotational","wellness","first-year-wellness",1,1,[]],"UCHWT127":["Health and Wellness","combined","rotational","wellness","first-year-wellness",1,1,[]]}}$pilot$::jsonb;
 actual jsonb;
 branch_id_v uuid;
 old_branch jsonb;
 old_curriculum text;
 old_subjects text;
 old_policies text;
 old_profiles text;
 old_users bigint;
 old_allowlist bigint;
 n integer;
BEGIN
 IF current_user<>'postgres' OR current_setting('server_version_num')::integer<170000
 OR (SELECT count(*) FROM supabase_migrations.schema_migrations)<>3
 OR NOT EXISTS(SELECT 1 FROM supabase_migrations.schema_migrations WHERE version='20261209144012' AND name='acadyra_db02_foundation_v2_inactive_cse')
 OR NOT EXISTS(SELECT 1 FROM supabase_migrations.schema_migrations WHERE version='20261210055401' AND name='acadyra_auth04_private_registration_hook')
 OR NOT EXISTS(SELECT 1 FROM supabase_migrations.schema_migrations WHERE version='20261210091103' AND name='acadyra_cat02c_semester_allocation_guard')
 THEN RAISE EXCEPTION 'CAT-03B unexpected migration history'; END IF;
 LOCK TABLE public.branches, public.subjects, public.curriculum IN SHARE ROW EXCLUSIVE MODE;
 IF (SELECT count(*) FROM public.branches)<>1
 OR (SELECT count(*) FROM public.subjects)<>101 OR (SELECT count(*) FROM public.curriculum)<>107
 OR EXISTS(SELECT 1 FROM public.branches WHERE is_active OR catalogue_metadata ? 'approved_semesters')
 OR EXISTS(SELECT 1 FROM public.subjects WHERE is_active)
 OR EXISTS(SELECT 1 FROM public.curriculum WHERE is_active)
 OR EXISTS(SELECT 1 FROM public.student_semesters)
 OR EXISTS(SELECT 1 FROM public.student_subjects)
 OR EXISTS(SELECT 1 FROM public.attendance)
 OR EXISTS(SELECT 1 FROM acadyra_auth_private.test_registration_allowlist WHERE enabled)
 OR (SELECT count(*) FROM pg_tables WHERE schemaname='public')<>11
 OR (SELECT count(*) FROM pg_tables WHERE schemaname IN ('public','acadyra_auth_private') AND rowsecurity)<>12
 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public')<>25
 OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('foundation_private.mutate(text,jsonb)') AND md5(prosrc)='3049047033dcc90bbca3b579cfd132aa' AND prosecdef AND proowner='foundation_writer'::regrole AND proconfig=ARRAY['search_path=""'])
 OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('foundation_private.assert_semester_manifest(uuid,smallint)') AND md5(prosrc)='e77ab266ebca3ff7d5b3c7a293813fb9' AND NOT prosecdef AND proconfig=ARRAY['search_path=""'])
 OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('acadyra_auth_private.before_user_created(jsonb)') AND md5(prosrc)='7445150d6d6a8c974f8740b2cb8c3761' AND NOT prosecdef)
 OR NOT has_function_privilege('foundation_writer','foundation_private.assert_semester_manifest(uuid,smallint)','EXECUTE')
 OR EXISTS(SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) AS r(role_name) WHERE has_function_privilege(r.role_name,'foundation_private.assert_semester_manifest(uuid,smallint)','EXECUTE') OR pg_has_role(r.role_name,'foundation_writer','MEMBER'))
 OR EXISTS(SELECT 1 FROM unnest(ARRAY['public.branches','public.subjects','public.curriculum']) AS t(table_name) WHERE has_table_privilege('foundation_writer',t.table_name,'INSERT,UPDATE,DELETE,TRUNCATE') OR has_any_column_privilege('foundation_writer',t.table_name,'INSERT,UPDATE'))
 THEN RAISE EXCEPTION 'CAT-03B unexpected draft or security state'; END IF;
 SELECT id,to_jsonb(b) INTO branch_id_v,old_branch FROM public.branches b WHERE code='CSE' AND catalogue_status='draft' AND source_verification='hash_matched' AND source_file IS NOT NULL AND source_sha256='3b2873db3c34b60955857bf679e74e1e3a424d5fb50d2715e79674a9d43f8b25';
 IF branch_id_v IS NULL THEN RAISE EXCEPTION 'CAT-03B wrong CSE source'; END IF;
 SELECT jsonb_object_agg(semester::text,manifest) INTO actual FROM (
 SELECT c.semester,jsonb_object_agg(t.code,jsonb_build_array(t.name,t.type,c.allocation_type,c.selection_slot,c.rotation_key,c.minimum_selections,c.maximum_selections,to_jsonb(c.required_companion_ids))) manifest
 FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id WHERE c.branch_id=branch_id_v AND c.semester IN (1,2) GROUP BY c.semester
 ) x;
 IF actual IS DISTINCT FROM expected
 OR (SELECT count(*) FROM public.curriculum WHERE branch_id=branch_id_v AND semester IN (1,2))<>19
 OR (SELECT count(DISTINCT subject_id) FROM public.curriculum WHERE branch_id=branch_id_v AND semester IN (1,2))<>15
 OR EXISTS(SELECT 1 FROM public.curriculum WHERE branch_id=branch_id_v AND semester IN (1,2) AND source_status<>'source_verified')
 THEN RAISE EXCEPTION 'CAT-03B exact semester manifest mismatch'; END IF;
 SELECT md5(string_agg((to_jsonb(c)-'is_active')::text,'|' ORDER BY c.id)) INTO old_curriculum FROM public.curriculum c;
 SELECT md5(string_agg((to_jsonb(t)-'is_active')::text,'|' ORDER BY t.id)) INTO old_subjects FROM public.subjects t;
 SELECT md5(string_agg(to_jsonb(p)::text,'|' ORDER BY schemaname,tablename,policyname)) INTO old_policies FROM pg_policies p WHERE schemaname IN ('public','acadyra_auth_private');
 SELECT md5(string_agg(to_jsonb(p)::text,'|' ORDER BY p.id)) INTO old_profiles FROM public.profiles p;
 SELECT count(*) INTO old_users FROM auth.users;
 SELECT count(*) INTO old_allowlist FROM acadyra_auth_private.test_registration_allowlist;
 -- Only exact selected keys are activated. The manifest is never inferred from active rows.
 UPDATE public.curriculum c SET is_active=true FROM public.subjects t WHERE c.subject_id=t.id AND c.branch_id=branch_id_v AND (expected->c.semester::text) ? t.code;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>19 THEN RAISE EXCEPTION 'CAT-03B curriculum update count mismatch'; END IF;
 UPDATE public.subjects t SET is_active=true WHERE EXISTS(SELECT 1 FROM public.curriculum c WHERE c.branch_id=branch_id_v AND c.subject_id=t.id AND c.is_active);
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>15 THEN RAISE EXCEPTION 'CAT-03B subject update count mismatch'; END IF;
 UPDATE public.branches SET is_active=true,catalogue_status='verified',catalogue_metadata=jsonb_set(catalogue_metadata,'{approved_semesters}',expected,true) WHERE id=branch_id_v;
 IF (SELECT count(*) FROM public.curriculum WHERE is_active)<>19
 OR (SELECT count(*) FROM public.subjects WHERE is_active)<>15
 OR EXISTS(SELECT 1 FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id WHERE c.is_active IS DISTINCT FROM coalesce(c.branch_id=branch_id_v AND (expected->c.semester::text) ? t.code,false))
 OR EXISTS(SELECT 1 FROM public.subjects t WHERE t.is_active IS DISTINCT FROM EXISTS(SELECT 1 FROM public.curriculum c WHERE c.subject_id=t.id AND c.is_active))
 OR (SELECT catalogue_metadata->'approved_semesters' FROM public.branches WHERE id=branch_id_v) IS DISTINCT FROM expected
 OR (SELECT to_jsonb(b)-'is_active'-'catalogue_status'-'catalogue_metadata' FROM public.branches b WHERE id=branch_id_v) IS DISTINCT FROM (old_branch-'is_active'-'catalogue_status'-'catalogue_metadata')
 OR (SELECT catalogue_metadata-'approved_semesters' FROM public.branches WHERE id=branch_id_v) IS DISTINCT FROM (old_branch->'catalogue_metadata')
 OR (SELECT md5(string_agg((to_jsonb(c)-'is_active')::text,'|' ORDER BY c.id)) FROM public.curriculum c) IS DISTINCT FROM old_curriculum
 OR (SELECT md5(string_agg((to_jsonb(t)-'is_active')::text,'|' ORDER BY t.id)) FROM public.subjects t) IS DISTINCT FROM old_subjects
 OR (SELECT md5(string_agg(to_jsonb(p)::text,'|' ORDER BY schemaname,tablename,policyname)) FROM pg_policies p WHERE schemaname IN ('public','acadyra_auth_private')) IS DISTINCT FROM old_policies
 OR (SELECT md5(string_agg(to_jsonb(p)::text,'|' ORDER BY p.id)) FROM public.profiles p) IS DISTINCT FROM old_profiles
 OR (SELECT count(*) FROM auth.users)<>old_users
 OR (SELECT count(*) FROM acadyra_auth_private.test_registration_allowlist)<>old_allowlist
 OR EXISTS(SELECT 1 FROM acadyra_auth_private.test_registration_allowlist WHERE enabled)
 OR EXISTS(SELECT 1 FROM public.student_semesters)
 OR EXISTS(SELECT 1 FROM public.student_subjects)
 OR EXISTS(SELECT 1 FROM public.attendance)
 THEN RAISE EXCEPTION 'CAT-03B postflight failed; publication rolled back'; END IF;
 PERFORM foundation_private.assert_semester_manifest(branch_id_v,1::smallint);
 PERFORM foundation_private.assert_semester_manifest(branch_id_v,2::smallint);
END
$publication$;
