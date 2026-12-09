# Fresh installation — revised ACADYRA release path

Owner direction, 2026-12-09: the old Supabase project has been deleted; no legacy backup, restore or migration is requested; do not create/configure a hosted database yet. This is an owner-reported state, not an independently verified hosted inventory. All new Auth accounts and student records will start fresh. Do not attempt to connect to the deleted project, recover its secrets, or treat its old Vercel environment as functional. Legacy FR-03, FR-13 migration and FR-14 hosted retirement are superseded for this clean-start path, not falsely marked as verified. Their historical code, tests and documents remain for reference. No hosted operation is performed by this PR.

## Revised sequence

1. Finish the pending development PR stack and validate the consolidated develop tree. Keep main separate because it is configured for automatic Vercel production deployment.
2. Prepare the native Supabase application runtime: canonical routing, verified Auth, secure cookies and exact callbacks, native RLS/RPC access, graceful missing-configuration state, removal/isolation of legacy Prisma runtime routes and build dependencies, and production-like end-to-end acceptance. FR-12B moves the native workspace to /app. Hosted mode remains explicitly opt-in and requires an independently approved new project, exact HTTPS origin and publishable key; the old /foundation-preview route is retired. Do not supply a hosted URL to local test variables. The current legacy app must not be connected to the new schema.
3. After explicit approval, create one new Supabase project for initial launch. Select organization, region and plan/costs with owner approval; local disposable Supabase remains the development/test environment. A separate hosted staging project can be considered later; do not purchase one now. Keep the new hosted target private until acceptance.
4. Prepare/review the actual hosted schema installation mechanism and migration history, verify the exact new project reference and empty target, and install only the reviewed native candidate. Verify role creation, managed Auth permissions, RLS, public-only Data API exposure, advisor findings and type parity. Current candidate SQL is not yet a deployable hosted migration set. Stop if managed Auth role grants are unavailable; do not broaden permissions or impersonate a managed owner.
5. Review and publish only approved KTU curriculum/branch/semester content. Current CSE S1–S5 test publication is disposable only; S6–S8 and other branches remain unapproved. Never execute cse-test-publish.sql or local fixture/seed scripts on hosted targets.
6. Configure the approved hosted application origin, publishable key, Auth email confirmation/recovery redirects, SMTP, signup abuse controls and Vercel environment only after runtime integration and authorization. Keep secret/service-role keys out of client code. Validate hosted registration/login, profiles, subject allocation, timetable, attendance, baselines, corrections, history, privacy and error recovery with approved test users. Reconcile or remove test data under separate authorization before accepting real students.
7. Approve and launch a new release. New users sign up; no legacy import or password transfer. Once real student data exists, agree on prospective backup, retention and recovery arrangements. Retire obsolete repository/runtime dependencies and stale Vercel references in a separately reviewed code/configuration change. There is no old database retirement action in this plan.

## Review files

- launch-plan.example.json: one new target, unset references, explicit fresh-start disposition and eight launch-review gates. No legacy backup or import gate.
- candidate.env.example: native runtime variable names; leave all hosted values unset until approval.
- check_launch.py: offline shape/policy validation; rejects deleted legacy project reference, non-HTTPS or mismatched origins, unsafe Auth/API/deployment policies and legacy import mode. A complete shape is not proof of live settings, owner approval or readiness.
- install_manifest.py: hashes the ordered candidate files and read-only checks; distinguishes required installer/Auth owner, excludes fixture/seed publication from installation steps, and labels the draft catalogue separately. This manifest is not an executable migration or authorization.
- assert-empty-install.sql: read-only check of all 11 application tables and auth.users immediately following candidate installation, before seeding. Must be run only on independently verified target by an authorized reviewer. It does not establish project identity or other managed schema contents.
- test_fresh_install.py: regression tests for plan and manifest.

From repository root (offline only):

    python -m unittest discover -s database/foundation-v2/fresh-install -p 'test_*.py' -v
    python database/foundation-v2/fresh-install/install_manifest.py
    python database/foundation-v2/fresh-install/check_launch.py database/foundation-v2/fresh-install/launch-plan.example.json --require-launch-review

The final command intentionally returns 2 because the template is unconfigured and approvals are missing. Invalid input returns 1. CI asserts empty installation in both isolated PostgreSQL and unlinked local Supabase before synthetic fixture insertion; the SQL job also verifies rejection after catalogue population. Prior migration and retirement rehearsal tests remain regression checks only; passing them does not imply legacy data exists or must be imported.

No remote target, cloud credential, deployment action or production write has been introduced. Provider references: https://supabase.com/docs/guides/deployment ; https://supabase.com/docs/guides/deployment/going-into-prod ; https://supabase.com/docs/guides/security/production-checklist ; https://supabase.com/docs/guides/deployment/database-migrations .
