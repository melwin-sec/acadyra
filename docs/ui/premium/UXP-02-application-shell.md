# UXP-02 · Premium application shell and navigation

**Branch:** `feat/ux-02-shell`

**Base:** UXP-01 merge `cef2593e084b094ce0d19028615f94a1eb93a86f`

**Implementation commit:** `0f60255fb4cee160a3ea6c88e5e91041ab02ef43`

**Pull request:** [#131](https://github.com/melwin-sec/acadyra/pull/131), merged into `develop` as `4e9ae5cb9d310e6e10f6f8eca078e86aca86a794`.

**Scope:** responsive authenticated workspace navigation and the Attendance Insights fragment. No protected rendering, sign-out action, attendance calculation, API, database or authentication behavior was changed.

## Implementation

| Area | Result |
| --- | --- |
| Primary navigation | One protected `Student workspace` landmark in the approved order: Home, Attendance, Timetable, Subjects, Insights. Home remains visibly “Home” and keeps the “Dashboard” accessible-name contract. |
| Account access | A direct Settings link with a consistent account glyph is separate from the five primary destinations. The existing sign-out form and action remain separate and unchanged. |
| Current page | Exactly one `aria-current="page"` indicator is rendered for Home, Attendance, Timetable, Subjects or Settings. Insights remains an in-page shortcut; Attendance stays current on that route. |
| Responsive shell | Five equal mobile dock slots use the UXP-01 tokens, safe-area insets, reserved content/scroll clearance and visible labels. Short landscape viewports switch the dock to in-flow navigation. At 1024px the same destination order uses a scrollable 16rem rail with account controls separated. |
| Insights destination | On Attendance the link is the plain `#insights` fragment, preserving the current query, date and draft state. Elsewhere it targets Attendance and places validated archive context before the fragment. The focusable section has a heading, scroll margin, reached-state outline and a truthful no-active-subject message. |
| Motion and contrast modes | Navigation and target styling respect reduced motion and forced-colors preferences; focus indicators remain visible. Light/dark presentation uses the existing UXP tokens and theme mechanism. |
| Protected behavior | Existing route rendering boundaries, history validation, form actions, sign-out, draft state, queries and business logic were preserved. `layout.tsx` did not require a change. |

## Acceptance checklist

| Requirement | Status |
| --- | --- |
| Approved destination order and all real destinations | Implemented; server-rendered link contracts tested. |
| Direct Settings access and existing Dashboard/Settings smoke names | Implemented; markup contracts tested. |
| One current-page indication, including Settings | Implemented; tested across every supported current destination. |
| Archive context, query-before-fragment and same-document link | Implemented; URL construction tested, including encoded archive IDs. |
| Focus transfer, reload and browser Back for the fragment | Implemented with fragment/history event handling; browser runtime verification pending. |
| Empty and failed attendance states | Empty target is rendered for zero eligible subjects. Existing failed-load recovery branches remain outside the successful-view fragment. |
| Mobile safe areas, dock clearance, desktop rail, short-landscape fallback | Implemented in scoped CSS; actual viewport measurements pending. |
| Light/dark, reduced motion, forced colors and visible focus | Scoped CSS implemented; browser and assistive-technology verification pending. |
| 320–1440px responsive matrix, 200% zoom, keyboard operation and unobscured actions | The existing CI smoke checks selected authenticated routes for overflow at its configured widths. The complete UXP-02 matrix, both themes, 200% zoom, focus/action obstruction and fragment navigation were not browser-verified. |
| Existing authenticated local smoke using a disposable environment | Passed in PR CI's `Native local Supabase and types` job, which runs the existing authenticated browser smoke against a disposable Supabase fixture and synthetic accounts. No production data was accessed. UXP-02-specific fragment behavior is not covered by that existing smoke. |

## Local verification

| Check | Result |
| --- | --- |
| Focused navigation and fragment tests | Passed: 2 files, 10 tests. |
| Complete Vitest suite | Passed: 61 files, 383 tests; 2 existing disposable-PostgreSQL tests skipped. |
| Next route type generation and TypeScript | Passed (`next typegen`, `tsc --noEmit`). |
| ESLint | Passed with no reported output. |
| Prisma schema validation | Passed; no migrations or database were run. |
| Native local Supabase, database-type parity and authenticated browser smoke | Passed in PR CI at candidate `0f60255fb4cee160a3ea6c88e5e91041ab02ef43`. Not runnable locally because Docker and Supabase CLI are unavailable. |
| Production build | Passed with 18/18 static pages generated. |
| Protected-source comparison | Passed against `origin/develop` for `src/lib`, `src/app/api`, `supabase`, `prisma`, `database` and `data`. |
| Dependency/workflow scope | No dependency manifest, lockfile, workflow, schema or protected path changed. |
| `git diff --check` | Passed on the final implementation and documentation diff. |

The production server reported ready on loopback, but both the shell probe and integrated browser could not connect to that loopback address in the sandbox. The existing CI smoke provides authenticated route evidence for its tested flows, but does not cover UXP-02 fragment focus/Back/empty behavior or the full visual/accessibility matrix. Therefore no new route screenshots, visual measurements, axe scans, hydration/console checks or screen-reader results are claimed. This carries forward the UXP-01 limitation: isolated component evidence and existing CI smoke are not equivalent to full UXP-02 visual/accessibility certification. No temporary browser harness or generated evidence was added to the repository.

## Review gate

All six required PR CI checks passed, including the existing disposable authenticated smoke. PR #131 was merged into `develop` at `4e9ae5cb9d310e6e10f6f8eca078e86aca86a794`. UXP-02-specific browser verification, keyboard/screen-reader review and real-device measurements remain outstanding; the merge does not certify those checks. No production deployment occurred as part of UXP-02.
