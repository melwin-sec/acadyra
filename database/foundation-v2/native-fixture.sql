-- Synthetic native API fixture; run only on the disposable local CI database.
BEGIN;
INSERT INTO public.branches(id,code,name,is_active,catalogue_status,source_file,source_sha256,source_verification) VALUES ('80000000-0000-0000-0000-000000000001','NATIVE-TEST','Synthetic native branch',true,'verified','synthetic-fixture',repeat('0',64),'hash_matched');
INSERT INTO public.subjects(id,code,name,type,is_active) VALUES ('80000000-0000-0000-0000-000000000002','NATIVE-FIXED','Synthetic native subject','theory',true);
INSERT INTO public.curriculum(id,branch_id,semester,subject_id,allocation_type,source_reference,source_status,is_active) VALUES ('80000000-0000-0000-0000-000000000003','80000000-0000-0000-0000-000000000001',1,'80000000-0000-0000-0000-000000000002','fixed','synthetic','source_verified',true);
COMMIT;
