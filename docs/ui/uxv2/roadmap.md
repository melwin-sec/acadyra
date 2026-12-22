# UXV2 — Implementation roadmap
One reviewed phase/PR at a time. Base latest develop after prerequisite merge. UXV2-00 docs only. Presentation branches feat/ux-v2-NN-topic; protected functional work uses separately approved branch/scope, not a misleading UI-only label. No automatic merge/deploy.
| Phase | Dependency | Scope and acceptance |
|---|---|---|
| 00 | UXP-14 | Requirements, source audit, functional/security design, test gates; docs-only diff. |
| 01 | 00 | Minimal design tokens, typography, spacing, cards, controls; approved assets intact; component light/dark/focus tests and owner sample review. |
| 02 | 01 | Route-aware shell, remove private footer/banner, compact five destinations, interim profile/Settings access, stable transitions; preserve auth and entry; test landmarks, paths and no footer. |
| 03 | 02 | Landing compact hierarchy/preview/footer; links and legal notice preserved; public visual approval. |
| 04 | 03 | Minimal auth; Google and environment-supported email/recovery gates intact; callback/denial tests and entry review. |
| 05 | 04 | Guided onboarding using saved state; optional timetable after semester or defer; reload/back/duplicate/invalid choice tests. |
| 06 | 05 | Exactly three Home overviews; real counts/status, today's effective schedule, subject count; empty and long names, no signout/footer. |
| 07 | 06 | Date-driven Attendance; automatic selected-date reads, draft protection, compact marking/history; preserve existing tools reachable pending 10; atomic save/correction/baseline/archive tests. |
| 08 | 07 | Saved daily/weekly view, editor on demand, timings/exceptions; expected IDs, multi-period lab, weekend, stale/conflict and discard. |
| 09 | 08 | Compact subjects and contextual preferences; separately authorize related-record queries, archive/choice/progression safety. |
| 10 | 09 | Dedicated Insights, shared owned read extraction where needed, move tools atomically, update links/fragment compatibility; parity and no writes. |
| 11 | 10 | Risk and advice compact, reusable selected-subject planner; exact target/null/100% and simulator parity. |
| 12 | 11 | Timetable-based date leave projection; separate functional approval, horizon and assumptions, synthetic fixtures. |
| 13 | 12 | Recorded historical trends; separate read/analytics approval, baseline provenance and accessible chart data. |
| 14 | 13 | Actual Profile and Settings; top-right icon opens profile, gear opens Settings; theme, signout, existing profile/semester actions; anonymous/foreign denial. |
| 15 | 14 | Secure account lifecycle/deletion; separate design, retention, migration/privilege authorization, disposable security tests; no export unless approved. |
| 16 | 15 | User manual, help/legal/support, deletion retention accuracy and public 404. |
| 17 | 16 | Controlled performance and route transitions; measure actual hotspots before optimizing, preserve auth/cache isolation. |
| 18 | 17 | Responsive/theme/accessibility real devices, keyboard, screen readers, zoom; fix verified issues. |
| 19 | 18 | Final regression, design comparison, security/rollback, owner acceptance and independent release decision. |
## Checkpoints
Every phase: inspect AGENTS and relevant source/installed Next docs, establish base/head, scope, tests, protected parity, CI logs; record actual before/after screenshots for major visual phases and owner review before merge. Green CI is necessary, not sufficient. If local/browser unavailable, record blocker and obtain evidence in authorized local environment; do not label phase fully accepted. Do not start successor while prerequisite is unmerged or major visual rejection unresolved. New scope requires approval. No production authorization follows from merge.
