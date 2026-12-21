# UXP progress register

**Baseline** · 21 December 2026 · `origin/develop` · `f8c71041634e18b0cbe00168cb6312670fa881c7`

The [roadmap](master-implementation-roadmap.md) defines dependencies, branches and completion evidence. The [audit](UXP-00-baseline-audit.md) and [verification record](verification-and-acceptance-criteria.md) preserve the original UXP-00 baseline and measurements.

**UXP-01** · `feat/ux-01-design-system` · merged as `cef2593e084b094ce0d19028615f94a1eb93a86f`. See the [component guide and validation evidence](UXP-01-design-system.md).

**UXP-02** · `feat/ux-02-shell` · based on the UXP-01 merge above. See the [application-shell implementation and verification record](UXP-02-application-shell.md). Implementation and available local checks are complete; authenticated route/browser evidence is unavailable in this sandbox. PR and CI remain pending.

| Phase | State | Evidence or next gate |
| --- | --- | --- |
| 00 · Analysis | Merged in [#127](https://github.com/melwin-sec/acadyra/pull/127) | Ten reference images reviewed, seven documents, 70 local captures, 24 axe scans. |
| 01 · Design system | Merged in [#129](https://github.com/melwin-sec/acadyra/pull/129) · `cef2593e084b094ce0d19028615f94a1eb93a86f` | Six required CI checks passed. Isolated preview passed; authenticated routes, real devices and screen readers remain uncertified. |
| 02 · Shell | Implemented and locally validated; PR pending | See [UXP-02 evidence](UXP-02-application-shell.md). Browser route verification and authenticated smoke tests remain unavailable; create the PR, then monitor required CI. |
| 03 · Public | Not started | Five public pages, logo label and footer |
| 04 · Entry | Not started | Provider and onboarding scenarios |
| 05 · Home | Not started | Daily progress, schedule and incomplete data |
| 06 · Attendance | Not started | Confirmed outcomes, corrections, baselines and archive |
| 07 · Timetable | Not started | Weekly draft, daily exceptions and restore |
| 08 · Subjects | Not started | Choices, counting preferences and transitions |
| 09 · Insights | Not started | Threshold, recovery and advisory parity |
| 10 · Settings | Not started | Account save and preference persistence |
| 11 · States | Not started | Recovery, feedback and 404 |
| 12 · Refinement | Not started | Real devices, themes, accessibility and zoom |
| 13 · Regression | Not started | Functional, performance and security evidence |
| 14 · Readiness | Not started | Final independent review and release decision |

## Findings to carry forward

| Review point | Follow-up and evidence required |
| --- | --- |
| Baseline coverage | Default Vitest discovery omits TSX. Retain the separate brand run and review discovery in a separately authorized testing change. No test settings changed here. |
| UXP-02 | Code and SSR regressions cover the direct Settings destination, Home/Dashboard naming, one current-page marker, archive encoding and the Insights fragment. Same-document draft preservation follows from the plain fragment link; actual authenticated smoke, keyboard, screen-reader and browser-Back evidence remains outstanding. |
| UXP-03 | Recheck the linked tagline on all four information pages. Discuss live system-theme updates on public pages before expanding the workspace subscription. |
| UXP-05 through 09 | Use recorded evidence and real targets only. Defer overall scores, new trend data, date-wise leave planning and unsupported features to separate product decisions. |
| UXP-10 | Review the password link against provider availability without changing auth policy. |
| UXP-11 through 14 | Retest 404 semantics and theme. Obtain authorized authenticated captures, real-device and screen-reader evidence and repeated performance measurements. |

For each subsequent review record the branch, base/head SHAs, PR link, reviewed paths, device and test evidence, open defects, reviewer disposition and eventual merge SHA. Keep the original baseline intact. CI alone does not authorize release.
