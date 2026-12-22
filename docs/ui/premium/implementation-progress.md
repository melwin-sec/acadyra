# UXP progress register

**Baseline** · 21 December 2026 · `origin/develop` · `f8c71041634e18b0cbe00168cb6312670fa881c7`

The [roadmap](master-implementation-roadmap.md) defines dependencies, branches and completion evidence. The [audit](UXP-00-baseline-audit.md) and [verification record](verification-and-acceptance-criteria.md) preserve the original UXP-00 baseline and measurements.

**UXP-01** · `feat/ux-01-design-system` · merged as `cef2593e084b094ce0d19028615f94a1eb93a86f`. See the [component guide and validation evidence](UXP-01-design-system.md).

**UXP-02** · `feat/ux-02-shell` · merged in [PR #131](https://github.com/melwin-sec/acadyra/pull/131) as `4e9ae5cb9d310e6e10f6f8eca078e86aca86a794`. See the [application-shell implementation and verification record](UXP-02-application-shell.md). All six required CI checks passed. UXP-02-specific fragment, visual, zoom and assistive-technology limitations remain documented.

**UXP-03** · `feat/ux-03-public` · implementation commit `6223f18bde11d062147261683a159df24dc8f449` in open [PR #132](https://github.com/melwin-sec/acadyra/pull/132). See the [public landing evidence](UXP-03-public-landing.md). Five required CI checks passed; the dependency audit failed on a transitive Prisma/mysql2 advisory. Dependency manifests and lockfile are unchanged from `develop`; resolve the dependency finding in a separate reviewed change before merging.

| Phase | State | Evidence or next gate |
| --- | --- | --- |
| 00 · Analysis | Merged in [#127](https://github.com/melwin-sec/acadyra/pull/127) | Ten reference images reviewed, seven documents, 70 local captures, 24 axe scans. |
| 01 · Design system | Merged in [#129](https://github.com/melwin-sec/acadyra/pull/129) · `cef2593e084b094ce0d19028615f94a1eb93a86f` | Six required CI checks passed. Isolated preview passed; authenticated routes, real devices and screen readers remain uncertified. |
| 02 · Shell | PR [#131](https://github.com/melwin-sec/acadyra/pull/131) open · six required CI checks passed | Implementation commit `0f60255fb4cee160a3ea6c88e5e91041ab02ef43`. Existing disposable-auth browser smoke passed in CI. The UXP-02-specific fragment and full visual/accessibility matrix remain outstanding; see [UXP-02 evidence](UXP-02-application-shell.md). |
| 03 · Public | PR [#132](https://github.com/melwin-sec/acadyra/pull/132) open; merge blocked by dependency audit | Premium landing, shared header, grouped footer and reading surfaces. Five of six required CI checks passed. Review the transitive Prisma/mysql2 advisory separately; do not weaken the scanner. See [UXP-03 evidence](UXP-03-public-landing.md). |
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

UXP-02 merged in PR #131 at `4e9ae5cb9d310e6e10f6f8eca078e86aca86a794`, the UXP-03 baseline. UXP-03 public checks leave the recorded authenticated workspace limitations outstanding; its security audit failure is unrelated to the UI diff and needs an approved dependency remediation before merge.

| Review point | Follow-up and evidence required |
| --- | --- |
| Baseline coverage | Default Vitest discovery omits TSX. Retain the separate brand run and review discovery in a separately authorized testing change. No test settings changed here. |
| UXP-02 | Code and SSR regressions cover the direct Settings destination, Home/Dashboard naming, one current-page marker, archive encoding and the Insights fragment. Existing authenticated workspace smoke passed in CI with disposable synthetic accounts. UXP-02-specific fragment focus/Back/empty-state behavior, keyboard, screen-reader and full visual evidence remain outstanding. |
| UXP-03 | Recheck the linked tagline on all four information pages. Discuss live system-theme updates on public pages before expanding the workspace subscription. |
| UXP-05 through 09 | Use recorded evidence and real targets only. Defer overall scores, new trend data, date-wise leave planning and unsupported features to separate product decisions. |
| UXP-10 | Review the password link against provider availability without changing auth policy. |
| UXP-11 through 14 | Retest 404 semantics and theme. Obtain authorized authenticated captures, real-device and screen-reader evidence and repeated performance measurements. |

For each subsequent review record the branch, base/head SHAs, PR link, reviewed paths, device and test evidence, open defects, reviewer disposition and eventual merge SHA. Keep the original baseline intact. CI alone does not authorize release.
