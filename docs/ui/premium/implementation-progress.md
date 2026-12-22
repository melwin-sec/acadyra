# UXP progress register

**Baseline** · 21 December 2026 · `origin/develop` · `f8c71041634e18b0cbe00168cb6312670fa881c7`

The [roadmap](master-implementation-roadmap.md) defines dependencies, branches and completion evidence. The [audit](UXP-00-baseline-audit.md) and [verification record](verification-and-acceptance-criteria.md) preserve the original UXP-00 baseline and measurements.

**UXP-01** · `feat/ux-01-design-system` · merged as `cef2593e084b094ce0d19028615f94a1eb93a86f`. See the [component guide and validation evidence](UXP-01-design-system.md).

**UXP-02** · `feat/ux-02-shell` · merged in [PR #131](https://github.com/melwin-sec/acadyra/pull/131) as `4e9ae5cb9d310e6e10f6f8eca078e86aca86a794`. See the [application-shell implementation and verification record](UXP-02-application-shell.md). All six required CI checks passed. UXP-02-specific fragment, visual, zoom and assistive-technology limitations remain documented.

**UXP-03** · `feat/ux-03-public` · merged in [PR #132](https://github.com/melwin-sec/acadyra/pull/132) as `639939945aa9e644c5ee3063c1009fcc593cd70b`. See the [public landing evidence](UXP-03-public-landing.md). The separate Prisma/mysql2 security remediation merged in [PR #133](https://github.com/melwin-sec/acadyra/pull/133) as `2f117fe338b707f59c76ef91f456affb1008891f`.

**UXP-04** · `feat/ux-04-entry` · merged in [PR #136](https://github.com/melwin-sec/acadyra/pull/136) as `d1932b0a0f17f2491b2e0d99d1acd9a428558b01`. All six required CI checks passed, including the native authenticated browser smoke. See the [entry implementation record](UXP-04-entry.md).

**UXP-05** · `feat/ux-05-home` · merged in [PR #138](https://github.com/melwin-sec/acadyra/pull/138) as `19a26e961f1807560b0ff2ec0a1bf9bd15acfdae`. All six required CI checks passed. See the [home dashboard implementation and verification record](UXP-05-home.md).

**UXP-06** · `feat/ux-06-attendance` · merged in [PR #139](https://github.com/melwin-sec/acadyra/pull/139) as `2cf07196547263621def10f2a0aa684e43b29e6c`. All six required CI checks passed, including authenticated attendance browser smoke. See the [attendance implementation and verification record](UXP-06-attendance.md).

| Phase | State | Evidence or next gate |
| --- | --- | --- |
| 00 · Analysis | Merged in [#127](https://github.com/melwin-sec/acadyra/pull/127) | Ten reference images reviewed, seven documents, 70 local captures, 24 axe scans. |
| 01 · Design system | Merged in [#129](https://github.com/melwin-sec/acadyra/pull/129) · `cef2593e084b094ce0d19028615f94a1eb93a86f` | Six required CI checks passed. Isolated preview passed; authenticated routes, real devices and screen readers remain uncertified. |
| 02 · Shell | Merged in [#131](https://github.com/melwin-sec/acadyra/pull/131) · `4e9ae5cb9d310e6e10f6f8eca078e86aca86a794` | All six required CI checks passed. Existing disposable-auth browser smoke passed in CI. The UXP-02-specific fragment and full visual/accessibility matrix remain outstanding; see [UXP-02 evidence](UXP-02-application-shell.md). |
| 03 · Public | Merged in [#132](https://github.com/melwin-sec/acadyra/pull/132) · `639939945aa9e644c5ee3063c1009fcc593cd70b` | Premium landing, shared header, grouped footer and reading surfaces. The separate Prisma/mysql2 advisory was remediated in [#133](https://github.com/melwin-sec/acadyra/pull/133), merged as `2f117fe338b707f59c76ef91f456affb1008891f`. See [UXP-03 evidence](UXP-03-public-landing.md). |
| 04 · Entry | Merged in [#136](https://github.com/melwin-sec/acadyra/pull/136) · `d1932b0a0f17f2491b2e0d99d1acd9a428558b01` | All six required CI checks passed, including native authenticated browser smoke after fixing the active-dashboard 1024px overflow. See [UXP-04 entry record](UXP-04-entry.md). |
| 05 · Home | Merged in [PR #138](https://github.com/melwin-sec/acadyra/pull/138) · `19a26e961f1807560b0ff2ec0a1bf9bd15acfdae` | Presentation-only dashboard refinement; all six required checks passed, including authenticated synthetic-data responsive browser smoke. See [UXP-05 home record](UXP-05-home.md). |
| 06 · Attendance | Merged in [PR #139](https://github.com/melwin-sec/acadyra/pull/139) · `2cf07196547263621def10f2a0aa684e43b29e6c` | All six required checks passed, including disposable-account attendance browser smoke. See [UXP-06 attendance record](UXP-06-attendance.md). |
| 07 · Timetable | Merged in [PR #141](https://github.com/melwin-sec/acadyra/pull/141) · `7e2581e489ae13e1ef45374862843c22c90df6ec` | All six checks reported passed on final head `610764c303ba26c45da48560525d37006edddbb0`; all three workflow groups independently verified successful. See [UXP-07 timetable record](UXP-07-timetable.md). |
| 08 · Subjects | Merged in [PR #143](https://github.com/melwin-sec/acadyra/pull/143) · `b443292d87dd7c115dce73ed698a58facdd90ef9` | All six checks passed on final head `efcc04f6c4dc44b2f6abd5c100605da911ccbf63`. See [UXP-08 subjects record](UXP-08-subjects.md). |
| 09 · Insights | Merged in [PR #144](https://github.com/melwin-sec/acadyra/pull/144) · `fa58fd8afd45bb115d17a2cb7394ffd7f7d602de` | All six required checks passed on final head `dd38a3fb7f53448da0cbcf46f2ac9b4969ca7861`. See [UXP-09 insights record](UXP-09-insights.md). |
| 10 · Settings | Merged in [PR #145](https://github.com/melwin-sec/acadyra/pull/145) · `f88e956251951b09c9f31cea08ecc50a0ac1f540` | All six checks passed on final head `7ef0f71395b5e9b2f855c3e8a87bd0aefebdfc68`. See [UXP-10 settings record](UXP-10-settings.md). |
| 11 · States | Merged in [PR #146](https://github.com/melwin-sec/acadyra/pull/146) · `32123b915e5083466a5695c31821e235770fc82a` | All six checks passed on final head `6306b62943920b9ef6fb85ab5eec57c99798a066`. See [UXP-11 states record](UXP-11-states.md). |
| 12 · Refinement | Merged in [PR #148](https://github.com/melwin-sec/acadyra/pull/148) · `b3058bf6595e703d4acadf0034e26ec88e67e034` | All six checks passed on head `cfc60d8ff8f87ee42ff93dc522cff2d67e7a6106`; full manual accessibility and device gate remains open. See [UXP-12 accessibility record](UXP-12-accessibility.md). |
| 13 · Regression | Merged in [PR #149](https://github.com/melwin-sec/acadyra/pull/149) · `3bfded2a874761cf86657010341d7127b0b7e10c` | All six checks passed on `f77f41a2831ba5f477ddf99a6a2d49a1a253e761`; repeated performance and manual verification remain open. See [UXP-13 regression record](UXP-13-regression.md). |
| 14 · Readiness | Final audit candidate · `feat/ux-14-readiness` | Source and automated evidence reviewed; recommend NO-GO for production pending manual acceptance and owner decision. See [UXP-14 readiness record](UXP-14-readiness.md). |

## Findings to carry forward

UXP-03 merged in PR #132 at `639939945aa9e644c5ee3063c1009fcc593cd70b`, after the independent dependency remediation PR #133 merged to `develop` at `2f117fe338b707f59c76ef91f456affb1008891f`. UXP-02-specific fragment, full visual and assistive-technology limitations remain open as recorded below and in the phase documents.

| Review point | Follow-up and evidence required |
| --- | --- |
| Baseline coverage | Default Vitest discovery omits TSX. Retain the separate brand run and review discovery in a separately authorized testing change. No test settings changed here. |
| UXP-02 | Code and SSR regressions cover the direct Settings destination, Home/Dashboard naming, one current-page marker, archive encoding and the Insights fragment. Existing authenticated workspace smoke passed in CI with disposable synthetic accounts. UXP-02-specific fragment focus/Back/empty-state behavior, keyboard, screen-reader and full visual evidence remain outstanding. |
| UXP-03 | The landing/tagline label correction is recorded as implemented. Discuss live system-theme updates on public pages before expanding the workspace subscription. |
| UXP-04 | Existing provider gate, callback, redirects, form payloads and catalogue choices preserved. PR #136 merged at `d1932b0a0f17f2491b2e0d99d1acd9a428558b01`; isolated CI authenticated browser smoke passed with synthetic accounts. Full visual/theme/axe/assistive-technology and real-device verification remains outstanding. Do not use production accounts or data. |
| UXP-05 through 09 | Use recorded evidence and real targets only. Defer overall scores, new trend data, date-wise leave planning and unsupported features to separate product decisions. |
| UXP-10 | Review the password link against provider availability without changing auth policy. |
| UXP-11 through 14 | Retest 404 semantics and theme. Obtain authorized authenticated captures, real-device and screen-reader evidence and repeated performance measurements. |

For each subsequent review record the branch, base/head SHAs, PR link, reviewed paths, device and test evidence, open defects, reviewer disposition and eventual merge SHA. Keep the original baseline intact. CI alone does not authorize release.
