# AVT-01 — Private student avatar storage candidate

Status: candidate for isolated CI and product-owner review. **Do not run this
candidate against hosted Supabase.** No application feature is enabled here.

## Contract

- Private bucket ID and name: `student-avatars`.
- One live object per profile, exact key `<verified auth UUID>/avatar.jpg`.
- Stored MIME `image/jpeg`, max 262,144 bytes (256 KiB), no versioning.
- Authenticated, non-anonymous users with a visible own profile only.
- SELECT, INSERT, UPDATE (old and new row) and DELETE scoped to that key.
- Two restrictive guards AND with existing permissive policies, scoped so
  unrelated buckets keep their existing behavior. No new grants or functions.
- No new public tables/columns, profile changes, generated type changes,
  application credentials, service-role app access, or object metadata writes.

Read-only production metadata inspection and separate owner approval are
required before hosted provisioning (AVT-05). Existing bucket collisions fail
rather than overwrite or silently adopt the bucket. Review all bucket and
object policies, grants, actual versioning, file-size limits, and advisors
before release. Supabase platform admins and bypass-RLS credentials remain
privileged; owners with SELECT can request signed URLs through Storage itself.
The application will not create signed or public URLs (AVT-02). A private
bucket is not DRM and cannot prevent an owner sharing a downloaded photo.

The candidate uses the documented SQL bucket-creation interface only.
Every file upload, replace, download and deletion uses the Storage API, never
SQL edits to storage.objects. AVT-02 must independently validate decoded image
content, strip metadata, resize to 512x512, and bound resource use; the bucket
MIME restriction alone does not establish valid JPEG content. The app must
verify the user and derive the path server-side, not accept a supplied UUID.
Account deletion remains disabled; before enabling it add verified Storage
object cleanup to the deletion workflow, before deleting the Auth identity.

## Disposable CI

The existing native CI job initializes an unlinked Supabase stack with no
cloud credentials. It applies the transaction using the explicit local CI
mode, then runs avatar-storage-native-smoke.py with real synthetic Auth
sessions, ordinary Storage credentials and non-personal JPEG fixtures. The
admin key is used only to create synthetic Auth accounts. Tests cover owner
CRUD, one-object replacement, profile requirement, arbitrary/nested paths,
size/MIME, anonymous/foreign read/write/list/delete/signing, public URLs and
bucket-setting mutation denial. Existing checks continue to run. No test is
allowed to contact hosted services. Check native CI results before merging.

## Release and rollback

This is a reviewed SQL candidate in database/foundation-v2, not an applied
migration. The Windows workspace/CLI is unavailable in the connector session;
no invented timestamped migration or migration history entry. AVT-05 must use
the established migration workflow and actual CLI-generated migration name,
with a verified target, reviewed preflight, advisors, and explicit approval.
For rollback, disable avatar features first; do not delete students' photos
implicitly. After approved export/retention decisions, remove objects and an
empty bucket using the Storage API; remove only the six named avatar policies.
Do not issue SQL DELETE on storage.objects or drop the Storage schema.

References:
- https://supabase.com/docs/guides/storage/buckets/creating-buckets
- https://supabase.com/docs/guides/storage/security/access-control
- https://supabase.com/docs/guides/storage/schema/design
