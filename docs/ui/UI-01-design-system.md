# UI-01 — ACADYRA Premium Design System & Mobile-First Architecture

**Status:** Foundation implementation; visual/browser acceptance pending.  
**Base:** `develop` at `2641b382a72c15e76f38b29fcc59f8aade81622a`.  
**Scope:** Presentation only. This milestone must not change authorization, Supabase queries, database migrations, RPC parameters, server actions, or attendance calculations.

## 1. Product principles

1. **Mobile first.** Students primarily use phones; optimize 320–430 CSS-pixel viewports before extending to tablets/desktops.
2. **Accurate before decorative.** Display only existing source-backed metrics. Do not add invented overall attendance, predictions, or save states.
3. **Fast and restrained.** No heavy animation, background video or runtime icon frameworks just for aesthetics.
4. **Accessible by default.** Keyboard focus, reduced motion, readable contrast, readable form feedback, and 44 CSS-pixel touch targets.
5. **Preserve student records.** UI work must never make writes without the existing confirmation and action contracts.

## 2. Design tokens

The shared CSS token source is `src/app/globals.css`. The native student workspace uses `src/app/app/workspace.css`.

| Role | Light | Dark |
| --- | --- | --- |
| App background | `#f7f9fe` | `#0b1120` |
| Surface | `#ffffff` | `#151f32` |
| Surface muted | `#eef2fb` | `#202d44` |
| Text | `#111b30` | `#f6f8ff` |
| Text secondary | `#52617a` | `#bdc9db` |
| Border | `#dce4f1` | `#33445f` |
| Indigo action | `#4f46e5` | `#a5b4fc` |
| Card radius | 18px | 18px |
| Button radius | 12px | 12px |
| Minimum button/input height | 44px | 44px |

Use `--background`, `--surface`, `--foreground`, `--foreground-muted`, `--border`, `--brand-indigo`, and `--on-brand` rather than hardcoding brand colours in new components. Additional `--radius-*`, `--shadow-*`, `--tap-min`, `--page-inline`, and `--motion-*` tokens support consistent composition.

Theme preference remains the existing light/dark/system mechanism. Do **not** change cookie/session logic for theme customization.

## 3. Responsive strategy

| CSS viewport | Layout contract |
| --- | --- |
| 320–374px | No sideways overflow; readable two-column metrics where appropriate; forms single column; compact labels |
| 375–479px | Large phone; comfortable cards, 44px tap targets, wrapped controls |
| 480–767px | Landscape/wide mobile; adaptive controls |
| 768–1023px | Tablet; two-column dashboard panels |
| 1024–1439px | Laptop; spacious grid without overlong reading lines |
| 1440px+ | Max-width constrained content; never stretch indefinitely |

**UI-02 navigation target:** persistent, safe-area-aware bottom navigation on mobile and a sidebar on desktop. UI-01 keeps the existing functional navigation and prepares styles; do not ship an unfinished fixed bottom bar without appropriate page padding, keyboard, and form accessibility checks.

## 4. Component architecture for future UI milestones

- **Primitives:** Button, Card, Badge, PageHeader; keep HTML semantics and existing props.
- **Shared shell:** app header, active navigation, theme control and responsive container. Change route presentation only, not route guards or server actions.
- **Student data views:** attendance summaries, subject rows and daily schedule cards should receive existing data/view-models and not create new queries.
- **Forms:** retain native `<form action={...}>` signatures, names, confirmation checkboxes, action targets, and validated error messages.
- **Feedback:** never show a success state before the existing server action confirms persistence.
- **Charts:** use accessible text and tables alongside graphics; avoid misleading overall aggregates unless business logic is separately approved.

## 5. Protected file boundaries

No changes in UI-01 to:
- `supabase/**`, `prisma/**`, `database/**`;
- `src/lib/**`, `src/proxy.ts`, `src/app/api/**`;
- `src/app/app/**/actions.ts`, `src/app/app/actions.ts`, `src/app/app/callback/**`;
- authentication/session code or attendance mathematics.

Existing combined server/presentation page components may be touched in later UI milestones only with a reviewed diff demonstrating zero changes to data access, control flow, or mutations.

## 6. UI-01 implementation

- Expanded light/dark CSS tokens, sizing, shadows, focus and reduced-motion behavior.
- Updated native workspace spacing, cards, input treatments, mobile navigation wrapping and touch targets.
- No package additions, no database changes, no auth or attendance changes, no deployment.

## 7. Acceptance checklist

- [ ] Git diff contains presentation CSS and UI documentation only.
- [ ] `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` pass using a safe disposable build environment.
- [ ] Manually inspect the active `/app` workspace at 320, 360, 375, 390, 430, 768, 1024 and 1440 CSS px.
- [ ] Confirm no unintended horizontal scroll at 200% text zoom and default zoom.
- [ ] Validate light, dark and OS appearance themes including contrast.
- [ ] Validate focused form controls, keyboard navigation, skip link and reduced motion.
- [ ] Confirm attendance marking, cancellation, baselines, corrections, timetable saves, choices, onboarding and sign-out are unchanged.
- [ ] Confirm no action, query, RLS, schema, calculation, or payload files changed.
- [ ] Review screenshots on Android Chrome and iOS Safari before promoting to `develop`.

## 8. Next planned task

**UI-02:** Mobile bottom navigation + desktop sidebar + shared responsive shell, including safe-area insets, keyboard-safe layouts and real-device visual acceptance. Keep all existing action and data contracts intact.
