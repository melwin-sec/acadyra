# DB-03 — Hosted migration synchronization and connection review

Date: 2026-12-09. Target: ACADYRA Supabase project `nlhxpjqnydtypwszycsa`. No hosted mutation, Auth configuration change, deployment, test account or catalogue publication was performed in DB-03.

## Authoritative hosted history

- Migration: `supabase/migrations/20261209144012_acadyra_db02_foundation_v2_inactive_cse.sql`
- Name: `acadyra_db02_foundation_v2_inactive_cse`
- SHA-256: `e634db8d6a4a5d6574e9d1b1b90931423c4d45d0c4a07a373dd0d3ae2276a089`
- 272839 UTF-8 bytes, retrieved from the existing hosted migration history and verified byte-for-byte after committing to GitHub.
- The migration is historical evidence for this target, already applied. Do not run it again, reset the hosted database, or combine it with the incompatible untracked 20261209044346_foundation_v2.sql on a developer machine. Do not commit that older candidate. Keep it separately for reference if required.
- The local disposable installer ACADYRA_FRESH_INSTALL.sql is a distinct test artifact, not a hosted migration. Do not weaken its loopback guard. Future hosted schema changes must be forward migrations and explicitly approved. Do not execute test-publish or fixture SQL against hosted.

## Live verification

11 application tables, all 11 RLS-enabled; 25 policies; 101 subjects and 107 curriculum mappings, none active; zero active branches, Auth users, profiles or sessions. CSE remains draft. Supabase security advisor returned no findings. All 11 runtime Row type column-name sets and both public RPC signatures match hosted. This is structural parity only; real Auth/PostgREST, cross-student access, full CI and browser acceptance remain outstanding. The UI still deliberately supports S1–S5 only and blocks onboarding while CSE is inactive.

## Auth review (read only)

The app uses server-side Supabase SSR/PKCE, verifies getUser(), rejects unconfirmed/anonymous accounts, and enforces exact configured origin plus project-scoped HttpOnly cookies. Hosted cookies are Secure. Registration requires email confirmation; recovery and confirmation use /app/callback?intent=recovery and /app/callback?intent=confirm respectively. Callback validates intent and code and exchanges the code in the initiating browser. Actual managed Auth provider settings (Site URL, redirect allowlist, email confirmation, signup policy, SMTP, limits, CAPTCHA) and exposed schema configuration were not readable with the available connector; they remain unverified. No changes made. Dashboard URLs:
- https://supabase.com/dashboard/project/nlhxpjqnydtypwszycsa/auth/url-configuration
- https://supabase.com/dashboard/project/nlhxpjqnydtypwszycsa/auth/providers
- https://supabase.com/dashboard/project/nlhxpjqnydtypwszycsa/integrations/data_api/settings

Before testing with approved accounts, confirm the actual intended application HTTPS origin, exact confirmation/recovery callback URLs, email confirmation enabled, anonymous sign-ins disabled, appropriate password policy (app requires 12–128 characters), controlled signup, mail delivery, and no private schema exposure. Do not use wildcard redirects in production. Do not change settings or create users until separately approved.

## Environment preparation

The current native configuration deliberately refuses a hosted database in next dev and requires NODE_ENV=production plus exact HTTPS app origin. Do not mix local preview variables, legacy Prisma URLs, NEXT_PUBLIC_SUPABASE_* or NEXT_PUBLIC_SITE_URL with hosted runtime. The active publishable key is available in the Supabase project Connect/API Keys settings; never use a service-role or secret key. Do not commit .env.local.

For supported disposable local development only, copy into a private ignored .env.local:

    ACADYRA_FOUNDATION_PREVIEW=1
    ACADYRA_FOUNDATION_URL=http://127.0.0.1:54321
    ACADYRA_FOUNDATION_ANON_KEY=<local Supabase publishable or anon key>
    ACADYRA_FOUNDATION_ORIGIN=http://localhost:3000

Run npm ci, npm run dev and open http://localhost:3000/app after starting an independently configured disposable local Supabase instance. No local Supabase was started in DB-03.

Future hosted runtime template, intentionally incomplete; do not activate without approved HTTPS app origin and Auth configuration:

    ACADYRA_NATIVE_RUNTIME=1
    ACADYRA_TARGET_ENVIRONMENT=production
    ACADYRA_TARGET_PROJECT_REF=nlhxpjqnydtypwszycsa
    ACADYRA_TARGET_SUPABASE_URL=https://nlhxpjqnydtypwszycsa.supabase.co
    ACADYRA_TARGET_SUPABASE_PUBLISHABLE_KEY=<active publishable key>
    ACADYRA_TARGET_APP_ORIGIN=<approved HTTPS origin>

A localhost-to-hosted test mode needs a separate reviewed implementation and explicit environment separation (development-only, fixed target, loopback origin, no Vercel, separate cookies, no legacy config), plus tests; do not bypass previewConfig by falsely declaring production or changing existing guards. No Next.js runtime code was changed in this sync.

## Release gates

Review stacked PRs and CI; preserve draft catalogue and resolve academic blockers, implement/review controlled hosted local acceptance, verify managed Auth configuration, test real session and data isolation with approved test accounts, and separately approve publication and deployment. No deploy or merge authorized by this sync.
