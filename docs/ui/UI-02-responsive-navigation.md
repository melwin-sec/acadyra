# UI-02 — Responsive Application Shell and Navigation

**Status:** Implemented on feature branch; GitHub CI and authenticated mobile browser acceptance required before merge.  
**Base:** `develop` at `fc4a03f6e97dcac356ced8164515102436199bd6` (UI-01 merged).  
**Scope:** UI shell, navigational markup, and CSS only.

## Delivered

- Five workspace destinations: **Home**, **Attendance**, **Timetable**, **Subjects**, **Settings**.
- **Under 1024px:** persistent five-item bottom navigation with icons, active state, `aria-current="page"`, iOS safe-area insets, and body bottom padding so actions and footer remain reachable.
- **1024px and up:** fixed sidebar with brand and destination labels; app header shifts into the remaining content region.
- **Small phones:** adaptive typography, 44+ px touch targets, restrained active background, compact header at 320px.
- **Mobile form stability:** keep the dock stable when users move focus from inputs to Save/Confirm buttons. Reserve content clearance beneath the fixed dock. Do not toggle navigation visibility on input blur, because the dock can reappear under a pending tap.
- **Session utility:** existing sign-out server action remains unchanged; other workspace pages show a separate sign-out action rather than a sixth bottom tab. The dashboard retains its existing sign-out action; UI-03 will reconcile placement during the dashboard redesign.
- **Archive navigation:** preserve the exact existing `?history=<encoded-id>` query on applicable tabs, leaving dashboard/settings without a history parameter.
- **Sign-in/onboarding isolation:** navigation is rendered inside the already protected student pages, never indiscriminately from the shared layout. No changes to authentication or routing guards.
- **No added dependencies.** Icons are accessible inline SVGs (`aria-hidden`) with semantic text labels.

## Architecture

- `src/app/app/layout.tsx`: presentation-only header slots; existing theme switcher, skip link, footer, workspace children remain.
- `src/app/app/workspace-nav.tsx`: static five-route description; server-rendered links and active labels; calls only the previously existing sign-out action.
- `src/app/app/workspace.css`: breakpoint styling, sidebar, dock, account action, keyboard-focus behavior and safe-area spacing.
- `src/lib/**`, `src/app/app/actions.ts`, `src/app/app/**/actions.ts`, `supabase/**`, `prisma/**`, and database SQL unchanged.

## Accessibility and behavior checklist

- [ ] Tab order: keyboard users can reach skip link, theme control, navigation destinations, sign out, page content and forms.
- [ ] Each current location has exactly one `aria-current="page"` in the navigation.
- [ ] Bottom bar has five full-text labeled destinations; icons are decorative.
- [ ] Fixed navigation does not obscure the final Save/Confirm button, labels, toast, history or footer.
- [ ] 320 / 360 / 375 / 390 / 430 / 768 / 1024 / 1440 CSS-pixel widths have no horizontal scrolling.
- [ ] Validate both directions of device orientation and 200% browser text zoom.
- [ ] Verify iOS bottom gesture safe area and Android Chrome browser toolbars.
- [ ] Verify mobile keyboard focus on attendance date, correction notes and settings fields.
- [ ] Verify focused input → Save button completes an actual settings POST and presents the server-confirmed success state.
- [ ] Test light, dark, OS theme, high contrast and reduced motion.
- [ ] Verify saved attendance, timetable edits, subject selection, archived navigation, account sign-out and Google sign-in flows continue behaving identically.
- [ ] Run lint, typecheck, Vitest, production build and database invariants through GitHub CI.
- [ ] Do not merge until a reviewer confirms actual mobile screenshots and relevant functional regressions.

## Explicit exclusions

No new authentication methods, requests, database writes, attendance calculations, dashboard aggregates, routes, permissions, Supabase environment configuration, dependencies or production deployment.

## Next

**UI-03 — Premium Dashboard Redesign.** Use existing dashboard view models and results. Avoid displaying an invented overall attendance percentage unless it has been separately specified and validated.
