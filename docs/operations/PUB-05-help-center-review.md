# PUB-05 — Student Help Center source review and acceptance

Baseline: 33330747a6452b7b81ec978c4cafaeb58d9b583d. PUB-04 PR #285 merged; six PR checks and five post-merge checks passed. Quality job 164651544064: 633 tests passed, two legacy tests skipped.

## Verified guide sources

| Guide | Source |
| --- | --- |
| Google sign-in and setup | src/app/app/page.tsx, actions.ts and setup-session.ts; current CSE KTU 2024 catalogue, available semesters and confirmed choices, optional timetable |
| Navigation and Home | src/app/app/workspace-nav.tsx, student-dashboard.tsx, profile/page.tsx |
| Timetable | src/app/app/timetable/page.tsx and weekly-editor.tsx; weekly save, timings and daily exceptions |
| Attendance and baselines | src/app/app/attendance/page.tsx and mark-editor.tsx; drafts, outcomes, correction/void reasons and counted units |
| Subjects and semester management | src/app/app/subjects/page.tsx and settings/page.tsx; individual targets, counting method, choice replacement, rollover and archive history |
| Insights | src/app/app/insights/page.tsx, date-leave-planner.tsx, smart-planner.tsx; 90-day horizon, calendar coverage and historical trends |
| Profile, photo and appearance | src/app/app/profile/edit/page.tsx, personal-details-form.tsx, profile-avatar-editor.tsx, settings/page.tsx and theme-control.tsx; independent saves, conditional photos, browser preferences |
| Installation | public/manifest.webmanifest; standalone shortcut, browser-dependent installation and native reload; no offline promise |
| Account privacy | src/lib/foundation-preview/account-deletion-intent.ts, src/app/privacy/page.tsx and contact/page.tsx; deletion disabled and hidden, manual request route |

## Scope and verification

- Fourteen guide sections preserve all ten original anchor IDs and the seven existing non-prefetching workspace links. Shared layout, landing page, styles, private application, academic calculations, authentication, database, Google verification file and hosted resources are untouched.
- Four static regression tests assert anchors, source-grounded guidance, current account limitations and no extra private route prefetching. No client-side search, screenshots, ticketing or new runtime features are introduced. Integrated public UI/UX remains PUB-06.
- Installation labels and native refresh depend on the device; actual installed Android/iOS behavior and screen-reader checks require manual acceptance. Verify final help text against the release UI before publication; it describes develop, not necessarily production main.
- CI and final integrated browser verification pending at candidate submission. Do not deploy or merge to main during this phase.
