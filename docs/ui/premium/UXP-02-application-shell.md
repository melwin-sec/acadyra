# UXP-02 · Premium application shell and navigation

**Branch:** `feat/ux-02-shell`

**Base:** UXP-01 merge `cef2593e084b094ce0d19028615f94a1eb93a86f`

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
| 320–1440px responsive matrix, 200% zoom, keyboard operation and unobscured actions | Not browser-verified in this environment. |
| Authenticated local smoke using a disposable environment | Not run; no authorized disposable local Supabase/auth environment was available. No production data was accessed. |

## Local verification

| Check | Result |
| --- | --- |
| Focused navigation and fragment tests | Passed: 2 files, 10 tests. |
| Complete Vitest suite | Passed: 61 files, 383 tests; 2 existing disposable-PostgreSQL tests skipped. |
| Next route type generation and TypeScript | Passed (`next typegen`, `tsc --noEmit`). |
| ESLint | Passed with no reported output. |
| Prisma schema validation | Passed; no migrations or database were run. |
| Native local Supabase and authenticated smoke | Not run locally: Docker and Supabase CLI are unavailable. The native Supabase CI check is pending PR creation. |
| Production build | Passed with 18/18 static pages generated. |
| Protected-source comparison | Passed against `origin/develop` for `src/lib`, `src/app/api`, `supabase`, `prisma`, `database` and `data`. |
| Dependency/workflow scope | No dependency manifest, lockfile, workflow, schema or protected path changed. |
| `git diff --check` | Passed on the final implementation and documentation diff. |

The production server reported ready on loopback, but both the shell probe and integrated browser could not connect to that loopback address in the sandbox. Therefore no application-route screenshots, visual measurements, axe scans, hydration/console checks or authenticated browser results are claimed. This carries forward the UXP-01 limitation: isolated component evidence is not equivalent to authenticated route verification. No temporary browser harness or generated evidence was added to the repository.

## Review gate

Local implementation checks are complete. Candidate commit, push, PR, required CI, authenticated browser verification, keyboard/screen-reader review, real-device measurements and human review remain outstanding. Do not merge or deploy as part of UXP-02.
