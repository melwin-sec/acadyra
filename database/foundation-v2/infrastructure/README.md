# FR-12A — Production infrastructure preparation (no hosted actions)

Stacked on FR-11 PR #49 at 55017606ad76fb65e8e7806f7f6dbe7cfd5e0bcd. FR-11 is a local integration candidate; its exact-head foundation acceptance must pass and any corrections must be carried forward before merging this stack. This directory is deliberately offline preparation, not active migrations or deployment automation. The existing preview gate and legacy runtime remain unchanged.

## Target design

| Environment | Supabase | Application | Data |
|---|---|---|---|
| Local | unlinked disposable CLI | loopback foundation preview | synthetic only |
| Staging (proposed) | separate new project | separate protected app origin | synthetic or authorized sanitized migration rehearsal |
| Production candidate (proposed) | distinct new project | approved production origin | verified migrated records only |
| Legacy | existing project | current main deployment | preserved, no writes by FR-12A |

Separate staging and production are an intentional isolation recommendation, not a purchase or provisioning decision. Project owners must approve organization, region, plans/costs, data residency, retention, access, SMTP provider, and origins. No target has been created. Project references and origins remain null in target-plan.example.json. The existing legacy reference is a non-secret denylist identifier.

## Offline checks (no network, no credentials in plan)

Run from repository root with Python 3.11+:

    python -m unittest discover -s database/foundation-v2/infrastructure -p 'test_*.py' -v
    python database/foundation-v2/infrastructure/check_plan.py database/foundation-v2/infrastructure/target-plan.example.json

The example passes structure validation while reporting every unresolved gate. Adding --require-configured returns 2 if targets or gate attestations are missing; invalid input returns 1. Passing that check is NOT an authorization or evidence of actual hosted readiness. Store a filled-out plan privately outside the repository and record independently verified evidence and approval for every gate. Do not put keys, credentials, URLs with passwords or student data in the plan.

candidate.env.example documents proposed future runtime names (not read by existing application code). Configure them in a separate private shell environment only after authorization; do not source into the existing production app or copy to current Vercel variables. With a privately populated plan, run:

    python database/foundation-v2/infrastructure/check_environment.py /path/to/private-target-plan.json

The validator compares declared environment, project reference and exact origins, rejects local preview variables and rejects non-publishable key formats. It does not verify that a key belongs to a project, that a URL resolves, or that hosted settings match. The proposed name and key-format contract must be reviewed before implementing a hosted runtime. Never expose a secret key, service role, database password or installer credentials to the browser. There is intentionally no candidate database URL or management token field and no apply/provision option.

## Installation sequence — future authorized isolated target only

1. Verify FR-03 encrypted production backup and restore drill, fresh legacy inventory, FR-11 acceptance and catalogue evidence. Do not run existing local seed/migration scripts against hosted databases.
2. Obtain approval to provision the separate target; independently check the target ref, connection identity, new/empty public schema, PostgreSQL version/extensions, role creation and managed Auth grant feasibility. Stop on any mismatch. Do not attempt to become supabase_admin or bypass managed role restrictions on hosted Supabase.
3. Review the versioned candidate scripts bootstrap.sql, writer-role.sql, writer-auth-grants.sql, operations.sql, in that order. The current Auth-owner installation prerequisite is only established on disposable local Supabase. If the hosted owner cannot grant the precise auth.uid permissions, stop and design a reviewed alternative; do not broaden grants.
4. Establish a formal hosted migration method and ledger in a separately reviewed phase. The current candidate scripts are not active Supabase migrations. Do not run them directly against the legacy or any populated DB. Do not run auth-fixture.sql, native-fixture.sql, tests.sql, operations-tests.sql, cse-test-publish.sql or synthetic seed commands on hosted targets.
5. Verify all eleven tables, RLS, policies, RPC ownership, grants and exposure. assert-security.sql is read-only, catalog-only structural checking wired into the two disposable CI database jobs. Its coverage does not replace hosted security advisors or real JWT/PostgREST permission checks. It does not verify actual platform-level exposed schemas.
6. Review Data API public schema only; keep foundation_private and auth unexposed. Verify no unexpected views, Realtime publications, unsafe storage permissions, default grants or elevated membership. Run hosted security/performance advisors and record dispositions when authorized.
7. Configure exact HTTPS application origins and callback allowlist after hosted routing is designed and reviewed; no wildcard redirects, confirmed email required, anonymous disabled, approved custom SMTP, appropriate Auth rate limits/session settings, and verified email/password recovery flows. Local preview callbacks are not production callbacks. Do not relax the local-only runtime gate here.
8. Approve protected staging application/deployment, separate environment variables, scoped credentials, verified project/keys, security tests, data retention, monitoring and rollback procedures. Current vercel.json remains main-only. Staged releases and deployment checks require a separately authorized configuration change.
9. Before FR-13 migration or live cutover: verify backups, authoritative catalogue publication, data mapping, migration reconciliation and staging acceptance; approve exact release and rollback. No live cutover or retirement actions in FR-12A.

## Validation and stacked branches

PR checks originally matched only develop/main. Both workflows now also target feat/fr-* PR bases; push deployment behavior remains unchanged. CI uses no hosted credentials and existing disposable fixtures. The added checks include offline target-policy/variable unit tests, expected blocked-template exit, main-only Vercel configuration assertion and read-only structural SQL checks. Full existing application/native/browser acceptance remains required. Verify the actual exact-head run; if GitHub does not schedule a newly changed workflow for a stacked PR, use an explicitly reviewed workflow dispatch or retarget after its parent merges, not a fabricated green result. No workflow deploy job is added.

Keep all parent branches until children are merged or safely retargeted. Before merging, merge FR-11 into develop only after acceptance, retarget this PR to develop (especially after squash/rebase), reconcile any parent changes and run checks on the new exact head. No merging into main or production cutover without separate explicit approval.

References reviewed: Supabase production checklist (https://supabase.com/docs/guides/deployment/going-into-prod), production security checklist (https://supabase.com/docs/guides/security/production-checklist), managing environments (https://supabase.com/docs/guides/deployment/managing-environments), redirect URLs (https://supabase.com/docs/guides/auth/redirect-urls), Vercel git configuration (https://vercel.com/docs/project-configuration/git-configuration) and deployment checks (https://vercel.com/docs/deployment-checks). Hosted permissions and capabilities remain unverified.
