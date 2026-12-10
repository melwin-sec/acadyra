# V1 — Google-only authentication

Hosted and hosted-development ACADYRA expose one Google entry point for registration and sign-in. The existing explicit ACADYRA_GOOGLE_AUTH=1 opt-in remains mandatory. No email SMTP is required for this flow. If Google is not configured, the UI fails closed. Old /login and /signup URLs temporarily redirect to /app; local synthetic tests can still use /app?mode=register and the other email modes.

Email/password actions and confirm/recovery callback exchanges are permitted only when previewConfig resolves the disposable local Supabase stack. Hosted email modes no longer render forms or email notices. This is an application-level restriction, not a change to the hosted Supabase Auth API; provider settings are a separate owner-approved operation.

The same Google OAuth/PKCE validation, fixed callback, verified user, RLS, account UUID, profiles and attendance are retained. Existing authenticated sessions remain valid under current checks. No database changes, identity creation/linking scripts, account deletions, registration-hook modifications, or deployment are part of this PR. Google-specific callback failures use a fixed safe message, not raw provider errors.

## Release gates

- Review existing Auth users and identities in the authorized dashboard, without exporting personal data. If any email-only user exists, confirm a supported path to the same account UUID using verified Google identity before releasing. Supabase automatic identity linking can link matching verified email addresses, but do not assume a different Google email will preserve the account. Do not create duplicates or manually rewrite ownership.
- Keep the Before User Created hook and allowlist intact. Current signup settings remain unchanged. If admitting a new student later, explicitly authorize the registration through the existing access procedure.
- Confirm hosted and hosted-development ACADYRA_GOOGLE_AUTH=1 and existing redirect allowlists. No change required if already working.
- Only after owner approval consider disabling email at the hosted provider level, after verifying no account lockout. Do not disable email confirmation to bypass the issue.
- Run typecheck, lint, unit and full disposable CI. Verify Google sign-in with the existing approved account on loopback and confirm existing academic data. Verify old URLs and absence of email controls; do not create real accounts during tests. Verify a denied new account separately only with approval.
- No release, merge, hosted settings or Vercel deployment without explicit approval.
