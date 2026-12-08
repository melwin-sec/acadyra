# Restricted early access v0.1

This is a preparation checklist, not authorization to deploy or mutate a production database. The release branch contains the integrated `develop` code and excludes the uncommitted DEV-004 feature work. The documentation branch was separately merged to `main`; review the PR's three-dot diff and retain those documents when merging. `vercel.json` disables automatic deployments from `release/early-access-v0.1`; production-branch deployment remains subject to Vercel project settings and explicit approval.

## Vercel configuration, after approval

1. Connect the repository, select the Next.js preset and repository root, and select Node.js 22.x (CI uses Node 22; Prisma 7 requires Node 22.12 or later in the 22 line). Set the install command to `npm ci --include=dev` so the Prisma CLI dev dependency is available, and the build command to `npm run build`. The build explicitly runs `prisma generate` before Next.js, including when Vercel caches dependencies. Do not run migrations in a build.
2. Set Vercel **Production** variables without printing their values:
   - `DATABASE_URL`: the approved Supabase server-side connection URL; use the appropriate transaction pooler and TLS for serverless traffic. The app's Prisma 7 pg adapter limits each instance's pool to one connection. Confirm connectivity, TLS and transaction-pool compatibility in an isolated staging project first.
   - `NEXT_PUBLIC_SUPABASE_URL`: the intended project URL.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: its publishable key, not a secret/service-role key.
   - `NEXT_PUBLIC_SITE_URL`: the exact canonical HTTPS origin, with no path or credentials. The app uses this fixed origin for signup callbacks and redirects.
3. `MIGRATION_DATABASE_URL` is for local guarded migration/seed commands; it is not required by the build or application runtime and should not be configured as a production migration secret in Vercel. Keep preview variables separate from production and point them to isolated test services. This app's fixed `NEXT_PUBLIC_SITE_URL` means preview confirmation links use the configured origin; verify preview flow with its own stable callback origin rather than assuming arbitrary preview hostnames work.
4. Configure deployment protection **before** making the app reachable. Confirm the actual Vercel plan and permitted invited users, test both production and generated URLs from an unauthenticated browser, and verify that Supabase confirmation callbacks still work through the selected protection. Public signup currently exists; Vercel protection alone is not a guarantee that Supabase Auth or Data API access is restricted.

See [Prisma Vercel build guidance](https://www.prisma.io/docs/orm/v7/more/troubleshooting/nextjs), [Supabase connections](https://supabase.com/docs/guides/database/connecting-to-postgres), and [Vercel deployment protection](https://vercel.com/changelog/protect-production-deployments-for-free-on-every-plan).

## Supabase configuration, after approval

In Auth URL Configuration set the Site URL to the canonical HTTPS origin and allow the exact callback `https://<approved-domain>/auth/callback`. Configure email confirmation and test a PKCE signup and login using approved test accounts. Supabase's built-in email delivery is restricted and is not intended for production; configure approved custom SMTP and verify delivery and rate limits for external testers. See [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) and [SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

Before inviting students, independently review the actual Supabase Data API exposure, table grants and RLS policies for every application table. The repository's Prisma migrations do not establish a complete Supabase RLS/grant policy; server-side ownership checks do not protect a separately exposed Data API. Configure and test least-privilege access, unauthenticated denial and cross-student denial against a separate staging project. Prisma's server connection must have only the required privileges and must remain server-side. Confirm backups, restore, monitoring, account lifecycle and the privacy notice. Never put database passwords or service-role keys in `NEXT_PUBLIC_*` variables.

## Database and CSE catalogue gate

No production migration or seed is authorized by this checklist. The existing migration commands refuse non-local hosts, and the CSE seed additionally requires the local database name `acadyra_test`. **Do not bypass these guards**, including by forwarding a production database through localhost or invoking raw Prisma commands.

1. In a verified disposable local database, rehearse all checked-in migrations, invariant tests, CSE seed dry run and repeatability as in `docs/ci-foundation.md`. Verify the source and distinguish a published transcription from an official or college-offered course.
2. A database owner must independently inspect the intended production project's identity, migration history, schema, existing data and backup/restore readiness without exposing connection strings. Review the exact pending SQL, its impact and a recovery plan.
3. Prepare and independently review a dedicated production migration and catalogue initialization mechanism with explicit target identity checks, least-privilege credentials, idempotency, auditability and a staging rehearsal. Such a production mechanism is **not present in this repository**. Approve its exact executable procedure and the catalogue content before running it; the current local-only seed must not be used against Supabase.
4. After explicit approval, the authorized operator executes the reviewed procedure in a controlled maintenance window, verifies migration history and catalogue state, and performs staging-like two-student ownership and attendance checks before allowing access. Stop on drift, missing prerequisites or unexpected state; do not reset the database.

The checked-in data and migrations alone do not establish that the live Supabase schema or catalogue is ready. The DEV-004 baseline, cancellation and forecasting work is not included in this release.
