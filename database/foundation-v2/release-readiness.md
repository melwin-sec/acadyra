# FR-11 — Integrated application acceptance and release readiness

Base develop 3a7cbfd; FR-10 PR #47 passed application, isolated SQL, native Auth/Chromium and post-merge application CI. FR-11 remains under the local-only foundation preview. No production routing, database, dependency, schema, grants, or authentication configuration changes.

## Integration
- The verified student's home now shows active-semester actual attendance, measured subjects below target, missing measurements, today's effective planned classes and recorded sessions, subject priorities and archived semester links. The dashboard reads only owned rows through the typed client and existing RLS. It uses the same inclusive baseline and integer target calculations as attendance. Planned classes do not contribute attendance; unmatched occupied periods are flagged for review.
- Shared workspace navigation retains archived semester context between subject, timetable and attendance views. Dashboard returns to the active semester. All private page loaders and writes independently verify the student; visual navigation is not an authorization boundary.
- Scoped styling and existing theme tokens provide system/light/dark appearance and persist the existing browser-local preference. No theme data is sent to the server. Skip link, current-page indicator, focus styles, readable labels, loading announcements, error boundary and 44px controls improve accessibility.
- Dashboard requests fetch narrow columns, use parallel independent reads and deterministic counted pages (20,000-row cap, fail closed on truncation/duplicates). No audit snapshots or notes are read for dashboard metrics. Full attendance history still loads separately. Multiple requests are not a transactional snapshot; reload after concurrent changes. No measured performance benchmark or complete WCAG audit yet.

## Acceptance gate
- Exact-head application quality, lint, typecheck, unit tests, production build, dependency/secret checks.
- Isolated PostgreSQL schema, operations/concurrency and catalogue regressions.
- Disposable native Supabase JWT/RLS, Auth lifecycle, generated types parity.
- Real Chromium journey: confirmation, login, profile, S1 choices, custom subject, preferences, rollover, timetable, baseline, atomic attendance, simulation, corrections, void and history; FR-11 adds dashboard counts/risk, no-data state, dark/light persistence, mobile width, shared navigation, foreign archive denial, signed-out direct page denial.
- Four dashboard calculation tests for totals, exact outcomes, baseline coverage and holidays/extras. Results must be verified from CI logs; tests existing is not a pass.
- Remaining manual acceptance: desktop/mobile visual walkthrough (including all forms and themes), keyboard/screen reader checks, non-Chromium compatibility, realistic data volume performance, recovery/error cases. Two skipped application tests from FR-10 require identification and disposition before release.

## Release gates — not authorized by this PR
1. FR-03 encrypted verified production backup and isolated restore drill; obtain required read-only access without disclosing credentials. Fresh legacy audit/reconciliation and preserve existing account IDs and valid attendance.
2. Official KTU catalogue approval, college-specific choices/counting rules and outstanding S6–S8 pathways. Current CSE S1–S5 publication is disposable test only; no production catalogue activation.
3. FR-12 separate hosted target: authorized project provisioning, RLS/advisors, Auth/callback/SMTP/redirect security, environment isolation, schema/type parity and staging integration. Existing local-only gate must not be casually relaxed; separately design and verify production routing/auth cutover.
4. FR-13 audited migration plan, dry-run mapping/count checks, backup and restore evidence, staging acceptance, explicit approval for production deployment and rollback plan. Validate live accounts and records before switching.
5. FR-14 retire legacy only after verified stability, retention/rollback window and explicit approval.

FR-11 is a local integration candidate, not a production readiness certification. Do not merge until exact-head CI passes and review is complete. No production writes or deployments.
