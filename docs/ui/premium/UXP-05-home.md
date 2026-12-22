# UXP-05 · Premium home dashboard

**Branch:** `feat/ux-05-home`
**Base:** `develop` at `d1932b0a0f17f2491b2e0d99d1acd9a428558b01`
**Pull request:** [#138](https://github.com/melwin-sec/acadyra/pull/138) · merged into `develop` as `19a26e961f1807560b0ff2ec0a1bf9bd15acfdae`. All six required checks passed.
**Scope:** presentation-only refinement of the existing authenticated student dashboard. No query, calculation, route, schedule rule, academic data or dependency was changed.

## Design and implementation

- The existing greeting gives the verified student name a restrained accent and wrapping space. The displayed semester remains the existing prop; no unsupported programme or institution detail was added.
- The daily marking hero remains the only primary attendance action. Its destination is unchanged. The duplicate date-specific attendance link was removed from the schedule card; its existing Timetable destination remains in the schedule heading.
- Today’s schedule preserves existing period ranges and outcome labels for recorded, late, excused, cancelled, baseline-covered, occupied/review and unrecorded entries. It does not infer a live or upcoming class from unavailable timing data.
- Below-target subjects now carry a visible text label as well as color treatment. Their displayed percentage, configured target, level and recovery units still come from the existing dashboard summary and formatter.
- Empty states distinguish zero active subjects from active subjects that have no counted records. Unknown attendance is not replaced with a measured zero.
- Surface, text, spacing, focus and status colors use the UXP-01 semantic tokens in both themes. The hero uses one restrained static accent wash. Cards and lists wrap long names; actions retain at least 44px targets.
- The existing CSS selector widening the authenticated dashboard main area to 76rem remains intact, including the UXP-04 fix for the 1024px desktop viewport. Reduced-motion behavior and forced-colors presentation are scoped to this dashboard.

## Protected behavior and data

`StudentDashboard`, its Supabase reads, completeness checks, pagination and duplicate guards were not edited. The `summarizeDashboard` engine, attendance formatter, thresholds, status classification, period ordering, timetable behavior and archive links were not edited. No new data request, client component, JavaScript dependency, write action or overall attendance metric was added.

SSR regressions assert existing counts, percentages, target/recovery values, status labels, holidays, no-class and no-record states, overlap warnings, the single preserved attendance destination and archive history destination. The same summary inputs continue to produce the same numeric outputs.

## Files changed

| File | Reason |
| --- | --- |
| `src/components/app/dashboard/dashboard-overview.tsx` | Refine the server-rendered greeting, current states and action hierarchy without changing data inputs. |
| `src/app/app/dashboard.css` | Apply UXP-01 tokens, responsive surfaces, readable status treatments, focus, reduced motion and forced-colors rules. Preserve the existing wide authenticated-dashboard shell. |
| `src/components/app/dashboard/dashboard-overview.test.ts` | Add scoped SSR checks for text statuses, empty data, long names and duplicate attendance actions. |
| `docs/ui/premium/UXP-04-entry.md` | Record the verified PR #136 merge and final CI result. |
| `docs/ui/premium/implementation-progress.md` | Record the UXP-04 merge and UXP-05 base/scope. |
| `docs/ui/premium/UXP-05-home.md` | This implementation and verification record. |

No changes were made to `student-dashboard.tsx`, `src/lib/foundation-preview`, API/server actions, schema, RLS, authentication, curriculum, dependencies, workflows or production data.

## Local verification

| Check | Result |
| --- | --- |
| `npm run db:generate` | Passed. |
| `npm run db:validate` | Passed; schema valid. No migration or database was run. |
| `npx --no-install next typegen` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run lint` | Passed. |
| Focused dashboard SSR tests | Passed: 1 file, 10 tests. |
| Full `npm test` | Passed: 63 files and 393 tests; 2 existing guarded PostgreSQL integration tests skipped. |
| Existing brand TSX SSR tests | Passed separately: 1 file, 3 tests. The default Vitest include does not discover `.test.tsx`. |
| `npm run build` | Passed; Next generated 18/18 static pages. |
| `npm audit --audit-level=high` | Passed; zero vulnerabilities. |
| `git diff --check` | Passed. |

## Responsive, accessibility and performance evidence

The authenticated CI smoke passed with synthetic accounts on PR #138. It checked the dashboard at 320, 360, 375, 390, 430, 768, 1024 and 1440px, verified no horizontal overflow, and switched the dashboard between dark and light themes. The 1024px dashboard overflow regression from the UXP-04 handover is included. This is browser evidence from CI, not a local manual visual review or screenshot comparison.

No local `.env`/`.env.local`, Docker or Supabase CLI is available, so no authenticated local dashboard could be rendered. No before/after screenshots, local viewport measurements, axe scan, 200% zoom run, real-device or screen-reader result is claimed. The approved image kit is outside the repository; its files could be listed but direct image reads were denied by the host policy. The committed reference analysis and page-gap specification were used for the design decisions, and the repository’s approved brand assets were left unchanged.

The component remains server-rendered and adds no client JavaScript, network requests or dependency. No browser timing or bundle comparison was available; no performance improvement is claimed.

## CI and review

PR #138 is open against `develop`: <https://github.com/melwin-sec/acadyra/pull/138>. On initial pushed head `4124e3435f0f0810d91b3ba5240581810c98cddc`, all six required checks passed:

| Required check | Result |
| --- | --- |
| Quality and build | Passed. |
| Dependency and secret checks | Passed. |
| PostgreSQL invariants and catalogue | Passed. |
| Native local Supabase and types | Passed, including authenticated browser smoke with disposable synthetic data. |
| Schema | Passed. |
| UI preservation | Passed. |

The final pushed PR head `ec79e43fa89a7c70db0b6e9e69cf36f8848ba35a` passed all six checks, and PR #138 was subsequently merged at `19a26e961f1807560b0ff2ec0a1bf9bd15acfdae`. CI does not certify the full visual, zoom, axe, assistive-technology or real-device matrix.
