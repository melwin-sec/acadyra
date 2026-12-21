# Premium Design System 2.0 — proposal

ACADYRA · Beyond the Classroom. · UXP-00 design decisions for review. No tokens, components or routes have been changed. [Baseline](UXP-00-baseline-audit.md) · [Reference rationale](design-reference-analysis.md)

## Colour roles

Keep Midnight Navy `--identity-navy` #0B1225 and Pure White `--identity-white` #FFFFFF invariant. The following are proposed **opt-in** CSS roles for `src/app/globals.css`, exposed via Tailwind v4 `@theme inline` aliases such as `--color-ux-accent`. Use the existing root and dark data-theme selector. Preserve the UI-01 palette, existing brand/foreground pairings and status semantics while migrating one surface at a time.

| Proposed variable | Light | Midnight dark | Purpose |
| --- | --- | --- | --- |
| --ux-canvas | #F7F9FE | #0B1225 | Behind page content |
| --ux-surface | #FFFFFF | #151F32 | Reading and editing |
| --ux-raised | #EEF2FB | #202D44 | Inset stats, selected group |
| --ux-text | #111B30 | #F6F8FF | Headings, body, values |
| --ux-muted | #52617A | #BDC9DB | Hints, secondary units |
| --ux-rule | #DCE4F1 | #33445F | Decorative separators only |
| --ux-control-edge | #655C80 | #958CAE | Required field outlines |
| --ux-accent | #5832C1 | #B6A1FF | Primary fill, links, charts |
| --ux-accent-hover | #4724A5 | #C9BAFF | Hover and active emphasis |
| --ux-on-accent | #FFFFFF | #0B1225 | Text on action fills |
| --ux-focus | #4724A5 | #C9BAFF | Outer focus ring |
| --ux-success | #166534 | #86EFAC | Confirmed success |
| --ux-warning | #854D0E | #FCD34D | Attention needed |
| --ux-danger | #B91C1C | #FDA4AF | Errors, destructive actions |
| --ux-info | #1D4ED8 | #93C5FD | Neutral guidance |

Calculated sRGB contrast on solid fills, rounded to two decimals, is 7.95:1 and 8.45:1 for primary actions (light then dark). Muted text on raised is 5.59:1 and 8.25:1. Recheck every rendered state, including composited backgrounds. Target at least 4.5:1 for normal text, 3:1 for large text, essential boundaries, graphics and focus. Provide text or shape as a second cue. Leave default status tokens available for older surfaces.

## Scale and surfaces

- Retain the system-backed sans stack. Use rem equivalents of 14/20px for labels, 16/24 for body and inputs, 18/26 for card titles, 22/30 for sections, 28–40/1.15 for page headings and 36–56/1.08 for the landing headline. Use 400 body, 600 controls and 700 display. Cap prose around 65ch. Allow wrapping and user text scaling.
- Tabular lining figures at 24–36px for stats or 36–52px for the single main value. Keep numerator, denominator, period/session units and target visually related. Preserve existing formatter precision. Do not parse displayed percentages to size bars or choose state.
- Use a 4px step with 4/8/12/16/20/24/32/48/64px spacing. Start at 16px phone gutters, 24px tablet and 32px desktop. Use 12–16px row gaps, 16–24px card padding and 24–40px between major sections. Bound work areas near 72rem and reading/forms at 42–48rem within available space.
- Use 12px control, 18px card, 22px panel, 24px hero and pill status radii. Treat a 1px line as grouping, a stronger border as an affordance. Keep rows flat. Suggested panel shadow is 0 8px 24px navy at 7% light or black at 18% dark. Reserve deeper shadows for an actual overlay.
- Limit decorative treatment to a single static radial violet wash per hero (accent at 12% fading to transparent, outside copy) and optional selected-item tint. Keep numbers and CTA fills solid. No looping glow, backdrop-wide blur, image backgrounds, faux charts or shadows as the only boundary. Remove ornament in forced colours. Use currentColor for 20–24px rounded outline icons, about 1.8px stroke. Hide redundant icons from assistive technology.
- Reuse AcadyraLogo, BrandLogo and BrandSymbol. Maintain aspect, default 194×40 and 36×32 sizing where appropriate, approved variants and the [brand minimums](../../branding/brand-guidelines.md). Use auto for theme surfaces, explicit inverse on permanently dark areas and an empty alternative when already named. No artwork, manifest or metadata replacements.

## Component contracts

