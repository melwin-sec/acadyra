# AUTH-03 — Controlled Google registration review

Status: candidate only. Public signup stays disabled, no hosted permissions or schema changes were applied, no real test account was created. Preserve the inactive catalogue and the eleven existing public tables.

## CI and credential incident

PR #60 run 48329608166 and PR #61 run 48337687167 passed quality/build and PostgreSQL checks, but Gitleaks reported one Git history finding (230 commits scanned on PR #61). Dependency audit passed. The old logs contain only a count, not the rule/path/commit. The revised scanner keeps the same version, full-history scope, redaction and failing exit status; it emits only rule, file, line and commit metadata from a temporary JSON report. No raw report is uploaded or retained. Do not create a broad ignore or rewrite history automatically. Identify the exact finding, rotate/revoke if real, and obtain owner approval for any coordinated history cleanup. If proven synthetic, review narrowly scoped remediation with evidence. A new commit deleting a credential does not remove it from history.

The previously shared Google OAuth client secret is a separate incident; verify replacement and revocation in Google Cloud. Never share the new secret. The .gitignore addition protects future downloaded client credential files but does not remove tracked files or history.

## Registration gate

registration-hook.sql is an unapplied forward-install candidate, not a ready-to-push Supabase migration. Generate a proper migration with the CLI and record it through an authorized installer after disposable tests and approval. It creates one private schema and one RLS-enabled allowlist table (no public table changes) and an invoker function accepting only the documented Before User Created event, Google provider in trusted app_metadata, explicit non-anonymous status and a matching enabled unexpired email. No real address is seeded; empty list denies all. Only supabase_auth_admin gets schema usage, function execute and allowlist SELECT; API roles cannot access it. No definer escalation. Do not expose acadyra_auth_private in the Data API. The hook only controls account creation; existing sessions/identity linking and future account revocation require separate controls. Google identity is not proof of college enrollment. Email/password code remains intact but new password-based account creation is intentionally denied while this test hook is active.

registration-hook-tests.sql uses synthetic addresses, checks privileges/RLS, empty list, positive and negative cases in a rolled-back transaction on CI's disposable PostgreSQL. No fixtures may run on hosted. Live managed Auth event payload, hook dashboard activation, schema grants and Data API exposure still require validation.

## Activation sequence — not performed in this PR

1. Resolve history scanner incident and verify the latest CI.
2. Confirm rotated Google secret, nonce checks enabled, no anonymous sign-in, no manual linking, the exact six redirect URLs and Testing configuration. Google basic scopes can bypass test-user list restriction.
3. Obtain approval to install the reviewed forward migration on the named fresh project; keep signups disabled. Apply through authorized Supabase tooling, verify empty private list, invoker permissions, security advisors and all 11 public RLS tables; keep private schema unexposed.
4. In Authentication > Auth Hooks select Before User Created, Postgres function acadyra_auth_private.before_user_created, save and verify effective config. The connector does not currently expose managed Auth config. If the hook cannot be activated/verified, stop. No public signup setting may be changed before the gate is active.
5. Only with explicit approval, insert a specific authorized test email with a short expiry via the connected database tools; never commit it. Enable Google provider and, if needed for OAuth account creation, the global signup switch only during the gated test window. Do not open ungated public registration. Verify denied unapproved account first (no user/profile created); then authorized account. Test cancellation, replay/wrong browser, refresh/logout, direct API owner isolation, duplicate identity linking, inactive catalogue block. No real student data.
6. Close signup switch after tests, disable test allowlist entries, revoke/remove authorized test accounts only with approval. Remove local redirects and use a separate reviewed production OAuth client before public release. A removed allowlist entry does not revoke an existing account.

## Local startup after approval

Use feat/db06-controlled-auth; preserve local work before switching. Keep the five DB-04 variables, append ACADYRA_GOOGLE_AUTH=1 only after gates pass, and use npm run dev -- --hostname 127.0.0.1 --port 3000. Open http://127.0.0.1:3000/app. Do not use the shared hosted database for automated fixtures or once actual students are admitted. Until approval keep ACADYRA_GOOGLE_AUTH unset and do not attempt Google login.

## Review

PR #61's existing configuration, server action, callback, session and RLS architecture were inspected. AUTH-03 additionally rejects duplicate PKCE method parameters and callback error_code/error_description, adds regression cases, and leaves production guards unchanged. The full new CI suite has not yet completed at authoring; no separate PostgreSQL/Docker/CLI or real browser execution available here. See https://supabase.com/docs/guides/auth/auth-hooks and https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook.
