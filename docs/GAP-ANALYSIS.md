# DEV-003 implementation gap analysis

Snapshot: documentation branch based on `3fa0410`, inspected 2026-12-07. Status reflects the complete requirement, not merely presence of a table. No browser E2E or live database was inspected. Shared evidence: `prisma/schema.prisma`, `prisma/migrations/`, `prisma/tests/database-invariants.sql`, `.github/workflows/ci.yml`; attendance API routes are `/api/v1/attendance`, `/subjects`, `/summary`, and `/[attendanceId]` beneath that prefix. None of the ten requirements is fully implemented: PARTIAL 6, MISSING 3, INCONSISTENT 1, IMPLEMENTED 0, UNVERIFIED 0. Some controls inside partial modules remain unverified.

## FR-001 — Authentication — PARTIAL

- Evidence: `src/app/actions/auth.ts` signIn/signUp/signOut; `src/app/auth/callback/route.ts`; `src/lib/auth/dal.ts`; `src/lib/supabase/proxy.ts`; login/signup forms. Models User, StudentProfile. Auth actions, callback, account mapping and proxy tests exist. No separate authentication REST API.
- Missing/risk: password recovery and complete account lifecycle; provider/rate-limit and real cross-user browser behavior unverified. Session/confirmation logic exists but CI does not prove provider configuration.
- Recommendation: DEV-005 then DEV-010; depends on DEV-004. Accept signup, email confirmation, recovery, logout, expired sessions and cross-student denial in isolated E2E. Priority high.

## FR-002 — Student profile — PARTIAL

- Evidence: `student-profile-input.ts` validates name, group A/B, S1–S8; `save-student-profile.ts`, onboarding form and settings page. `institution.ts` fixes Mangalam/CSE; User.name and StudentProfile branch/currentSemester/studentGroup persist. No profile REST route. `student-profile-input.test.ts`, auth action tests and `enrollment-history.test.ts` cover parts.
- Missing/risk: admission batch and explicit division/college persistence; group cannot be assumed synonymous with division. Semester update preserves enrollment rows but lacks explicit archive and repeat-semester semantics.
- Recommendation: DEV-005 then DEV-010; depends on source and profile policy. Accept supported combinations, editable required fields, saved history and authenticated ownership. Priority high.

## FR-003 — Subject allocation — PARTIAL

- Evidence: `scripts/lib/cse-catalogue-parser.mjs`, `scripts/seed-cse-catalogue.mjs`, `subject-selection.ts`, `selection-rules.ts`, `actions/subjects.ts`, `SubjectSelectionForm`; Subject, Curriculum, CurriculumSubject, CurriculumChoiceGroup/Option, SubjectEnrollment. No catalogue REST route in this tree. Parser, publication, selection, enrollment and action tests exist.
- Missing/risk: official CSE S1–S8 verification, college-specific offerings and browser validation. Curriculum listing, Mangalam offering, and individual selection are distinct; publication of a transcription proves neither official accuracy nor offering. Verify labs, alternatives, duplicate enrollments and historic selections.
- Recommendation: DEV-005 after DEV-004; accept source/offerings evidence and every semester/group, choice bound and owner isolation. Priority high.

## FR-004 — Attendance baseline — MISSING

- Evidence: AttendanceRecord/ClassSession/Correction and summary repository exist; no baseline model or UI/API; `attendance-summary.test.ts` tests recorded counts only.
- Missing/risk: manual totals, cutoff, reconciliation, unknown vs zero, correction audit and overlap prevention. Do not manufacture sessions.
- Recommendation: DEV-006 after DEV-005 and counting-unit decision. Accept 40/50 + 8/10 = 48/60, cutoff overlap rejection, corrections, ownership and concurrent writes. Priority high.

## FR-005 — Weekly timetable — MISSING

- Evidence: Timetable, TimetableEntry and TimetableException schema only; no timetable REST route, UI or active service in this tree. Date helper tests do not test timetable behavior.
- Missing/risk: owned schedule CRUD, working days, period numbers, labs, extra classes, holidays and exceptions. Existing timetable-level exception may be too coarse for one period.
- Recommendation: DEV-007 after DEV-005; reuse models where suitable. Accept owned repeated periods, per-date exceptions, timezone boundaries and no automatic attendance counting. Priority high.

## FR-006 — Attendance recording — INCONSISTENT

