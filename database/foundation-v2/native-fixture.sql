-- Synthetic native API fixture; run only on the disposable local CI database.
BEGIN;
INSERT INTO public.branches(id,code,name,is_active) VALUES ('80000000-0000-0000-0000-000000000001','NATIVE-TEST','Synthetic native branch',true);
INSERT INTO public.subjects(id,code,name,type,is_active) VALUES ('80000000-0000-0000-0000-000000000002','NATIVE-FIXED','Synthetic native subject','theory',true);
INSERT INTO public.curriculum(id,branch_id,semester,subject_id,allocation_type,source_reference,is_active) VALUES ('80000000-0000-0000-0000-000000000003','80000000-0000-0000-0000-000000000001',1,'80000000-0000-0000-0000-000000000002','fixed','synthetic',true);
COMMIT;
