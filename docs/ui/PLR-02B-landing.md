# PLR-02B: approved landing implementation

Owner approved PLR-02A responsive design. This candidate changes only landing presentation, adds an appearance button sharing the existing preference functions, and migrates the presentation tests. No new dependencies or changes to LandingViewport, session refresh, auth, attendance, database, RLS, manifest, metadata or deployment settings. Non-landing header/footer markup is unchanged. Preserve identity disclosure before CTA (a deliberate adjustment from the standalone concept to retain the existing data-use contract). The actual approved symbol is reused with the mixed-case Acadyra lockup.

The standard desktop/tablet/phone sizes retain a single screen; shorter or inset-constrained devices can scroll naturally. Tests retain native overscroll, safe-area preview parity, legal navigation, cached-route restoration, browser reload, no horizontal overflow, real reachable content and exact CTA destination. Old presentation assertions about four feature rows, icon-only footer and no scrolling at all heights are superseded by the approved design. Account/session/security checks in browser-auth-smoke.py are untouched. Existing appearance preference, temporary fallback and cross-tab event are reused. No custom domain or production deployment in this phase.

Full six-job CI and manual real-device acceptance remain required; do not merge or deploy without owner review.

## Static build correction

The initial CI build rejected a render-time new Date() in the landing footer under Next.js Cache Components. Use the explicitly reviewed 2027 release year instead. This keeps the landing static, avoids a new client island and leaves cache/configuration unchanged. The year must be updated on the next annual release; automatic year rollover is deferred. No other changes to the approved layout.

## Theme colour regression correction

Native CI run 53318223362 (job 165120611884) passed database type parity and public navigation, then failed at the landing CTA exact colour assertion immediately after the appearance toggle. The shared global stylesheet applies a 150 ms background-color transition to hover-capable links. A local Chromium reproduction using the approved HTML and the same transition observed intermediate RGB values immediately after switching and the correct palette after settling. Remove this transition on landing controls only; preserve exact approved theme colours and focus/hover feedback. Add a computed transition-property assertion, an exact computed background-colour assertion and failure diagnostics; retain all original palette and geometry checks. The local prototype reproduces the mechanism, not the complete Next.js application. Full native CI remains the acceptance gate.

## Standard viewport fit correction

Native run 53318946248, job 165122962067, passed palette verification and failed at 390x844: horizontal=True, vertical=False, footer=False, visible=True. Compact vertical whitespace at phone widths and short desktop/tablet windows. Preserve all copy, headline/body sizes, 48px minimum CTA, 44px navigation targets, approved colours, native scroll, safe areas and preview parity. No changes to viewport synchronization, authentication, session, security or database logic. Retain exact single-screen assertions, add the common 768x1024 and 1366x768 sizes to the fit gate, and report section heights if a check fails. Local Chromium checks using a reconstruction of the approved prototype with production-like markup and style overrides passed all 24 viewport/theme combinations for horizontal reflow and all seven standard viewport sizes for single-screen fit; the reconstruction did not reproduce the original 390x844 CI overflow, so full Next.js native CI remains authoritative.
