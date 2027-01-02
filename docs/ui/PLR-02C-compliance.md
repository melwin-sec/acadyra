# PLR-02C: Professional UI and content compliance

Baseline: develop a035d930e2b21d4dc6bfbf6cfc4456f792b10e27 (merged PR #309, six PR checks and five post-merge jobs passed).

## Scope and decisions

Read-only source review of the active application pages (entry/setup, Home, Attendance, Timetable, Subjects, Insights, Profile/edit, Settings, account-deletion status), public pages (landing, Help, Contact, Privacy, Terms, not-found), error/loading surfaces, shared public/workspace components, and all 18 source stylesheets. Legacy compatibility routes/components were inventoried; no legacy runtime changes are proposed. Review included gradient declarations, control radii, animation declarations, explicit emoji/code-point matches, obsolete/generic copy and em-dash separators. The source review is not a pixel-level or exhaustive semantic certification: rendered layouts, generated or student-authored text, social image assets and real hosted devices require acceptance testing.

| Area | Result / correction |
| --- | --- |
| Approved landing | Keep page, landing CSS section, appearance control, viewport sync, CTA, and landing header/footer branches unchanged. |
| Home | Remove accent gradient from dashboard hero; clarify empty/early-semester copy. |
| Attendance | Replace punctuation separators in headings, empty/archived labels, date guidance, simulation and unconfirmed-save notice; preserve calculations, forms, date selection, recovery and mutation behavior. |
| Timetable | Replace punctuation in heading, holiday, archive and reason labels. |
| Subjects | Replace heading, archive and rollover choice separators; preserve choice values and actions. |
| Insights | Replace heading, archive, historical and planner separators; normalize subject-selector radius without changing selected/focus state. |
| Entry/setup | Replace punctuation in development notices, catalogue/choice labels and persisted-profile step; leave auth/session behavior intact. |
| Profile/edit/Settings | No confirmed design violation in reviewed page source requiring a change; preserve avatar shapes and settings controls. |
| Help/Contact/Privacy/Terms | Remove shared accent gradients, use a specific non-landing tagline and align footer year; preserve legal copy and destinations. |
| Error/loading/deletion-status | No confirmed violation requiring source change; retain security gate. |
| Shared progress | Use a colon in unavailable-state text. |
| Metadata | Remove em-dash from social-image alternative text without modifying assets or domain settings. |

Solid brand accents, informational badges, avatar circles and progress tracks are not action-button pills; they remain unchanged. No fake reviews, metrics, AI badges, cursor effects or generic stock-image additions were identified in the reviewed active page sources; this is not a claim about uninspected assets or generated content. Preserve genuine product metrics and existing reduced-motion safeguards. Missing-value placeholders are not prose punctuation. No changes to database schemas, RLS, server actions, authentication, attendance algorithms, dependencies, workflows or hosted settings.

## Regression migration and gates

Reviewed relevant page/component presentation tests, public and brand tests, browser smoke, public/workspace and constrained navigation benchmarks, hosted benchmark and release-check scripts. Migrate exact visible and accessible headings, rollover labels, holiday/archive messages, and changed copy assertions in the same candidate. Keep URL, identity, cross-user isolation, session denial, persistence, form values, navigation budgets and viewport assertions intact. Add source-level checks for the prohibited gradients, interactive radius and heading contract. The approved landing page and its viewport tests are not edited.

This branch contains presentation plus browser-test expectation migrations; the UI preservation workflow only enforces its full diff gate for specified branch prefixes, so the PLR branch's passing workflow alone is not proof of protected-source parity. Inspect the exact commit diff and confirm that the only changes under database are the two Python presentation-selector migrations. Require all six PR checks and post-merge CI before completion. No merge/deploy authorized here. Full application tests run in GitHub CI; local application build/browser execution not performed in this connector environment.
