# UXP-13 · Performance and functional regression

**Branch:** `feat/ux-13-regression`
**Base:** `b3058bf6595e703d4acadf0034e26ec88e67e034`
**Status:** merged in [PR #149](https://github.com/melwin-sec/acadyra/pull/149) at `3bfded2a874761cf86657010341d7127b0b7e10c`. All six checks independently verified successful on final head `f77f41a2831ba5f477ddf99a6a2d49a1a253e761`. Performance acceptance remains open.

## Verified baseline after UXP-12

[PR #148](https://github.com/melwin-sec/acadyra/pull/148), final head `cfc60d8ff8f87ee42ff93dc522cff2d67e7a6106`, merged into the base above. All six jobs independently verified successful on that head.

| Job | Observed evidence |
| --- | --- |
| Quality and build | 419 tests passed in 70 files, 2 guarded tests skipped in 2 files; default suite duration 4.41 s; successful compile in 2.8 s; 18/18 static generation steps in 451 ms. |
| PostgreSQL invariants and catalogue | Two guarded integration tests passed separately in two files; job successful. |
| Dependency and secret checks | 0 vulnerabilities reported; no leaks found. |
| Native local Supabase and types | Canonical build successful; generated database type parity passed; local Auth JWT, RPC retry, RLS/direct-write denial and authenticated browser smoke passed. |
| Schema | Successful job, existing isolated SQL and offline governance checks. |
| UI preservation | Protected source parity passed. |

The quality and native builds ran on separate CI jobs. Native compile was 4.1 s, with static generation 783 ms. These are single-run build diagnostics, not browser latency or before/after optimization evidence.

### Workflow evidence

Native browser logs explicitly confirm email PKCE, onboarding, isolation, mobile width, session refresh, recovery and logout; same-origin profile POST; attendance baseline, atomic mixed marking, stored units, simulation, correction, void, audit and archive; timetable Sunday laboratory, overlap, persistence, timings, exceptions and restoration conflict; integrated dashboard independent totals, priorities, theme persistence, navigation and rollover; subject custom creation, duplicate denial, preferences, replacement, rollover and read-only history; foreign archive and signed-out private-route denial. All use disposable runner-local data.

Evidence: GitHub job IDs 157664175391 (quality), 157664173720 (native), 157664175180 (security), 157664174897 (PostgreSQL), 157664174231 (schema), 157664173970 (preservation). Authoritative check links are available on PR #148.

## Performance assessment and disposition

UXP-00 records public FCP/LCP samples, including landing 188–380 ms, Help 104–156 ms, Contact 76–144 ms, Privacy 68–140 ms and Terms 68–128 ms. These are historical single samples across different viewport/theme combinations, not repeated matched cold loads. No authenticated baseline was obtained. Do not compare CI compile duration to browser FCP/LCP. No measured presentation hotspot is established, so no runtime optimization is proposed and no code, query, rendering boundary, action count or dependency is changed.

Default Vitest discovery still omits the three brand TSX cases; retain the supplemental run as a separate evidence item. No test discovery or workflow changes are made in this documentation-only candidate.

## Repeatable comparison procedure (outstanding)

1. Use authorized isolated snapshots of UXP-00 baseline and the final candidate, locked dependencies, same browser/OS, viewport, DPR, network/CPU conditions and synthetic fixture. Never contact production or reuse real student records. Where dependency or fixture differences prevent an equivalent comparison, document them and mark the comparison non-equivalent.
2. Serve production builds on loopback. For each public route, root 404 and authenticated Home, Attendance, Timetable, Subjects, Insights fragment and Settings, measure at least three fresh-context cold loads per theme and key viewport. Seed identical test data and establish disposable authentication independently of the measured navigation. Record exact revision, versions and fixture identifiers.
3. Capture navigation response start, FCP, observed LCP, resource transfer sizes and request counts, CLS without recent input, and repeatable interaction traces for navigation, save and scenario reset. Record observation interval and cache settings; do not call short-window observations field Core Web Vitals. Preserve raw samples and compare medians on identical conditions.
4. Run the existing protected CI suite and authenticated workflow smoke. Record actual HTTP 404 and expected unconfigured 503 separately. Compare field/action outcomes with equivalent synthetic inputs; simulations must not persist data.
5. Run the pending UXP-12 device/theme/zoom/keyboard/axe/screen-reader matrix; retain sanitized screenshots and evidence outside Git. Investigate material regressions before release and obtain owner disposition.

## Open acceptance gates

Local npm, browser execution, repeated measurements, actual HTTP status retest, screenshots, real devices, axe, keyboard/zoom and screen-reader tests are unavailable from the connected GitHub chat. CI on this new documentation candidate must still pass; prior-head logs are not its result. No measured speedup, WCAG certification or release approval is claimed. The product owner or authorized local QA must collect outstanding evidence. No deployment or automatic merge. Stop before UXP-14.
