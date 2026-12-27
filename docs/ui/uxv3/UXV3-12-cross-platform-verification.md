# UXV3-12 — Cross-platform, responsive and accessibility verification

Reviewed baseline: `e51d5a11e84b9745e5da40e6bd3ba9530cad49d7` (merged PR #236). This is a verification-only record, not release approval. Automated evidence is verified; physical-device and full accessibility acceptance remain open. No runtime code, tests, workflows, dependencies or infrastructure are changed by this candidate.

## Exact baseline evidence

- [PR #236](https://github.com/melwin-sec/acadyra/pull/236), head `8b2b997cb36c756c6239ccc4a0852a95622f9698`: all six PR checks passed.
- [Quality/build](https://github.com/melwin-sec/acadyra/actions/runs/52052484070/job/160946564402): 532 tests passed in 87 files; two guarded tests skipped. Successful job.
- [PostgreSQL invariants](https://github.com/melwin-sec/acadyra/actions/runs/52052484070/job/160946564104): both guarded integration tests passed separately (two files).
- [Dependency/secret checks](https://github.com/melwin-sec/acadyra/actions/runs/52052484070/job/160946564411): successful.
- [Schema](https://github.com/melwin-sec/acadyra/actions/runs/52052484121/job/160946564491): successful.
- [Native Supabase/Chromium](https://github.com/melwin-sec/acadyra/actions/runs/52052484121/job/160946564174): generated types, isolated auth/RLS and browser workflows successful.
- [PR preservation](https://github.com/melwin-sec/acadyra/actions/runs/52052368002/job/160946200049): actual protected-source parity success in log, not merely skipped branch guard.

Compared the merged UXV3-02 baseline `36901b598f4aec246f91b11b49949489c1b46525` to this revision: 38 changed files, none under src/lib, src/app/api, supabase, prisma, database, data, public, or .github/workflows. Landing page, root layout, landing viewport component, public stylesheet, shared public header and footer unchanged in that comparison. Globals/premium changes are not byte-identical; UXV3-11 additions use explicit system state or workspace selectors. Existing landing computed appearance/geometry tests passed. This is not a pixel-diff or a physical-device result.

## Coverage and limits

| Area | Result | Evidence / limit |
| --- | --- | --- |
| Public routes and 404 | Automated pass | Landing, Help, Contact, Privacy, Terms HTTP 200; missing route HTTP 404, Help recovery link and support mailto. Public title and favicon checks. |
| Landing geometry | Automated pass | 11 viewport sizes in both light and dark (22); shell/footer/preview colors, CTA and footer visibility, mobile alignment, short viewport and 200% root-font fallback. |
| Installed landing parity | Emulation pass | Four touch viewport sizes with simulated safe areas; exact preview/card/row/child spacing equality at same viewport; native vertical overscroll, cached route restoration and browser reload. Not OS installation. |
| Private routes | Automated pass | Authenticated Home, Attendance, Timetable, Subjects, Insights, Profile, Settings navigation and route content; selected reflow checks at widths 320/360/375/390/430/768/1024/1440 plus 844x390 landscape. Not exhaustive route × theme × viewport coverage. |
| Authentication/setup | Automated pass | Disposable email PKCE, registration/recovery, onboarding and session refresh; signed-out access denial. Not a live hosted Google OAuth test. |
| Theme | Partial | Landing both themes, private dark/light selection and persistence tested; system media change and cross-tab propagation source-reviewed only. |
| Refresh | Automated pass | Browser document reload on landing and signed-in workspace; title, session, route retained; no in-app Reload page button. Actual OS pull-to-refresh not exercised. |
| Academic Day | Partial | Landing preview safe-area spacing equality verified. Daily attendance/timetable workflow checks pass; private page visual parity on real installed app not measured. |
| Student workflows | Automated pass | Attendance baseline, atomic marking, stored units, simulation, correction, void, audit, archive; timetable lab, overlap, persistence, timings, exceptions; subject replacement, preferences, rollover, read-only archives; independent totals and student isolation. |
| Accessibility | Partial | Source tests for labels, current route, focus clearance, reduced motion, forced colors, theme contrast, static loading and recovery. Actual keyboard-only traversal, screen reader, automated accessibility scan, forced-colors and reduced-motion rendering unverified. |
| Cross-browser | Open | Chromium only. Firefox, WebKit/Safari, native Android/iOS and desktop installed shortcuts not independently executed. |
| Visual evidence | Open | Existing native run artifact is generated DB types only; no screenshots. No authenticated visual review conducted in this session. |

## Local CI timing evidence

Existing benchmark uses loopback production build and synthetic students, router reset and repeat phases (not cold isolated server/browser caches). Target 2,000 ms; hard budget 10,000 ms. On exact reviewed revision, all 28 authenticated navigation samples meet target; zero document requests for tested client navigations. Mobile 390x844: 14/14, maximum 382 ms. Desktop 1440x900: 14/14, maximum 384 ms. The 24 additional measured operations all met target; maximum 863 ms. Selected operation times:

| Operation | ms |
| --- | ---: |
| Mobile landing to sign-in | 863 |
| Desktop landing to sign-in | 352 |
| Mobile landing to dashboard | 155 |
| Desktop landing to dashboard | 420 |
| Mobile workspace to public via Settings | 345 |
| Desktop workspace to public via Settings | 219 |
| Mobile profile save | 615 |
| Mobile profile reload | 149 |

These are observed CI samples, not production SLA, field Core Web Vitals, or measured improvement against a matched earlier baseline.

## Open findings and decisions

1. **Device and zoom acceptance:** The existing landing-specific coarse-pointer `touch-action: pan-x pan-y` omits pinch-zoom, and the protected installed simulation explicitly expects that value. Meta viewport does not prohibit scaling, and LandingViewport avoids compensating for non-unit scale. Those facts do not establish pinch accessibility. Do not change the previously approved landing behavior or its protected assertions in this verification PR. Verify real pinch, desktop browser zoom, and text enlargement; seek an explicit owner decision if the landing gesture policy conflicts with accessibility requirements.
2. **Theme/viewport coverage:** Existing tests are useful but do not establish full cross-product coverage, system theme transitions, actual installed safe areas, keyboard occlusion or pixel alignment of the private Academic Day UI.
3. **Accessibility evidence:** No axe result, real keyboard/screen reader session, WCAG conformance claim, or actual high-contrast rendering. Token/source assertions are not an accessibility certification.
4. **Test discovery:** `vitest.config.mts` includes only src/**/*.test.ts and scripts/**/*.test.mjs, not src/components/brand/brand-components.test.tsx (three cases). Existing gap, not changed here. Collect a supplemental run or separately review explicit discovery expansion; do not count those cases as executed.
5. **Execution limitation:** Connected GitHub gives source and historical CI logs, not the owner's local Windows workspace, installed Next docs, interactive authenticated test browser, OS install, or physical device. No new local commands or production requests performed. No CI artifact or protected test migration approved. Candidate CI must be verified separately.

## Outstanding manual acceptance checklist

Use an authorized disposable local fixture, synthetic students only. Record exact commit, build, OS/browser versions, CSS viewport/DPR, theme, display mode, screenshot/evidence identifier and pass/fail/not-run. Keep private data and tokens out of evidence; do not use production accounts. Save sanitized evidence outside Git. If any failure appears, record route, reproduction, expected/observed behavior, severity and owner disposition before a scoped fix.

| Gate | Procedure | Status |
| --- | --- | --- |
| Desktop web and installed shortcut | Windows Chrome and Edge; Firefox web; macOS Safari if available. Exercise Home and all six other private routes, public pages, 404. Compare 1024/1366/1440 widths; 100%/200% browser zoom and 320 CSS px reflow. | Not run |
| Android | Chrome browser and actual installed shortcut on physical phone; portrait/landscape, system bars, keyboard open, native refresh and back/forward. | Not run |
| iOS | Safari browser and Add to Home Screen; physical iPhone safe areas, keyboard, rotation, reload/navigation behavior. | Not run |
| Academic Day parity | Same synthetic fixture, same CSS viewport and theme in web and installed modes: compare period/subject alignment, row heights, labels, spacing, footer reachability. Include multi-period lab, holiday, extra/cancelled class. | Not run |
| Landing | Preserve current single-screen composition at normal size; verify footer reachability on small/short/enlarged screens, native refresh, no unwanted layout zoom compensation, and actual pinch behavior. Verify leaving landing restores normal scrolling. | Not run |
| Themes | System/light/dark on each route; OS change while app is open, navigation, reload and cross-tab storage propagation. | Not run |
| Keyboard | Tab/Shift+Tab, skip links, Enter/Space, native selectors and disclosures, focus not obscured by header/dock, forms and error recovery; verify actual soft keyboard does not cover save actions. | Not run |
| Accessibility scan and assistive technology | Run approved axe tooling on public/entry/private states; inspect violations manually. NVDA or equivalent desktop, TalkBack Android, VoiceOver iOS. Check accessible names, current nav, form errors, live loading/save status, chart data table and no color-only meaning. | Not run |
| OS preferences | Forced colors/high contrast and reduced motion on actual supported platform; verify focus, status distinction and legible controls. | Not run |
| Visual regression and performance | Capture matched synthetic screenshots in both themes, including empty, error, pending and archived states; compare with approved baseline. For release performance, collect matched repeated load/interaction samples; existing local benchmark is not full production evidence. | Not run |

## Disposition

No new automated failure warrants a speculative redesign. This documentation-only PR records the verified baseline, evidence and manual gate. It does not claim full cross-platform or accessibility acceptance. Keep UXV3-13 release readiness conditional on unresolved acceptance items or an explicit owner disposition. No merge/deploy. No production data, schema, authentication, RLS, business logic, native refresh, landing code or protected browser tests changed.
