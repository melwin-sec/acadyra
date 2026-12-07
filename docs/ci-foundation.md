# ACADYRA CI foundation (DEV-001)

The CI workflow runs on pull requests targeting `develop` or `main`, pushes to those branches, and manual dispatch where GitHub makes the workflow available. It does not deploy, use production secrets, or modify Supabase.

## Checks

- **Quality and build:** Node 22, locked install, Prisma generation and validation, lint, generated Next.js route types, TypeScript, Vitest, and production compilation.
- **PostgreSQL invariants and catalogue:** PostgreSQL 16 in a disposable Docker container, listening only on runner loopback port 55432. The database is named `acadyra_test` to satisfy the existing catalogue guard. Migrations use the guarded npm command. SQL invariant tests use loopback TCP and fail on SQL errors. The catalogue is dry-run, published, reapplied and compared again to verify idempotency. The database is removed even if a test fails.
- **Dependency and secret checks:** high/critical npm advisory findings fail CI; Gitleaks scans fetched Git history with redaction. A finding must be investigated before merging. Rotate any confirmed exposed credential; deleting a file alone is insufficient.

CI uses only disposable placeholder values. No changes to application code, Prisma schema, migrations, or database safety scripts are included. Action references are pinned to commits; container versions are pinned to tags, not immutable digests. Review image updates as part of maintenance.

## Repository setup after successful validation

1. Enable Actions in repository settings if needed. Check the initial PR run and resolve failures rather than bypassing tests.
2. Configure rulesets/branch protection for `develop` and `main`. Require pull requests and all three successful CI jobs, disallow force pushes and deletions, and avoid unnecessary administrator bypass. Verify names against the actual check runs before enabling requirements.
3. Dependabot version updates target `develop`. GitHub reads its configuration from the default branch (`main`); changes must reach that branch through the normal reviewed release path. Enable Dependabot alerts/security updates in repository settings as appropriate.
4. Keep production migrations and deployments outside this workflow until a separate approved release process exists.

The CI suite is not a browser E2E test, production security assessment, or evidence of live database safety. It must run successfully before it can be treated as a validated quality gate.
