# UXV2-04 · Premium authentication redesign

**Branch:** `feat/ux-v2-04-authentication`
**Base:** `origin/develop` at `7f48ff8f29d923ee22a569a84769ea01bf9779bc` after PR #156
**Status:** implementation ready for review

## Scope

The unauthenticated presentation now uses a compact centered layout. Authenticated onboarding keeps its separate setup layout and copy. The page keeps one concise welcome message, the existing environment notice, the provider-gated Google action, local email forms, setup forms, account links and existing feedback states. Privacy, Terms, Help and Contact remain supplied by the shared application layout.

Authenticated Home and onboarding branching remain in `src/app/app/page.tsx`. Authentication actions, provider gates, form names, server actions, callbacks, session handling and database reads were not changed. The existing `EntrySubmitButton` continues to provide pending text, disabled state and `aria-busy`.

## Changed files

- `src/app/app/page.tsx`
- `src/app/app/entry.css`
- `src/app/app/entry-presentation.test.ts`
- `docs/ui/uxv2/progress.md`
- this implementation record

The correction pass removed the duplicate utility navigation, removed repeated ACADYRA branding and added behavior-level tests that distinguish authentication copy from onboarding copy.

The requested UXV2 requirements, architecture, roadmap and acceptance files were present on the verified develop base and were read before implementation.

## Verification

Local checks passed on the implementation branch.

| Check | Result |
|---|---|
| `npm run db:validate` | Passed |
| `npm run db:generate` | Passed |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | 423 passed, 2 existing guarded integration tests skipped |
| `npm run build` | Passed, 18/18 static pages generated |
| Protected backend parity | No diff in `src/lib`, `src/app/api`, `supabase`, `prisma`, `database`, `data`, auth actions or configuration |

The local environment has no disposable Supabase or PostgreSQL service configured. Actual authenticated browser smoke and Google-provider execution remain pending CI or an authorized disposable environment. No production service or data was accessed.

## Accessibility and visual limits

Source-level regressions cover the centered layout, form submit semantics, touch sizing, visible focus, reduced motion and forced colors. A real authenticated route screenshot matrix is unavailable without the disposable authentication environment. The remaining acceptance checks are light, dark and system themes, 320–1440px including landscape, keyboard traversal, 200% zoom, forced colors, reduced motion, axe and actual browser screenshots.

No authentication success state is simulated. No application behavior, database logic, provider configuration or infrastructure was changed.
