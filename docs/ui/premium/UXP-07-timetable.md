# UXP-07 · Premium timetable

**Branch:** `feat/ux-07-timetable`
**Base:** `develop` at `2cf07196547263621def10f2a0aa684e43b29e6c`
**Pull request:** [#141](https://github.com/melwin-sec/acadyra/pull/141) · merged into `develop` at `7e2581e489ae13e1ef45374862843c22c90df6ec`. Final head `610764c303ba26c45da48560525d37006edddbb0`; six checks reported passed, three workflow groups independently verified successful.
**Scope:** presentation-only timetable updates. No scheduling rules, server actions, database objects, query behavior, action payloads or dependencies are intentionally changed.

## Approved reference

Reviewed the approved timetable design at `C:\Development\acadyra-design-kit\UI_UX_Designs\04_Timetable.png` and the existing ACADYRA brand kit. The implementation uses the approved direction as visual guidance while retaining the actual supported seven-day schedule and current timetable capabilities. Illustrative reference data and unsupported dashboard features were not copied.

## Implementation

- Made the weekly editor, saved effective daily schedule, date-specific exceptions and read-only archives distinct parts of the page.
- Added clear date-state labels and copy that differentiates the saved recurring schedule from an unsaved weekly draft.
- Displayed subject codes and saved period timings where available; periods without configured timings remain explicitly unspecified.
- Preserved seven-day scheduling, including weekends and empty days, and added accessible jump-link names.
- Added save-pending feedback through the existing form submission state. Existing save action and payload fields remain in use.
- Reworked timetable-scoped presentation styles for responsive cards, day links, controls, focus indicators, reduced motion and forced colors.
- Added focused server-rendered tests for day targets, weekend/empty states, periods, timings, subject codes and draft/save messaging.

## Scope and parity

Changed files:

- `src/app/app/timetable/page.tsx`
- `src/app/app/timetable/weekly-editor.tsx`
- `src/app/app/timetable/timetable.css`
- `src/app/app/timetable/weekly-editor.test.ts`
- `docs/ui/premium/UXP-06-attendance.md` (corrected merged PR and CI record)
- `docs/ui/premium/implementation-progress.md`
- `docs/ui/premium/UXP-07-timetable.md`

The page continues to use the existing date validation, schedule derivation, query results, exception forms, archive navigation and server actions. The weekly form retains `semester_id`, `view_date`, `entries`, `expected_ids` and `confirm_empty`. The protected timetable logic and actions are not modified. No database or dependency changes are in scope.

## Verification

Local results from Node 26.15.1 on Windows:

| Check | Result |
| --- | --- |
| Focused timetable presentation and scheduling tests | Passed: 9 tests in 2 files. |
| Full Vitest suite | Passed: 399 tests; 2 existing disposable-PostgreSQL tests skipped by their environment guard. |
| ESLint | Passed. |
| Next route type generation | Passed. |
| TypeScript typecheck | Passed, including after route type generation and Prisma generation. |
| Prisma schema validation | Passed; schema is unchanged. |
| Prisma client generation and production build | Passed; Next.js compiled and generated all 18 static pages/routes. |
| Dependency audit | Passed: 0 vulnerabilities. |
| `git diff --check` | Passed. |
| Protected source review | No changes to timetable actions/calculation, API, database, Supabase, dependency manifests or workflows. The protected-path diff is empty. |

The focused tests verify all seven day-jump targets, weekends, empty days, multi-period labels, supplied and unspecified times, subject codes, the saved-versus-draft message, and existing form fields. Existing scheduling unit tests also pass.

All six required GitHub checks passed on implementation head `0c50648`:

| Required check | Result |
| --- | --- |
| Quality and build | Passed. |
| Dependency and secret checks | Passed. |
| PostgreSQL invariants and catalogue | Passed. |
| Native local Supabase and types | Passed, including authenticated timetable save/edit/discard, timing, exceptions, archive and student-isolation smoke. |
| Schema | Passed. |
| UI preservation | Passed; protected-path parity is unchanged. |

No authenticated local timetable session, disposable local Supabase account, browser captures, screenshot comparison, axe run, manual keyboard/zoom check or real-device evidence was available locally. CI authenticated smoke confirmed the existing timetable workflows and mobile reflow assertion, but does not cover the full requested viewport/theme/zoom/accessibility matrix. Those checks are not claimed as passed.

## Known limitations

Full viewport/theme screenshot review, real-device checks, manual keyboard and zoom checks, axe and assistive-technology review require an authenticated test environment and are not certified by the focused SSR tests. Scheduling parity is supported by leaving the protected calculation and action modules unchanged and CI exercises existing workflows with synthetic accounts; this is not a substitute for exhaustive timetable cases. Local Node 26.15.1 differs from CI's configured Node 22.
