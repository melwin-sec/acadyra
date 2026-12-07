# Development

CI uses Node 22 and npm with the committed lockfile. Install dependencies with `npm ci`, then `npm run db:generate`. Use a disposable local PostgreSQL database and an authorized local/test Supabase Auth project for interactive authentication. `DATABASE_URL` is the application connection and `MIGRATION_DATABASE_URL` is the migration connection; configure them independently without committing secrets. The placeholders in `.env.example` are not a safe local migration target. See [local database safety](local-test-database.md) and [CI foundation](ci-foundation.md).

Use the guarded `npm run db:migrate:status` and `npm run db:migrate:deploy` only after independently checking the intended local database. `npm run db:seed:cse` is a dry run; `npm run db:seed:cse:apply` writes and may publish a CSE revision, so use it only on the intended disposable `acadyra_test` database after reviewing its report. Never use raw migration commands to bypass the guard.

For local validation run `npm run db:validate`, `npm run lint`, `npx --no-install next typegen`, `npm run typecheck`, `npm test`, and `npm run build`. CI additionally executes PostgreSQL invariants, seed repeatability, `npm audit --audit-level=high`, and a redacted Git history secret scan. Database invariants modify test data within the disposable environment; never point them at shared or live databases.

Use `npm run dev` for local development. Diagnose authentication using safe server-side error categories, never session tokens; check runtime and migration datasource targets separately when schema errors occur. Do not print connection URLs or `.env` contents.

Lifecycle: requirement → repository inspection → implementation plan → isolated branch → changes → local tests → security validation → commit → push → CI → review → human approval → merge. Use `develop` for integration and `main` for production, subject to the repository's actual protection rules. Follow conventional commit prefixes already used, such as `fix:` and `docs:`. PRs should state scope, risk, test evidence, dependencies and remaining issues. Never merge, deploy or migrate production without explicit approval.

ChatGPT Project supports strategy and independent review; Codex carries out implementation and local checks; GitHub is the source history; Actions runs automated checks; the product owner decides business matters, sensitive permissions and releases.

Use [PRODUCT.md](PRODUCT.md), [ATTENDANCE-LOGIC.md](ATTENDANCE-LOGIC.md) and [GAP-ANALYSIS.md](GAP-ANALYSIS.md) for v1 scope and evidence. Keep actual records and hypothetical predictions separate. Independent GitHub review and explicit human approval precede merge; unit tests do not replace browser or security testing.
