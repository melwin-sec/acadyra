# DB-04 — Explicit localhost-to-hosted development mode

This mode is for owner-authorized test accounts only, before production launch. It connects to the same real ACADYRA hosted database; separate browser cookies do not separate database records. Stop using it against this target when real students are admitted. No migration, catalogue publication, Auth settings change, account creation or deployment is part of DB-04.

## Start locally

Use the DB-04 branch, a clean reviewed working tree and the existing lockfile. Preserve existing uncommitted work before switching branches. Replace the active native runtime environment section in the private, gitignored .env.local with these five values; keep other .env files and inherited shell variables free of legacy, production, disposable-local and privileged database settings. Never commit an active .env.local.

    ACADYRA_HOSTED_DEV=1
    ACADYRA_DEV_PROJECT_REF=nlhxpjqnydtypwszycsa
    ACADYRA_DEV_SUPABASE_URL=https://nlhxpjqnydtypwszycsa.supabase.co
    ACADYRA_DEV_SUPABASE_PUBLISHABLE_KEY=<active publishable key from the authorized project>
    ACADYRA_DEV_APP_ORIGIN=http://127.0.0.1:3000

Run:

    npm ci
    npm run dev -- --hostname 127.0.0.1 --port 3000

Open http://127.0.0.1:3000/app, not localhost, another port, LAN IP or public tunnel. The exact loopback origin is intentional. The launch command binds the listener; a Host check alone is not a network bind. Do not use plain next dev with its default listener, a proxy, remote access or Vercel. NODE_ENV is supplied by Next.js; do not set it manually.

The mode accepts only the approved project and HTTPS API URL, modern publishable key syntax, explicit opt-in and NODE_ENV=development. CI/Vercel markers, partial or mixed configurations, known legacy/privileged env variables, alternative projects or origins all fail closed. Existing production HTTPS and disposable loopback modes retain their existing guardrails. The separate acadyra-hosted-dev-<ref> HttpOnly, SameSite=Lax cookie namespace (including PKCE storage) uses path /app and non-Secure cookies for HTTP loopback only. Production cookies remain Secure. The existing verified getUser and RPC/RLS ownership checks are unchanged. No secret/service-role keys, database passwords or Prisma connection URLs are needed.

## Auth acceptance gate

Managed Auth settings were not changed or verified in DB-04. Before attempting registration or recovery with an approved test email, review email confirmation, anonymous sign-in disabled, SMTP and signup restrictions, and allow exactly the following local callback URLs in the authorized hosted project (no wildcards; do not overwrite an approved production Site URL):

- http://127.0.0.1:3000/app/callback?intent=confirm
- http://127.0.0.1:3000/app/callback?intent=recovery

See https://supabase.com/docs/guides/auth/redirect-urls and https://supabase.com/dashboard/project/nlhxpjqnydtypwszycsa/auth/url-configuration . Sign in only with approved confirmed test accounts. No account has been created by DB-04. The inactive CSE catalogue intentionally prevents semester creation; do not publish it to work around that block. To return to disposable local or production mode, stop the server, remove all DB-04 variables and use only the appropriate configuration.

## Checks

Five new Vitest cases with negative matrices extend four original configuration cases. Independently, Node v22.16.0 executed 89 offline assertions against the exact committed config.ts (Git blob 76bda68a2d03df6f76d4002dc6f1454d999b11ae). All passed. The full app dependency tree, Next.js runtime, real Auth/PostgREST sessions and full Vitest/typecheck/lint/build were not executed in this environment. Existing CI pull-request filters now include feat/db* to cover the database stack; no test commands are disabled. Run npm test -- src/lib/foundation-preview/config.test.ts, npm run typecheck, npm run lint and npm run build in a clean disposable test configuration; never run database reset or seed scripts against the hosted project. Keep the hosted development variables out of automated tests/builds. CI and real Auth acceptance remain release gates.
