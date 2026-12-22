# UXP-04 · Premium authentication and onboarding entry

**Branch:** `feat/ux-04-entry`
**Base:** `develop` at `639939945aa9e644c5ee3063c1009fcc593cd70b`
**Pull request:** [#136](https://github.com/melwin-sec/acadyra/pull/136) · merged into `develop` as `d1932b0a0f17f2491b2e0d99d1acd9a428558b01`
**Scope:** presentation-only refinement of the existing `/app` entry, authentication and onboarding states. No new provider, route, data field, catalogue option or authentication workflow was introduced.

## Implementation

The entry page now has a responsive welcome-and-form composition, clearer headings and instructions, UXP-01 surface, typography, field and button roles, and consistent light/dark token use. The academic setup screen separates the profile step from the semester and subject-choice step. Existing fixed subjects and verified alternatives remain sourced from the existing catalogue; alternative selects remain required and blank until explicitly chosen.

The shared entry submit control uses React form status to disable a submitting action, expose `aria-busy`, and announce its existing action with a pending label. It adds no authentication or submission logic. Confirmation, recovery, password update and provider-specific messages keep their existing routes and outcomes while explaining the existing next step. Suspense retains its status fallback.

## Protected behavior preserved

- Provider availability and hosted Google-only policy, callback verification, confirmation and recovery behavior, session handling and redirects.
- Existing server actions and their invocation; no authentication or authorization implementation was changed.
- Form names, hidden `branch` and `semester` values, required field constraints, catalogue query, approved semester list, compulsory subjects and group choices.
- No alternative subject is selected by default; no new course, institution, branch or semester choice was added.
- No protected student navigation is introduced on the entry/setup screen.
- No database, migration, RLS, API, production data, environment, dependency, infrastructure or CI configuration changed.

## Files changed

| File | Reason |
| --- | --- |
| `src/app/app/page.tsx` | Refine the existing entry and setup state presentation while retaining its data and action flow. |
| `src/app/app/entry.css` | Responsive composition, UXP token surfaces, readable controls, focus, reduced-motion and forced-colour rules. |
| `src/app/app/entry-submit-button.tsx` | Presentation-only pending state for existing server-action forms. |
| `src/app/app/entry-presentation.test.ts` | Scoped assertions for submit semantics and key responsive/accessibility CSS contracts. |
| `docs/ui/premium/implementation-progress.md` | Record verified prerequisite merges and UXP-04 progress. |
| `docs/ui/premium/UXP-02-application-shell.md` | Correct the stale PR #131 open status using GitHub merge metadata. |
| `docs/ui/premium/UXP-03-public-landing.md` | Record the verified #132 merge and separate #133 security remediation. |
| `docs/ui/premium/UXP-04-entry.md` | This phase record. |

## Verification

Local validation passed:

| Check | Result |
| --- | --- |
| `npm run db:generate` and `npm run db:validate` | Passed. |
| `npx --no-install next typegen` and `npm run typecheck` | Passed. |
| `npm run lint` | Passed. |
| Focused auth-policy, auth-action and entry presentation tests | 29 passed. |
| Full `npm test` | 63 files passed, 2 skipped; 389 passed, 2 skipped. The skips are existing disposable-PostgreSQL tests. |
| Existing brand TSX test | 1 file passed; 3 passed. Run separately because default Vitest discovery excludes `.test.tsx`. |
| `npm run build` | Passed; Next generated 18/18 static pages. |
| `npm audit --audit-level=high` | Passed; zero vulnerabilities. |
| `git diff --check` | Passed. |

The first PR run passed five of six required checks; the native local Supabase/auth smoke identified horizontal overflow in the authenticated dashboard at 1024px. The new entry grid had also been applied to the already-active student workspace. The follow-up confines that grid to sign-in and incomplete setup, restores the existing active-dashboard container, and scopes full-width button sizing to premium entry controls. The rerun passed all six required checks, including the native Supabase/auth browser smoke and the dashboard responsive check. PR #136 was merged into `develop` as `d1932b0a0f17f2491b2e0d99d1acd9a428558b01` on 22 December 2026.

After the correction, local typecheck, lint, the full Vitest suite (389 passed, 2 skipped), production build, and `git diff --check` passed. The repository's native authenticated browser smoke runs in the isolated CI Supabase environment with synthetic accounts. No production account or database was accessed. The protected-source comparison remains limited to the eight files listed above; no protected backend, authentication, catalogue, dependency, infrastructure or CI files are changed.

## Known limitations

Docker and the Supabase CLI are unavailable locally, and no local environment file or authorized disposable stack is present. Therefore no authenticated local route verification, before/after screenshot, axe scan, 320–1440px browser matrix, 200% zoom, mobile-keyboard, real-device or screen-reader result is claimed. CSS responsiveness, theme tokens, focus, reduced motion and forced-colour contracts have targeted automated checks, but they are not a substitute for browser or assistive-technology review.
