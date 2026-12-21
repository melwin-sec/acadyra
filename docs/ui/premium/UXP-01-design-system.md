# UXP-01 · Premium design-system foundation

**Branch:** `feat/ux-01-design-system`

**Base:** `develop` at `c12cb9f6dcf6fa92ab356f41526b2d7f1868681e`

**Scope:** additive presentation tokens and opt-in `src/components/ui` primitives. No application route or business behavior is redesigned.

## Implementation

`src/app/globals.css` retains the UI-01 and brand identity aliases and adds independent `--ux-*` light and dark roles. The Tailwind aliases, spacing steps, radii, surface elevation, layout containers and typography are defined in the same file. `src/app/premium.css` contains opt-in rules so existing pages and primitives keep their previous rendering unless a `ux-*` class or premium component variant is selected.

The shared UI exports:

- `Button` premium primary, secondary, outline and danger variants. Existing variants, default `type="button"`, caller-selected submit type, disabled state and native attributes remain unchanged.
- `Card` opt-in standard, raised, highlighted, metric and advisory surfaces; existing card defaults and header/content/footer slots remain available.
- `Badge` opt-in semantic colors while retaining its default variants and visible text.
- `Progress` and `Statistic` for supplied, already-calculated values only. Native progress semantics retain a visible fraction, unknown values do not produce a fabricated zero or visual indicator, and no academic status or result is inferred.
- `StatusMessage` for loading, empty, error and success content. Loading and confirmed success use a polite status, errors use an alert, and empty content remains passive. The component adds no fetch, retry, save or placeholder-score behavior.

Premium controls have a 44px minimum target, with a 48px primary button; focus uses a two-tone outline, disabled and pressed states remain distinguishable, and reduced motion and forced-colors styles are included. Premium presentation is intentionally opt-in; route migration and full-page composition belong to later UXP phases.

The existing workspace navigation icon style (rounded outline, `currentColor`, 1.8px stroke) remains the reference. Existing `BrandLogo`, `BrandSymbol` and `AcadyraLogo` components and approved assets remain untouched; no icon package or replacement artwork was added.

## UXP-01 acceptance record

| Requirement | Result |
| --- | --- |
| Preserve approved brand assets and identity tokens | Implemented additively; no asset or existing identity token changed. |
| Semantic light/dark tokens and brand hierarchy | Implemented from the approved specification. |
| Typography, responsive spacing, radii, elevation and surface hierarchy | Added as opt-in roles and CSS utilities. |
| Consistent iconography and existing brand assets | Existing current-color outline icons and approved brand components retained; no artwork changed. |
| Reusable buttons, cards, badges, progress, statistics and state messages | Implemented; existing defaults retained. |
| Focus, target sizing, reduced motion and forced colors | Implemented in scoped CSS. |
| Contrast and rendered component regression | Covered by token contrast tests and browser preview evidence below. |
| Production application behavior and untouched surfaces | No route, form action, navigation, business rule, data or server file changed. Production build passed; the UI-only protected-source comparison was clean. |

## Local verification

The installed Node CLIs were invoked directly because PowerShell blocks the `npm` shim in this sandbox. These are the repository's declared scripts and checks; dependency manifests and lockfiles were not changed.

| Check | Result |
| --- | --- |
| Prisma generate and schema validate | Passed (`prisma generate`, `prisma validate`); no migrations or database were run. |
| Next route type generation and TypeScript | Passed (`next typegen`, `tsc --noEmit`). |
| ESLint | Passed with no reported output. |
| Vitest | 59 files passed, 2 skipped; 373 tests passed, 2 skipped. The skips are existing disposable-PostgreSQL integration guards. |
| Next.js production build | Passed with 18/18 static pages generated. An initial sandbox run could not let Turbopack workers connect over loopback; the completed build ran with the sandbox's authorized access. |
| Protected-source comparison | Passed against `HEAD` for `src/lib`, `src/app/api`, `supabase`, `prisma`, `database` and `data`. |
| `git diff --check` | Passed. |

An isolated Chromium 159 preview used production-compiled CSS and synthetic values. It measured all seven widths (320, 375, 390, 430, 768, 1024 and 1440px), both themes, and both global and workspace-scoped styles (28 layout cases). No horizontal overflow, undersized interactive target, hydration error or browser console error was observed. Twelve axe-core scans (three widths × two themes × two scopes) reported no violations. Rendered text combinations were at least 4.5:1 in the measured sample (minimum 5.59:1); status-message text was at least 5.96:1.

Keyboard activation and an explicit submit interaction passed in the preview; progress values remained textual and unknown values had no indicator. Reduced motion removed transitions and smooth scrolling, forced colors retained visible focus, and 200% zoom/text scaling at 768px did not introduce horizontal overflow.

Automated browser evidence is scoped to the isolated primitive preview; it does not certify authenticated routes, real devices, screen readers or every application surface. Keep generated screenshots and harness files outside Git. Existing pages are intentionally not migrated in this phase.

## Review gate

Merged in [PR #129](https://github.com/melwin-sec/acadyra/pull/129) as `cef2593e084b094ce0d19028615f94a1eb93a86f`. All six required CI checks passed: quality and build, PostgreSQL invariants and catalogue, dependency and secret checks, schema, native local Supabase and types, and UI preservation. The isolated preview evidence above does not certify authenticated routes, real devices or screen readers. No production deployment or production-data access occurred in this phase.
