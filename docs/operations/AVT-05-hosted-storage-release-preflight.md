# AVT-05 — Hosted Storage and production release preflight

Status: **preflight verified; production provisioning and release NOT approved/applied**.
Date: 31 December 2026. Owner approval required for exact migration target, risk
resolution and final deployment. No hosted writes were performed during preflight.

## Verified GitHub baseline

PR #258 merged into develop 581aafac59b1a791e22b42dd17998a0db3e37a86.
PR checks 6/6, post-merge checks 5/5. Quality job 163778945882: 579 tests passed,
2 guarded skipped; 94 files passed, 2 skipped; successful build. Native job
163778945400: AVT-01/02/03/04 all passed. Measured synthetic browser operations:
preview 37ms, save 136ms, retry 82ms, remove 152ms. These are individual local CI
observations, not hosted measurements. Main c1abcb19905610afe63d47fda94835247aa6b7d3
has 5/5 checks. No open PR at inspection. Production Vercel deployment
dpl_GfaryZFBTVw8QYa1m4tMvdd12Pbn READY, Git main at c1abcb1, rollback candidate.

## Read-only hosted inspection

- Supabase project acadyra, ref nlhxpjqnydtypwszycsa, ap-south-1, ACTIVE_HEALTHY,
  the only project returned by the connected account. NOT the retired legacy ref.
  Production configuration names exist in Vercel; their encrypted values were
  not decrypted. Owner must confirm production target URL/ref in dashboard.
- Vercel team aegysin, project acadyra, production domain acadyra.vercel.app.
  Seven visible production variable names, zero hidden production variables.
  ACADYRA_AVATARS_ENABLED is absent. No values or credentials read/printed.
- Storage buckets: zero; student-avatars objects: zero; existing storage.objects
  and storage.buckets policies: zero. RLS enabled for both and public.profiles.
  Authenticated has SELECT on profiles and owner-scoped read policy; standard
  anon/authenticated CRUD grants on Storage are restricted by RLS.
- Five recorded hosted migrations through acadyra_v1_open_google_registration.
  No avatar migration recorded. Do not fabricate a CLI timestamp/version.
- Security advisor WARN: leaked password protection disabled. Existing Google
  sign-in deployment; review separately without changing Auth settings.
  https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection
- Performance advisor INFO: 12 unindexed foreign keys in existing academic
  tables; outside avatar scope. No index changes.
  https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys
- Vercel default function region iad1, default timeout 300s, Supabase ap-south-1.
  Review region/latency, quota, egress, function cost and hosted resource limits;
  no region, timeout, plan, monitoring or billing changes made.

## Dependency release gate

Post-merge dependency job 163778945855 reports two affected dev-only packages:
minimatch 11.0.10 and @isaacs/nonrecursive-glob-match 1.1.0. Audit passes the
existing severity threshold but is not clean. Published advisories identify
minimatch 11.0.25 and nonrecursive-glob-match 1.1.11 as minimum versions covering
the reported affected ranges; verify current npm registry, dependency ranges
and fresh npm audit before choosing actual versions. Sources:
https://github.com/advisories/GHSA-p9q2-3w37-w9wr
https://github.com/advisories/GHSA-69rp-mmxg-f33g
https://github.com/advisories/GHSA-x3pc-7mcg-p4r2
https://github.com/advisories/GHSA-49wm-jrhm-7jr8
https://github.com/advisories/GHSA-2mvf-44v5-7m6v

Use a separate dependency-only branch; generate the lockfile with npm in the
approved workspace, verify the resulting exact resolved versions/integrities,
npm ci, npm audit, lint, typecheck, unit/build/native CI. No forced audit fix or
broad dependency upgrades. Registry metadata could not be retrieved in this
session; no fabricated lockfile or risk acceptance. Owner may instead explicitly
accept the dev-only risk with a recorded follow-up. No final release before
resolution/acceptance.

## Hosted provisioning candidate

database/foundation-v2/avatar-storage-hosted-candidate.sql preserves the exact
bucket insert and all six policies plus verification from AVT-01. Only the
operator guard and final label differ. It requires the explicit approved hosted
mode, refuses storage inventory drift, checks existing profile RLS/access, and
runs transactionally. Not a timestamped CLI migration and not executed in CI.
The mode is not proof of the target; verify the actual approved project before
setting it. Never pass disposable-ci-only to hosted installation.

After this preflight PR and dependency risk are reviewed:
1. Owner explicitly approves project nlhxpjqnydtypwszycsa and the candidate.
   Recheck exact target, migration history, schema, policy/grant inventory,
   storage quota and versioning; stop on any mismatch. Keep hosted flag absent.
2. Use the approved Supabase migration mechanism to apply the reviewed candidate
   with the required session-local acknowledgement in the same transaction.
   For CLI use the actual CLI-generated migration filename; for MCP use named
   apply_migration and record the returned real migration version. Never invent
   history or manually edit migration metadata. No SQL object file writes.
3. Re-read bucket configuration, RLS, exact six policy definitions, grants,
   avatar object count, migration history and advisors. Verify with authorized
   non-personal sessions when approved. No real student data in tests.
4. Review privacy notice and operational photo removal procedure. Keep account
   deletion disabled. Confirm quota, cost and monitoring; process-local request
   admission is not distributed and cannot cover direct Storage API traffic.
5. Open ONE consolidated develop-to-main release PR only after these gates.
   Run full CI, owner reviews and merges. Confirm Vercel deployment exact
   commit and READY status before enabling photos. Keep feature flag absent
   for initial code release if live functional verification requires a separate
   controlled activation; no intermediate branch promotions of incomplete phases.
6. Owner adds server-only ACADYRA_AVATARS_ENABLED=1 in Production only and
   redeploys the reviewed main commit. Verify real browser photo CRUD and
   cross-account separation with approved test accounts, physical mobile/desktop,
   theme and keyboard. Check logs and usage, without exposing photo bytes.
7. Record actual deployment and migration IDs and final acceptance. Rollback:
   remove/disable flag and redeploy verified build, or roll back to the verified
   previous production deployment; retain existing private photos and policies.
   No implicit deletion of files, buckets, account records, or migration history.

No additional database tables/columns, new grants, storage service-role app key,
or production data changes. This PR is preflight documentation and a reviewable
candidate only. Hosted activation remains blocked until approval and release gates.
