# Verification and acceptance criteria

## UXP-00 local record · 21 December 2026

Measured the [baseline](UXP-00-baseline-audit.md) on Windows with Node 22.24.0 selected via npm exec to match CI. Used installed dependencies checked with `npm ls --depth=0`. No project install or lockfile change was necessary. Clean CI uses `npm ci --strict-peer-deps` and `npm run db:generate`. The first nested npm invocation could not resolve its launcher. Calling the installed npm CLI explicitly with Node 22 ran the scripts successfully.

| Command | Result |
| --- | --- |
| npm run db:validate | Passed. Local schema validation only. |
| npm run typecheck | Passed, including a second run after local Next typegen. |
| npm run lint | Passed without reported warnings. |
| npm run test | Vitest 5.1.2 passed 338 tests in 57 files. Two tests in two disposable PostgreSQL integration files skipped under their existing guard (account sync and personal attendance). |
| npm run build | Passed. Prisma client generation then Next 16.5.1 Turbopack production build, 18/18 static generation steps. Prisma advertised a major prerelease update. No upgrade attempted. |
| Supplemental Vitest run | All three tests in `src/components/brand/brand-components.test.tsx` passed via startVitest with TSX included in memory. The checked-in `vitest.config.mts` includes src/**/*.test.ts and scripts/**/*.test.mjs only. Do not count these three in the default result. |

The default suite includes dashboard SSR, native attendance and planner tests, auth policy, brand integrity and digital identity. It does not prove browser or database correctness. No migrations, seeding, local database integration or production access were performed. Docker and Supabase CLI were unavailable on PATH, with no configured disposable account. Existing isolated CI jobs remain the database and authenticated smoke evidence source.

## Browser measurements

Production build served with `next start` on loopback only. Used headless Chrome 159.0.8154.113, Playwright Core 1.56.1 installed in a temporary folder, DPR 1, unthrottled Windows viewports. Restricted browser requests to that origin. Used new contexts per width/theme, setting the saved preference opposite the emulated OS before navigation. Captured full pages after load, fonts, image decoding and a 420ms observation interval. No authenticated session or external service was used.

| Surface | Captures | HTTP | FCP range (ms) | LCP observed (ms) | Response start (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| / | 10 | 200 | 188–380 | 188–380 | 11–74 |
| /help | 10 | 200 | 104–156 | 104–156 | 8–24 |
| /contact | 10 | 200 | 76–144 | 76–144 | 7–60 |
| /privacy | 10 | 200 | 76–128 | 76–128 | 7–40 |
| /terms | 10 | 200 | 68–140 | 68–140 | 7–56 |
| /uxp-missing | 10 | 404 | 56–104 | 56–104 | 7–31 |
| /app without configuration | 10 | 503 | 40–84 | 40–84 | 8–21 |

Each row spans 360×800, 390×844, 768×1024, 1024×768 and 1440×900 in light and dark. Files use `<page>-<width>-<preference>.png` with landing for / and app for /app. The 70 captures and metrics.json are local temporary evidence outside Git. The matrix was measured programmatically. Visual spot checks included Home's public landing page at every width and phone samples of each other row.

- Across all 70 loads, document width did not exceed viewport width and the observed sum of layout shifts without recent input was zero. The 50 successful public loads each had one main, one h1, expected root theme and corresponding CSS logo variant. At 360px the information header wraps its CTA. The landing hero stacks at 768px and splits at 1024px. Privacy text wraps through the support address.
- Explicit themes won over OS preference. With storage unset on /, dark OS resolved dark. Switching OS to light left the open page dark until reload. The workspace listener is absent from the public header. The default 404 looked white with dark saved and light OS. Plain 503 responses have no theme controls.
- All four entry/onboarding aliases returned HTTP 307 to /app. Console/network events were limited to 503 for workspace loads or prefetches and 404 for the intentional missing path. No hydration warnings or page exceptions observed. This does not certify sign-in. No local account, session refresh, authenticated views, mutation, or private-page timing was tested.
- Axe-core 4.14.1 ran on the five public pages and 404 at 390 and 1440 in both preferences, 24 scans. Four landing scans reported no violations. All 16 information scans reported a serious label-content-name-mismatch on the ACADYRA home link containing the visible tagline. Review separating the tagline from that link. All four 404 scans reported moderate landmark-one-main and region violations. No scan of the plain 503. In 390px light, first Tab outlined the landing entry link and Help skip link respectively.
- Timings are one sample per condition from Navigation/Paint Timing and buffered PerformanceObserver entries, before axe injection. First and largest paint happened together in this sample. Later pages may benefit from warm assets. Short observation is insufficient for whole-session CLS or INP. No Lighthouse scores, field data, screen reader, real-device or full keyboard sign-off.

## Common gates for implementation PRs

1. **Scope.** Inspect merge base, full diff, actions embedded in pages, URLs, hidden fields, submit types, confirmations, query and auth flow. Run the protected-path comparison from `.github/workflows/ui-preservation.yml` against the reviewed base for src/lib, src/app/api, supabase, prisma, database and data. Additionally review src/proxy.ts, all actions, callbacks, dependencies and workflows. For 00 require changes exclusively in docs/ui/premium. The preservation job returns early on docs branches. Use the matching feat/ux- prefix for implementation.
2. **Regression.** Run local generation, schema validation, lint, Next typegen, typecheck, tests and production build per [development guide](../../DEVELOPMENT.md). Verify exact PR head and results in ci.yml (quality, disposable PostgreSQL, dependencies and secrets), foundation-v2.yml (schema, native local Supabase and types) and ui-preservation.yml. Pending, skipped and unavailable checks are separate outcomes. Never weaken a check to satisfy a locator.
3. **Workflow parity.** In an authorized disposable environment follow `database/foundation-v2/browser-auth-smoke.py`. Verify anonymous denial, two-account isolation, recovery, refresh, sign-out, onboarding and settings saves, plus the [page cases](page-gap-analysis.md). Record equivalent inputs and outcomes for daily marking, corrections, baselines, timetable exceptions, subject replacement, archives and advice. Include 0 counted, exact target, just below, 100% unreachable, late/excused and overlapping cutoff. Observe no mutations during simulation.
4. **Visual review.** Capture before/after at the five baseline widths plus 320, 375, 430, 844×390 and 200% zoom. Test both themes, system changes, storage reload, reduced motion and forced colours. Check Android Chrome and iOS Safari, keyboard-open Save, safe areas, last action and footer. Use synthetic data only, redact evidence and keep private captures out of Git.
5. **Accessibility.** Review landmark and heading outline, first/last focus, skip target, current page, disclosure keyboard, field error association and announcement, named progress and icon-only actions. Check text/graphic contrast and target sizes against the [specification](design-system-specification.md). Run axe plus screen-reader exercises. Track unresolved findings with an owner and disposition.
6. **Performance and review.** Repeat at least three comparable cold loads per key page and record median timings, script/asset transfer, layout shifts and interaction traces. Compare on identical fixtures, browser and throttling. Investigate new requests, double reads and visual instability. Record candidate SHA, environment, checks, evidence and remaining risks in the PR. Require human review before merge and separate release approval.
