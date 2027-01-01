# PSE-05 — Integrated account audit (candidate)

Baseline: develop 4020fc0. This review is independent of the outstanding Google branding/reauthentication gate. No production or hosted changes.

## Findings addressed

- Personal editor values can survive an accepted discard in retained React Activity routes. Reset controlled values and error visibility on hide; key the server boundary to the verified owner and persisted personal fields. Preserve the draft after a rejected save. Share navigation checks across header Back and ordinary links; block those navigations during save/remove, warn for document unload. Browser same-document back/forward cannot reliably be cancelled by beforeunload; no history monkey-patching. Reset drafts when the route is hidden, and treat a dispatched write as possibly committed even if the document is closed.
- Read-only profile/settings photo states offered no retry after a failed fetch. Add owner-scoped read-only retry, no mutation controls. Make the settings identity row and photo status span the available width.
- Shared account CSS and route CSS used competing specificity and depended on import order. Scope route sizing and spacing explicitly, retain the shared layout and safe areas. Correct academic definition-list structure. Keep page version assertion derived from package.json.

## Regression scope

Existing native browser checks retain synthetic owner isolation, photo upload/remove/reload, attendance preference persistence, sign-out confirmation, light/dark/system, responsive widths, native reload, all workspace pages, and disabled deletion endpoints. Added regression checks cover rejected personal save, accepted/cancelled discard, route re-entry, read-only photo outages, retry and photo persistence across all three account routes, and route-specific photo sizing. Guard unit tests cover hidden changes, confirmation and in-progress mutations.

## Unverified and deferred

CI must execute this exact candidate. No live production/browser/PWA inspection or real student changes. Browser history traversal, actual installed-mobile rendering, and visual accessibility review still require device verification. Account deletion remains disabled; live Google authentication, complete enabled deletion browser workflow, deterministic physical Storage cleanup, hosted credentials, scheduling and monitoring are separate open activation gates. Do not merge develop into main or deploy as part of this PR.
