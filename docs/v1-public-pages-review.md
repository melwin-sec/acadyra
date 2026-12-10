# V1 public information pages — pre-publication review

Source audit: develop 66de8f9, 10 December 2026. This document records code evidence, not a live provider-settings audit or legal-compliance certification.

| Data practice | Source evidence |
| --- | --- |
| Google OAuth and session verification | src/app/app/actions.ts, callback/route.ts, src/lib/foundation-preview/lifecycle.ts and server.ts; no Gmail/Drive/Calendar scope requested by application code |
| Account identity and student data | supabase/migrations/20261209144012_acadyra_db02_foundation_v2_inactive_cse.sql; profiles, student_semesters, student_subjects, timetable, timetable_exceptions, attendance, attendance_baselines, attendance_changes; src/app/app/settings/actions.ts |
| Private registration | supabase/migrations/20261210055401_acadyra_auth04_private_registration_hook.sql; allowlist email, enabled state and expiry, before-user-created hook |
| Browser storage | src/lib/foundation-preview/config.ts, src/lib/supabase/cookies.ts, src/lib/foundation-preview/refresh.ts, src/app/layout.tsx and src/app/app/theme-control.tsx |
| Predictions | src/app/app/attendance/prediction.tsx; client calculations without persistence |
| Service providers | Native runtime configuration uses Supabase; OAuth uses Google; Vercel is the deployment platform (vercel.json). Provider logs and retention settings are not controlled by these static pages. |
| Lifecycle gaps | docs/SECURITY.md explicitly leaves deletion, export, retention and recovery for owner decisions. Profile references auth.users with ON DELETE RESTRICT; deleting an Auth user alone is not a safe deletion workflow. |
| Support | Owner-provided Google branding support mailbox acadyra.support@gmail.com. Mailto only; no server submission, SMTP or new storage. |

Public routes /privacy, /terms, /help and /contact are outside the /app proxy matcher. Shared footer appears on the landing page and student workspace (including the sign-in page). Static pages reuse design tokens and the existing root theme initialization. No changes to database, OAuth callback, permissions, registration hook or dependencies.

## Owner review before publication

- Verify that the operator identification (independent BitGL product), mailbox ownership/monitoring, and statements about no sale or advertising reflect actual operations. Verify provider-side analytics, access to logs, storage locations and retention; source inspection cannot establish all dashboard settings.
- Confirm actual OAuth scopes in Google Cloud Data Access and provider configuration. Google policy: https://developers.google.com/terms/api-services-user-data-policy and https://developers.google.com/identity/protocols/oauth2/policies. Confirm domain ownership/branding requirements separately; static pages do not guarantee approval.
- Approve a real process for support, ownership verification, access/export/correction/deletion, backup retention and escalation before inviting students. No self-service deletion or response-time promise. Review age eligibility and any applicable consent requirements (including for underage students) before opening registration.
- Review policy wording with a qualified legal adviser as appropriate and update the stated revision date if needed. No claim of legal compliance.
- Run typecheck, lint, build and full local browser CI. Check every public route without signing in, links, mobile width, dark theme and authenticated footer. No live tests involving real student data without approval.
- After approved deployment, verify HTTPS public URLs and put them in Google Branding. Registration remains restricted until separately approved and tested.

Deployment is not authorized by this PR. vercel.json disables automatic Git deployments outside main. Do not merge or deploy until owner approval.