- Evidence: `api-handlers.ts`, `api-repository.ts`, `attendance-date.ts`, `AttendanceDashboard`; AttendanceRecord, ClassSession, AttendanceCorrection; attendance API routes and handler/repository/date tests. Patches and creation are transactional; unique enrollment/session and session time constraints exist.
- Missing/risk: only present/absent mutations, no atomic whole-day operation; session CANCELLED differs from attendance EXCUSED. Keep legacy LATE/EXCUSED meaning. Concurrent update/duplicate behavior requires integration testing; unmarked must remain unknown.
- Recommendation: DEV-006 after DEV-005; accept cancellation counts zero, bulk all-or-nothing and preserves cancellations, correction history, duplicate and cross-student denial. Priority high.

## FR-007 — Dashboard — PARTIAL

- Evidence: `AttendanceDashboard`, `/summary`, `/attendance` and `attendance-summary.ts` show recorded subject counts, percentage and history; summary/handler tests cover recorded statuses and empty counts. Models AttendanceRecord and SubjectEnrollment.
- Missing/risk: baseline, targets, safe absences, recovery and incomplete warnings. Existing weighted overall figure must never override subject shortages.
- Recommendation: DEV-008 after DEV-006; accept per-subject exact-target results, no-record messaging and accessibility. Priority high.

## FR-008 — Intelligence and leave planner — MISSING

- Evidence: recorded-only `attendance-summary.ts`; no planner route, model, UI, prediction functions or relevant tests. Timetable models are insufficient alone.
- Missing/risk: safe/recovery math, simulations, date-wise cumulative effects, horizon and unknowns. Rounded display values cannot decide thresholds.
- Recommendation: DEV-008–009 after DEV-006–007. Accept all [fixtures](ATTENDANCE-LOGIC.md), deterministic and non-mutating predictions. Priority high.

## FR-009 — Settings — PARTIAL

- Evidence: `SettingsPage`, `/app/settings`, `updateStudentProfile`, subject-selection page, signOut. Light/dark/system is localStorage only; profile group and semester are persisted. Auth/selection action tests exist; no settings REST route.
- Missing/risk: target, baseline correction, timetable, explicit transition, account/privacy controls; subject selection is a separate nav page. Theme cross-device sync is not implemented.
- Recommendation: DEV-010 after DEV-006–009, with DEV-011 UI. Accept authorized settings updates, archive and privacy flows, logout and local theme behavior. Priority medium.

## FR-010 — Semester progression — PARTIAL

- Evidence: `saveStudentProfile`, `enrollment-history.ts`, `subject-selection.ts`, settings profile form; StudentEnrollment, StudentTermRegistration, SubjectEnrollment and timetable relations. Enrollment history and selection tests exist.
- Missing/risk: explicit confirmation, distinct semester instance and archive, old baseline/timetable preservation, duplicate transition prevention and S8 completion; current subject-semester filtering may conflate repeated semesters.
- Recommendation: DEV-010 after DEV-006–007; accept idempotent transitions, immutable prior history, repeated semester and S8 without S9. Priority high.

## Data design and UI

Reuse User/StudentProfile and scoped Subject/choice/enrollment relations; extend profile for batch/division without assuming A/B group is division. Add an owner-scoped semester instance and baseline/correction relation if review confirms existing term registration cannot distinguish repeated semesters. Reuse ClassSession/AttendanceRecord/Correction with backward-compatible cancellation design; retain stored LATE/EXCUSED. Extend Timetable/Entry/Exception for specific periods and exceptions; targets need owned persistence. Derive simulations without persistence unless a later requirement justifies saving them. Add constraints for owner, unique active semester, baseline bounds/cutoff and period identity; review additive migrations and backfill without changing history. Existing `attendance-date.ts` uses Asia/Kolkata for today and DATE serialization; test all new flows for shifts.

Navigation currently has Attendance, Subjects and Settings (`app-navigation.ts`); Home, Planner and Timetable are absent. Login/signup, profile, subject selection and attendance forms exist. Settings theme is browser-local. Existing labels, focus styles, loading/error states and responsive classes are evidence of intent, not proof of keyboard access, contrast or 320–1440px usability. DEV-011 must test these and add clear risk/incomplete states.

Security: server session resolution and owner filters exist; integration IDOR, parallel update handling, rate limiting, retention, deletion, recovery and production policy remain unverified. Database unique constraints protect some duplicate cases; whole-day atomicity and baseline reconciliation are not implemented. A local hostname can forward to a remote system. See [audit](AUDIT.md) for preserved IDs and remediation.
