# UXV2-01 — Minimal design system
Base 48e7bc1b35c8f4534e001f5f81e8363e324260c4; branch feat/ux-v2-01-design-system. Candidate, not visual acceptance.
## Changes
Refine existing ux tokens rather than create a parallel system. Spacing: section 16–24px (was 24–40), card padding 14–20px (was 16–24); radii control/card/panel/hero 10/14/16/18px; replace elevated multi-layer visual weight with subtle single shadow. Page title 24–32px, section title 20px, card title 17px, body 16px; preserve readable text sizes and 44px minimum native targets. Remove decorative gradient from shared highlighted card only. Existing page-specific CSS may override these values; later phases adopt the refined roles. Add opt-in stack/list-row/content/icon and icon-button styles for subsequent page work; these are not yet mounted and callers must provide native semantic elements and accessible names. Keep approved palette, brand assets, identity, focus, reduced motion, forced colours, native form attributes and state semantics unchanged. No new dependency, route, query, auth or data change.
## Review sample
For owner review on local candidate: compare existing Home, entry and subject cards at 390 and 1440px in light/dark, check reduced spacing, readable headings, visible focus and save targets. New row styles will be adopted by page phases. Do not claim all repetitive content removed: shell/footer changes belong to 02 and content restructuring to subsequent phases.
## Verification
Two source contract tests added to existing premium tests; existing actual palette contrast and primitive SSR tests retained. Local Next installed docs, npm and browser unavailable through GitHub connector; CSS-only changes avoid new Next APIs. CI and actual owner visual review outstanding. No screenshots or measured improvement claimed. Prior UAT gates remain. No merge/deploy; stop before 02.

## Merge record
PR #152 merged at 1979723750f14699b3cf2076a802431f685b3ffa; all six checks verified on final head 2f06c0188b4ecf80d3f8acfffaf22bd4b5eec135. Visual evidence not supplied; owner requested continuation.
