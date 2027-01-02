# PERF-02 — Reduce workspace request waterfalls

Baseline develop 39c38faed44c58afa0d65a1ac0da960d8e0f009c. PERF-01 post-merge native job 164955645798 passed 28/28 navigation samples; max 320 ms. Mobile Attendance router-reset was 289 ms / 7 workspace requests versus previous 148 ms / 5 requests; desktop 256 ms / 8 versus 158 ms / 5. These samples are local, not controlled network measurements, and do not establish causation. Profile/Settings were faster in that run, so retain their automatic partial prefetch.

## Changes

- Restore demand-driven primary dock navigation, including archives. Avoid competing visible-link automatic prefetch requests. Client routing, pending feedback and current-route semantics remain intact. Account links retain partial prefetch.
- Combine the subject and baseline reads used by Attendance and Insights via the same explicit composite foreign-key left embedding already exercised by Home. Preserve baseline ID for audit history, verified user/semester predicates, exact count checks, row caps, stable pagination and archived allocations. Validate relationship shape, IDs, totals and duplicates; no missing-data success. Remove the separate sequential baseline read(s). No new schema, index, RPC or authentication change.
- Attendance builds request-local maps for subject names and audit IDs and groups attendance rows once, retaining existing record identity and order. No shared cache or persistent student data.
- Extend existing navigation log summaries with median latency and total workspace/document request counts by device and phase; retain all existing browser assertions and budgets. Add baseline integrity unit tests.

## Acceptance

Check six PR jobs and five post-merge jobs; compare matching local runner samples and confirm baseline entry/revision, audit history, archived semesters, isolation and attendance totals through the existing native browser suite. No hosted speed claim before real-device testing. Save actions, cache invalidation, auth verification, private photo lifecycle, deletion gates and production resources remain unchanged. Do not merge into main or deploy in this phase.
