# AUTH-07 — Hosted Google authentication acceptance (2026-12-10)

Scope: fresh hosted ACADYRA project; localhost on 127.0.0.1:3000; integrated develop 42c03cfe8a5dea64f81de640b02f48488bc96e5b. AUTH-04 recorded migration synchronized by merged PR #66. Both PR workflows and post-merge application CI passed.

Evidence (no test email, user UUID, tokens or personal profile fields recorded here):
- User screenshots demonstrated signup-disabled rejection, an enabled Before User Created Postgres hook and rejection of an unapproved Google identity with the hook's registration-denied message.
- Approved Google OAuth completed, returned to /app?notice=google, and reached authenticated profile creation. Read-only hosted SQL confirmed exactly one email-confirmed approved Google user, one matching Google identity, one session owned by that account and no unauthorized users.
- The owner saved the profile via the UI. Read-only SQL now confirms exactly one profile belonging to that same Auth user, one owned session, zero student semesters and zero attendance records. The inactive-catalogue message is the expected next state. Authenticated profile persistence is verified, not a blanket certificate for all REST/RPC operations.
- Owner explicitly confirms global signup disabled, logout and Google repeat login successful. These managed settings and browser steps were owner-confirmed, not independently observed by an automated browser.
- The temporary registration allowlist entry was disabled after successful registration; zero enabled entries verified. Registration hook and private permission controls remained intact after closure. All 12 application/private tables have RLS; zero active curriculum mappings. Existing account and session preserved.
- Hosted security advisor now reports one warning: auth_leaked_password_protection. Address/review before public release (do not relax password checks or assume the warning is fixed). 
- Outstanding: real hosted session-expiry/refresh, independent second-account RLS test, broader authenticated REST/RPC acceptance, full migration-chain replay and production UI/security/performance acceptance. Disposable native tests are green but do not replace hosted acceptance.
- UI defect: callback route returns error=callback when readCallback rejects a Google provider error lacking a code; page displays an email-link error. Follow-up should use fixed safe Google-specific messages for known Google intent, retain strict PKCE/host/session validation, avoid raw provider text/token logging and test invalid/multiple intents. Do not change auth controls to hide the error.
- No further hosted writes, account creation, catalogue publication or deployment in AUTH-07 verification. Keep signup closed and zero enabled allowlist entries. No new migration required for this documentation.

Core Google authentication and profile acceptance: PASS with the above outstanding release checks. CAT-01 may proceed as read-only review; no authority to publish.
