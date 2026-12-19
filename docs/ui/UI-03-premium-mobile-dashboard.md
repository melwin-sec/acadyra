# UI-03 — Premium Mobile Dashboard

**Phase:** UI-03. **Branch:** `feat/ui-03-premium-mobile-dashboard`. **Base:** `develop` at `38b320d092f9344ec1b38039e58552d5e972f0ec`.

## Goal

Provide a premium, genuinely mobile-first student dashboard using **only existing student-specific data and the existing attendance engine**. No DB/RPC/API/auth/attendance formula changes. No new dependencies or client-side requests.

## What changed

- `src/app/app/student-dashboard.tsx`: retains all the original Supabase reads, filters, pagination, completeness guards, overlap checks, baseline reads, and `summarizeDashboard()` call. Replaces inline presentation-only markup with a typed server-rendered `DashboardOverview`.
- `src/components/app/dashboard/dashboard-overview.tsx`: pure presentational functions for personalized welcome, daily marking hero, metric cards, today’s schedule, target priorities, subject progress cards, archived read-only links, and complete-data warnings.
- `src/app/app/dashboard.css`: responsive mobile-first grid, theme-token surfaces, a compact daily marking ring, native accessible `<progress>`, status treatments, focus-friendly links, phone breakpoints, and reduced-motion fallback.
- `src/app/app/layout.tsx`: only imports the new dashboard stylesheet; does not modify security boundaries or the UI-02 nav.
- `src/components/app/dashboard/dashboard-overview.test.ts`: pure SSR regression tests with synthetic summaries.
- `database/foundation-v2/browser-auth-smoke.py`: adds authenticated dashboard horizontal-overflow assertions at eight viewports with synthetic student accounts; existing auth, attendance, timetable and post-expiry assertions remain unchanged.

## Data and truthfulness contract

The hero displays **planned entries marked / planned entries**, not academic attendance. Its ring is a purely visual representation of the existing `markedPlanned` and `planned.length`. When no schedule exists or the date is a holiday, it shows an explicit empty/holiday state, never `0/0`, `100%` or a fabricated result.

Below-target and unmeasured counts, per-subject percentages, subject-level labels, recovery units, baseline overlaps, exact daily outcomes and archival links come directly from existing `summarizeDashboard()` data.

Keep `Attendance dashboard`, `Attendance priorities`, `Active academic subjects`, `Welcome, <name>` and the precise saved/empty/error text exposed to current browser regression tests. Do not claim a combined overall attendance percentage.

The dashboard is **read-only**. The primary CTA links to the existing `/app/attendance?date=<current-date>` page, not to a new mutation. No new API call is introduced.

## Mobile layout rules

- 320–599px: one-column content; two compact metric cards; prominent daily marking action; single-column subject cards; keep the UI-02 five-tab dock.
- 600–767px: comfortable card spacing and two-column subject summaries.
- 768–1023px: side-by-side daily schedule and priorities with tablet UI-02 bottom dock.
- 1024px+: adapt the layout alongside the UI-02 sidebar.
- 1240px+: three subject cards per row, with constrained content width.

Actual automated browser viewport assertions: **320, 360, 375, 390, 430, 768, 1024 and 1440 CSS pixels**. These are not a substitute for manual Android Chrome/iOS Safari screenshots, orientation, 200% zoom or touch testing.

## Failure, empty and special states

- Unknown/incomplete data: original error and reload action, no partial totals.
- Active subject with no counted attendance: `Not started`, not `0%`.
- No planned schedule: never imply that attendance is fully marked.
- Holiday: show holiday, preserve manual attendance access.
- Exact present/absent/cancelled/late/excused matches: preserve source status labels.
- Baseline overlap: existing role=alert warning remains present and prominent.
- Below target: show original subject target and exact recovery units.
- Archived history: read-only links to the existing `history` route.
- Long names, course codes and narrow viewports: wrap gracefully with no sideways scroll.

## Acceptance gates

- [ ] GitHub CI lint, typecheck, test suite and production build.
- [ ] Isolated native Supabase and complete browser smoke tests, including new eight-width responsive test.
- [ ] Cross-viewport checks for overflow, keyboard focus and bottom-nav action clearance.
- [ ] Verify dashboard numbers match original `summarizeDashboard()` without invented aggregate metrics.
- [ ] Audit changed paths; no protected `src/lib/**`, `src/app/app/**/actions.ts`, `supabase/**`, `prisma/**`, SQL, RLS, API or auth edits.
- [ ] Manual real-device visual acceptance: Android Chrome, iOS Safari, safe-area, theme switching, rotation, 200% zoom and screen-reader checks.
- [ ] A reviewer confirms screenshots and exact rendered layouts before merging to `develop`.
- [ ] Separate production approval before any deployment.

**No production systems were changed.** Keep PR draft until these gates are satisfied.