| Pattern | Behaviour and state treatment |
| --- | --- |
| Actions | Extend Button primary, secondary and outline. Use a real link for navigation, underlined inline links, explicit submit for saves and a text-labelled danger treatment for void/remove. 44×44px minimum interactive target, 48px preferred primary height. Distinguish disabled, pressed, pending and focused. No implied save on selection. |
| Fields | Keep native labels, fieldsets, legends, date/time pickers, bounds, autocomplete, names, hidden inputs and actions. Put helper and error text beside each field and associate it programmatically. Show server feedback separately. Two-tone focus uses a 2px canvas gap plus 2px focus outline, with system Highlight in forced colours. |
| Cards and badges | Reuse Card slots and PageHeader only where their elements fit the heading outline. Name each section. Metric cards have one label, value, unit and next step. Use Badge neutral/info/success/warning/danger with explicit text. Keep selected, saved, academic risk, official status and advisory copy distinct. |
| Progress | Use a labelled native progress element or equivalent textual value. 8px bar or 72–112px decorative ring with a 6–10px stroke. One value per graphic. Keep a visible fraction and target. No ring for unknown denominators. Daily marking uses marked/planned only. |
| Disclosures and dialogs | Prefer details/summary for optional evidence. Keep required warnings and confirmations visible. No new modal needed. If a future task warrants one, use a labelled native dialog with initial focus on a safe choice, contained Tab order, Escape cancellation, focus return, reachable actions and no implicit mutation. |
| Loading | Preserve Suspense and a single busy/status announcement. Optionally match the real block sizes with static, aria-hidden skeletons. Do not render placeholder scores, pretend data, or interactive skeletons. |
| Empty and failure | Distinguish no schedule, holiday, no counted records, no eligible choices, read-only, incomplete load and an uncertain write. Include next action when available. Offer reload for reads and verification before resubmitting. Use alert for urgent failures, polite status for confirmed changes. |
| Motion | Use existing 150ms feedback and 220ms disclosure timing with ease-out, opacity or ≤2px transform. No count-up, auto-scroll on updates, infinite shimmer or rearrangement under a pointer. Reduced motion removes nonessential movement, smooth scrolling and transitions. |

## Navigation and Insights

Use one protected WorkspaceNav with one student navigation landmark. Keep the DOM and route order stable. Do not mount protected links for unauthenticated or incomplete setup states.

| Mobile slot | Visible destination | Target and context |
| --- | --- | --- |
| 1 | Home | /app, no history. Existing link is named Dashboard. Preserve that exact smoke-test contract. |
| 2 | Attendance | /app/attendance, keeping existing archive context |
| 3 | Timetable | /app/timetable, keeping existing archive context |
| 4 | Subjects | /app/subjects, keeping existing archive context |
| 5 | Insights | Proposed /app/attendance#insights, archive query before fragment |
| Account | Settings | /app/settings, no history. Direct account link outside the five-item row, inside Student workspace. |

**UXP-02 minimum change.** Add an always-present, focusable section target around the existing risk and recommendation content in the successful attendance view. Include a heading and truthful empty message if both children return null. Use a plain same-document fragment when already there, retaining date, query and unsaved drafts. From another page keep the existing validated, encoded history when relevant. Use scroll margin for sticky headers. Test fragment landing after streaming, focus transfer, reload and Back. A failed load must instead keep its recovery message accessible.

Attendance remains the current page on that route. Insights is an in-page shortcut. Use a distinct target outline for the reached section and keep exactly one aria-current page indicator. On Settings the current indicator belongs to the account destination. Do not infer the fragment server-side or introduce a theme or location hydration workaround. Defer a truly separate route unless product review requires independent page history. The smallest such alternative would share the existing verified attendance read and advisory view, preserve archive/empty/error boundaries and link back to existing tools. No copied query pipeline, new writes or independent calculation.

**Account and label compatibility.** Use a visible Settings link with account glyph, positioned in protected header space or the sidebar account area, reachable without opening a menu. Keep the existing sign-out form separate. The smoke test finds Settings directly inside Student workspace. It also expects the Dashboard link by that exact name and current Home by visible text. Preserve those contracts and review the Home/Dashboard speech-label discrepancy explicitly. A future label alignment needs coordinated accessibility and regression review. Do not hide extra links for tests.

**Geometry.** Below 1024px use five equal minmax(0,1fr) slots, visible text under icons and a filled shape plus weight for current state. Reserve the measured dock height plus bottom safe inset and spacing in both content padding and scroll clearance. Respect side insets. Wrap long labels, grow the bar and switch to in-flow navigation if zoom or short landscape makes fixed controls obstructive. Never toggle the dock on input blur. Test keyboard-open field → Save and the final footer link. From 1024px keep the 16rem scrollable sidebar and the same order with account controls separated. Measure the content after subtracting the sidebar, especially at 1024px.
