# UXP-11 · Premium application states

**Branch:** `feat/ux-11-states`
**Base:** `f88e956251951b09c9f31cea08ecc50a0ac1f540`
**Status:** merged in [PR #146](https://github.com/melwin-sec/acadyra/pull/146) at `32123b915e5083466a5695c31821e235770fc82a`. All six checks independently verified successful on final head `6306b62943920b9ef6fb85ab5eec57c99798a066`.

## Scope

Shared static loading presentation for the five existing Suspense fallbacks, with one focusable main and one status announcement. No fictitious progress or timers. Attendance empty messages retain exact wording. Workspace error retains safe uncertain-save guidance, original reset callback and dashboard link, with an explicit non-submit retry. Root not-found uses existing branded public header/footer, main and real recovery links; no proxy or status handling changes. Existing save controls, notices and form behavior remain unchanged. No dedicated state mockups exist; committed design rationale used.

## Verification

Added four SSR/source regression cases for loading, error, 404 landmarks and scoped styling. Local npm, installed Next.js documentation, browser, screenshots, axe, keyboard, offline/retry interactions, zoom, devices and actual HTTP 404/503 status checks unavailable in this chat. Next routing semantics and HTTP status must be verified in CI or an authorized local environment; no HTTP parity claim is made from SSR alone. Existing proxy, queries, server actions, data, dependencies and CI workflows remain unchanged. No deployment or automatic merge. Stop before UXP-12.
