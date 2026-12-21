# UXP progress register

**Baseline** · 21 December 2026 · `origin/develop` · `f8c71041634e18b0cbe00168cb6312670fa881c7`

UXP-00 is the only active phase. The [roadmap](master-implementation-roadmap.md) defines dependencies, branches and completion evidence. Open the [audit](UXP-00-baseline-audit.md) for source mapping and [verification record](verification-and-acceptance-criteria.md) for measured results. Live checks and human review belong to the PR for `docs/uxp-00-design-audit`.

| Phase | State | Evidence or next gate |
| --- | --- | --- |
| 00 · Analysis | Prepared for review | Ten reference images reviewed, seven documents, 70 local captures, 24 axe scans. Confirm PR checks and review findings. |
| 01 · Design system | Not started | Await 00 review and merge, then review opt-in tokens and primitive samples. |
| 02 · Shell | Not started | Dock, Settings locator, anchor, archive and focus parity |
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
| UXP-02 | Validate the direct Settings link and Home/Dashboard naming with existing smoke checks and assistive technology. Prove same-document navigation preserves an open draft. |
| UXP-03 | Recheck the linked tagline on all four information pages. Discuss live system-theme updates on public pages before expanding the workspace subscription. |
| UXP-05 through 09 | Use recorded evidence and real targets only. Defer overall scores, new trend data, date-wise leave planning and unsupported features to separate product decisions. |
| UXP-10 | Review the password link against provider availability without changing auth policy. |
| UXP-11 through 14 | Retest 404 semantics and theme. Obtain authorized authenticated captures, real-device and screen-reader evidence and repeated performance measurements. |

For each subsequent review record the branch, base/head SHAs, PR link, reviewed paths, device and test evidence, open defects, reviewer disposition and eventual merge SHA. Keep the original baseline intact. CI alone does not authorize release.
