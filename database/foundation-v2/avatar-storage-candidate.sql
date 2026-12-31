-- AVT-01 candidate only. Apply in the guarded, disposable native CI stack.
-- Hosted provisioning requires a separately approved release procedure.
-- No application table changes or direct writes/deletes to storage.objects.
BEGIN;
DO $guard$
BEGIN
  IF current_setting('acadyra.avatar_install_mode', true) IS DISTINCT FROM 'disposable-ci-only' THEN
    RAISE EXCEPTION 'AVT-01 requires the disposable CI installation mode';
  END IF;
  IF to_regclass('storage.buckets') IS NULL OR to_regclass('storage.objects') IS NULL THEN
    RAISE EXCEPTION 'Native Supabase Storage schema is required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = 'storage.objects'::regclass AND relrowsecurity)
     OR NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = 'storage.buckets'::regclass AND relrowsecurity) THEN
    RAISE EXCEPTION 'Storage RLS must already be enabled';
  END IF;
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'student-avatars' OR name = 'student-avatars') THEN
    RAISE EXCEPTION 'Existing avatar bucket requires explicit configuration review';
  END IF;
END
$guard$;

-- Supabase documents SQL bucket creation. Never manipulate object metadata
-- directly: subsequent file operations must use the Storage API.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('student-avatars', 'student-avatars', false, 262144, ARRAY['image/jpeg']::text[]);

-- Restrictive policies are ANDed with permissive policies. They keep this
-- bucket isolated even if a different permissive policy covers many buckets.
-- The disjunction deliberately leaves all unrelated buckets unaffected.
CREATE POLICY acadyra_avatar_identity_guard
ON storage.objects AS RESTRICTIVE FOR ALL TO PUBLIC
USING (
  bucket_id <> 'student-avatars' OR (
    current_user = 'authenticated'
    AND (SELECT auth.uid()) IS NOT NULL
    AND COALESCE((SELECT auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
    AND name = (SELECT auth.uid())::text || '/avatar.jpg'
  )
)
WITH CHECK (
  bucket_id <> 'student-avatars' OR (
    current_user = 'authenticated'
    AND (SELECT auth.uid()) IS NOT NULL
    AND COALESCE((SELECT auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
    AND name = (SELECT auth.uid())::text || '/avatar.jpg'
  )
);

-- Authenticated already has owner-scoped SELECT access to profiles. Separate
-- this check from the PUBLIC guard so anon needs no new application grants.
CREATE POLICY acadyra_avatar_profile_guard
ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
USING (
  bucket_id <> 'student-avatars' OR EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid())
  )
)
WITH CHECK (
  bucket_id <> 'student-avatars' OR EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid())
  )
);

CREATE POLICY acadyra_avatar_select
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'student-avatars' AND name = (SELECT auth.uid())::text || '/avatar.jpg');

CREATE POLICY acadyra_avatar_insert
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'student-avatars' AND name = (SELECT auth.uid())::text || '/avatar.jpg');

CREATE POLICY acadyra_avatar_update
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'student-avatars' AND name = (SELECT auth.uid())::text || '/avatar.jpg')
WITH CHECK (bucket_id = 'student-avatars' AND name = (SELECT auth.uid())::text || '/avatar.jpg');

CREATE POLICY acadyra_avatar_delete
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'student-avatars' AND name = (SELECT auth.uid())::text || '/avatar.jpg');

DO $verify$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets b
    WHERE id = 'student-avatars' AND name = 'student-avatars'
      AND public IS FALSE AND file_size_limit = 262144
      AND allowed_mime_types = ARRAY['image/jpeg']::text[]
      AND COALESCE(to_jsonb(b)->>'versioning_status', 'Disabled') ILIKE 'disabled'
  ) THEN
    RAISE EXCEPTION 'Avatar bucket configuration does not match the reviewed contract';
  END IF;
  IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname IN ('acadyra_avatar_identity_guard', 'acadyra_avatar_profile_guard')
      AND permissive = 'RESTRICTIVE' AND cmd = 'ALL') <> 2
     OR (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname IN ('acadyra_avatar_select', 'acadyra_avatar_insert', 'acadyra_avatar_update', 'acadyra_avatar_delete')
      AND permissive = 'PERMISSIVE' AND roles = ARRAY['authenticated']::name[]) <> 4 THEN
    RAISE EXCEPTION 'Avatar RLS policy inventory mismatch';
  END IF;
END
$verify$;
COMMIT;
SELECT 'AVT-01 private avatar bucket and six scoped policies installed' AS result;
