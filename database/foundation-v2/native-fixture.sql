-- Synthetic native API fixture; run only on the disposable local CI database.
BEGIN;
INSERT INTO public.branches(id,code,name,is_active,catalogue_status,source_file,source_sha256,source_verification) VALUES ('80000000-0000-0000-0000-000000000001','NATIVE-TEST','Synthetic native branch',true,'verified','synthetic-fixture',repeat('0',64),'hash_matched');
INSERT INTO public.subjects(id,code,name,type,is_active) VALUES ('80000000-0000-0000-0000-000000000002','NATIVE-FIXED','Synthetic native subject','theory',true);
INSERT INTO public.curriculum(id,branch_id,semester,subject_id,allocation_type,source_reference,source_status,is_active) VALUES ('80000000-0000-0000-0000-000000000003','80000000-0000-0000-0000-000000000001',1,'80000000-0000-0000-0000-000000000002','fixed','synthetic','source_verified',true);
-- Synthetic approval fixture only: snapshot the expected rows BEFORE tampering tests.
UPDATE public.branches b SET catalogue_metadata=jsonb_set(b.catalogue_metadata,'{approved_semesters}',
 (SELECT jsonb_object_agg(semester::text,expected) FROM (
  SELECT c.semester,jsonb_object_agg(t.code,jsonb_build_array(t.name,t.type,c.allocation_type,c.selection_slot,c.rotation_key,c.minimum_selections,c.maximum_selections,to_jsonb(c.required_companion_ids))) AS expected
  FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id
  WHERE c.branch_id=b.id AND c.is_active AND t.is_active GROUP BY c.semester
 ) x),true)
WHERE b.code='NATIVE-TEST';
COMMIT;
