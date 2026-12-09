# AUTH-02 — Google OAuth (hosted Supabase, no custom SMTP)

This is an opt-in, server-side PKCE flow for the native runtime. The DB-04 configuration and RLS remain unchanged. No database migration, dependency addition, provider configuration, account creation or deployment was performed. Email/password, confirmation and recovery remain available; default SMTP is restricted to authorized team recipients.

## Google development project

Create a separate Google Cloud development project, configure Google Auth Platform with External audience and Testing status, ACADYRA branding, owner-controlled support/contact addresses. Request only openid, email and profile scopes. Google may exempt basic identity scopes from the Testing test-user restriction; the list is NOT an access-control boundary. Do not enable public signups before an approved registration-control plan. Use a separate production OAuth project and review branding, privacy policy, domain verification and publishing requirements before launch.

Create a Web application OAuth client. Authorized JavaScript origin for development: http://127.0.0.1:3000. Authorized redirect URI (Google to hosted Supabase, even for local application): https://nlhxpjqnydtypwszycsa.supabase.co/auth/v1/callback. Confirm it matches the Google provider dashboard. Store the client ID and secret in the Supabase Google provider settings only; no secret in Git, frontend, logs or chat. Keep nonce check enabled; do not allow unverified email accounts. Do not enable the provider or new signup until security/acceptance gates are reviewed.

## Supabase redirect allowlist

Keep Site URL https://acadyra.vercel.app/ and the four existing confirm/recovery redirects. Add http://127.0.0.1:3000/app/callback?intent=google for controlled development. Before production release, add https://acadyra.vercel.app/app/callback?intent=google. These are Supabase-to-app destinations, NOT Google client redirect URIs. No wildcard redirects. Keep anonymous sign-ins and manual identity linking disabled. Supabase can automatically link verified matching identities; test this intentionally rather than assuming every login creates a new account.

## Application

On this branch, retain the five DB-04 .env.local settings and append ACADYRA_GOOGLE_AUTH=1 only when ready for approved testing. Default is disabled; no Google secret is needed by the application. Start npm run dev -- --hostname 127.0.0.1 --port 3000 and open http://127.0.0.1:3000/app. Google button appears in sign-in and registration views when enabled. The server creates the PKCE verifier through the existing SSR client, validates the Supabase authorization URL and exact callback, exchanges the code and verifies the user (confirmed email, non-anonymous, Google identity). No extra Google API scopes or application provider-token use. Do not treat Google identity as proof of college enrolment. Profiles are created using the existing authenticated owner flow. The inactive catalogue blocks semester creation.

## Acceptance gates

- Resolve inherited PR #60 Git history secret-scanner finding; do not disable scanners.
- Inspect provider settings and explicitly approve limited test-account creation. Since Google basic scopes may bypass Testing allowlists, use a server-side registration gate (e.g. approved Auth Before User Created hook) or another reviewed access control before opening signups to the shared hosted project. This branch does not implement that gate and a UI opt-in is not a provider-side restriction.
- Test with approved accounts in separate browser profiles: successful Google sign-in, denied consent, expired/replayed or wrong-browser code, fixed origin, session refresh/logout, existing account linking, two-account RLS and inactive catalogue. Verify no new academic data; clean up approved test accounts after testing.
- Run full Vitest, typecheck, lint, production build and CI. Three new regression cases cover helper behavior; independently 28 offline assertions passed against byte-matched lifecycle.ts (71b4f57b3ebe5bd9e362fc638e3c49ba66ae3fa3) and config.ts (76bda68a2d03df6f76d4002dc6f1454d999b11ae). Full application and actual OAuth execution remain unverified.

References: https://supabase.com/docs/guides/auth/social-sign-in/auth-google ; https://developers.google.com/identity/protocols/oauth2/production-readiness/overview ; https://developers.google.com/identity/protocols/oauth2/policies .
