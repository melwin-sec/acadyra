# Workspace responsiveness — first targeted performance pass

Baseline develop f7d94950c3e8a97d068c702da5b3fb64875dc73b. Latest merged native job 164942070919: all 28 navigation samples met the 2 s local target; slowest 308 ms. Individual mobile samples 71–148 ms except compound Home/back traversal 248–308 ms. Profile photo save 135 ms, removal 150 ms. These are runner-local measurements, not hosted network performance or device responsiveness.

## Candidate changes

- Primary workspace and account links use Next.js automatic partial prefetch with existing Cache Components/partialPrefetching settings. No forced full private prefetch; archive dock links remain disabled for prefetch. Request-specific verified reads remain dynamic, with existing auth and cache invalidation unchanged.
- Attendance schedule, exceptions and audit batches overlap once the owner and semester have been verified. Same query predicates, pagination, count checks and failure behavior. This reduces one serial waiting stage, not database work; up to two additional simultaneous requests alongside the existing bounded audit readers.
- Timetable date selector uses Next.js Form string action for client navigation with native GET fallback. Existing date and archive query parameters retained. Editor/timing focus scroll is immediate rather than animated.
- Pending-aware buttons cover baseline, correction, void, period timings, exception save/removal. Real form status only; disable during pending and retain existing confirmation, validation and success notices. Existing mark, weekly save, profile and settings handlers unchanged.
- Remove interaction transition delay on existing workspace buttons and links; retain focus and semantic status. No global cache, stale attendance results, optimistic save success, new libraries, or UI redesign.

## Acceptance

Existing full browser, security, date, archive, photo isolation and mutation tests unchanged except the explicit partial-prefetch policy assertions. Extend disposable browser timing checks for timetable date selection (no document request), period timing save and extra-class save. Existing navigation budgets remain unchanged. Source tests cover concurrency and pending-state contracts. Full candidate CI pending. Compare runner logs after merge; mobile network performance and hosted save latency require actual device measurements. No guaranteed speed multiplier or hosted performance claim.

No schema, auth, RLS, storage policy, action mutation, deployment or environment changes. Keep account deletion disabled. Separate develop PR only; no production deployment.
