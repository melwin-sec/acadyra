# UXP-12 · Responsive, theme and accessibility refinement

**Branch:** `feat/ux-12-accessibility`
**Base:** `32123b915e5083466a5695c31821e235770fc82a`
**Status:** merged in [PR #148](https://github.com/melwin-sec/acadyra/pull/148) at `b3058bf6595e703d4acadf0034e26ec88e67e034`. All six checks independently verified successful on final head `cfc60d8ff8f87ee42ff93dc522cff2d67e7a6106`. Full manual acceptance gate remains open.

## Source inspection and decisions

- Persistent header/dock: add focus scroll margins on controls, including safe-area clearance; do not hide navigation during field focus. For short landscape viewports the existing dock is already in flow; make the header in flow too.
- Navigation: allow header/account wrapping and mark the existing current-page label with an underline as a non-color cue. Preserve routes, order, active markers, accessible names and sign-out.
- Public surfaces: flexible minimum widths and wrapping for brand, actions and footer links; explicit focus for header links including the 404 surface and public-main skip targets.
- Existing semantic light/dark palette and theme persistence unchanged. Preserve reduced-motion and forced-colors rules, including system focus colors.
- Four source-contract regression tests added. No claim that source assertions establish WCAG compliance.

## Evidence matrix

| Gate | Evidence / disposition |
| --- | --- |
| Protected paths and form semantics | Only CSS, tests and phase docs changed; CI preservation required. |
| 320/360/375/390/430/768/1024/1440 and 844×390 | Existing disposable browser smoke checks overflow; final CI pending. Full per-route/theme matrix not independently executed. |
| Light/dark/system | Existing token tests and smoke remain enabled; live system and storage behavior need manual verification. |
| Focus, keyboard, skip/fragment, keyboard-open Save | Source refinements and existing smoke retained; manual keyboard/focus visibility remains unverified. |
| 200% zoom, forced colors, reduced motion | Styles reviewed; actual browser/device evidence pending. |
| Axe and screen readers | Not executed; blocking manual acceptance evidence pending. |
| Real Android/iOS devices, screenshots | Not available; pending product-owner or authorized local QA. |
| Performance | No measurements; UXP-13 must establish repeated comparable results. |

The chat connector cannot access the Windows design kit, installed Next.js docs, local npm or authenticated browser. No production data or infrastructure accessed. Do not weaken existing tests or change protected database smoke scripts. The product owner must obtain outstanding manual evidence before final release approval; a green CI alone does not close this gate. No automatic merge/deployment. Stop before UXP-13.
