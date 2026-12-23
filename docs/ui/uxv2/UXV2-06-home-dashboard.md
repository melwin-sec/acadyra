# UXV2-06 Home dashboard

Base: `25950cd262efd3e2c18f0d041101d45845cc46b2`. PR #160 merged with all six checks successful. Merged onboarding implementation does not close its interaction or visual acceptance gaps.

Approved mixed scope on `feat/dashboard-v2-06-home`: presentation plus `database/foundation-v2/browser-auth-smoke.py`. The preservation workflow classifies this branch as non-UI-only; its protected-source parity step does not execute. Independent diff inspection permits only that browser test under `src/lib`, `src/app/api`, `supabase`, `prisma`, `database` and `data`. Authentication actions, dependencies and workflows are unchanged.

Home presents Attendance, Timetable and Subjects, with one personalized heading and the existing India date. Canonical marking counts, baseline warnings, effective schedule outcomes, unmeasured counts and below-target warnings remain. Subjects summarizes the active count and semester; archived attendance links remain in a disclosure. Optional timetable setup appears only after complete queries confirm an empty week. Failures retain the existing unavailable state. Owner filters, pagination and calculations are unchanged.

The browser test moves individual percentages and the configured 85% recovery assertion to existing Attendance summaries, retains the incorrect aggregate check, and verifies three Home overviews. Enrollment and cross-student subject-code checks now visit Subjects. Destination headings/URLs are awaited. Archive, rollover, authentication and theme assertions remain.

Local npm ci, schema validation, Prisma generation, Next route generation, typecheck and lint passed. Unit tests: 427 passed, two existing skips. npm reported zero vulnerabilities and existing ESLint support/Prisma install-script warnings. Build and final CI results are recorded in the PR. Docker is unavailable: authenticated local browser execution, actual screenshots, the requested viewport/theme/zoom/keyboard/device matrix and visual approval remain unverified. No mockups are presented as evidence. Prior UAT and UXV2-05 interaction blockers remain open. No merge or deployment approval is implied.
