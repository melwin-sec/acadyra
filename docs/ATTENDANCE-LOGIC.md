# Attendance logic — proposed v1 contract

This is a specification, not implemented behavior. Official Ezygo/institution records remain authoritative. Attendance units may be periods, contact hours or grouped labs; Mangalam's rule is unresolved. Work in Asia/Kolkata calendar dates, with date-only values and boundary tests. A scheduled class is expected, not conducted merely because it exists.

PRESENT adds attended 1 and conducted 1; ABSENT adds attended 0 and conducted 1; CANCELLED adds neither. Unmarked means incomplete, not absent or cancelled. Whole-day actions operate atomically on individual periods and must not silently overwrite cancelled entries. Existing LATE (currently counted attended) and EXCUSED (currently excluded from denominator) must remain readable with their historical meaning; do not relabel EXCUSED as CANCELLED. Design versioned compatibility and correction semantics before a migration.

## Baseline and reconciliation

Per enrolled subject, accept manually supplied attended and conducted totals and an effective cutoff. Validate non-negative integer values and attended ≤ conducted. Preserve unknown separately from confirmed zero. Combine the baseline with non-overlapping actual records after its cutoff; show and resolve overlap before saving or correcting a baseline. Record who changed what and when; corrections must be auditable and transactional. Never generate fictional historical sessions. The exact cutoff inclusion rule must be explicit in UI and implementation and verified in tests.

## Calculations

Let A be attended, T conducted, R target (integer or exact rational percentage from 75 through 100; default 75), P future attended and M future missed. Counts are non-negative integers and A ≤ T. Use integer/rational comparisons such as `100*A >= R*T`; round only for display. Unknown inputs are insufficient data.

- Current: `100*A/T`; T=0 means “No attendance recorded”, not 0% or 100%.
- Safe consecutive absences: `max(0, floor((100*A - R*T)/R))`. A zero result does not imply the current percentage meets target. T=0 or unknown means insufficient data. For 40/50 at 75%, result 3; after 3 misses 40/53≈75.47%, after 4 40/54≈74.07%.
- Recovery: for R<100, `max(0, ceil((R*T - 100*A)/(100-R)))`, provided data is known. For 28/40 at 75%, result 8. For R=100, return 0 only if already at 100%; otherwise it cannot be restored by future attendance alone. T=0 is insufficient evidence of meeting a target.
- Future: `100*(A+P)/(T+P+M)` if denominator > 0; cancellations add neither P nor M. For 40/50, P=5, M=3, result 45/58≈77.5862%.
- Informational overall: `100*sum(A)/sum(T)` across known subjects, not an unweighted mean. A subject shortage is never overridden by the overall figure. Flag incomplete aggregate inputs.

## Date-wise leave prediction

Consume owned enrollments, baseline and actual totals, student timetable, approved exceptions, selected dates and target. Conservative mode credits no unrecorded future attendance; planned-schedule mode hypothetically credits other scheduled periods and must disclose the assumption. Apply exceptions first; holidays/cancelled periods contribute zero, known extra classes count. Evaluate selected dates cumulatively in chronological order, including intermediate shortages, per subject; identify limiting subjects and distinguish personal target from standard 75%. Define and enforce a schedule horizon. Unknown totals or incomplete schedule cannot be labeled safe. Recalculate when inputs change and never turn a simulation into recorded absence. Do not promise exact remaining semester leave days or official eligibility.

## Acceptance fixtures

Test exactly 75% (3/4), immediately below (749/1000) and above (751/1000); rounded 74.96% must not pass 75%. Test zero conducted/unknown, zero attended, all attended, negative and fractional counts, A>T, 100% target (all attended and prior absence), 28/40 recovery=8, 40/50 safe misses=3, cancellation, 40/50 baseline plus 8/10 actual = 48/60 = 80%, cutoff overlaps and corrections, incomplete inputs, and weighted multi-subject aggregation. Test multiple leave dates with an intermediate shortage, holidays, cancellations, extra classes, schedule edits, repeated lab periods, horizon limits and both prediction modes.

Current `calculatePersistedAttendanceSummary` covers recorded-only present/late/absent/excused and null denominator; its test covers 75%, legacy statuses and zero records. It does not establish baseline, exact target, recovery, future or leave behavior. Current output rounds to one decimal for display; it must not be used as an exact threshold decision.
