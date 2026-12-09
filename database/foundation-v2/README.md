# Foundation v2 — FR-05 candidate
This is a parallel, isolated schema candidate, not a deployable migration or replacement runtime. Never run against production. bootstrap.sql refuses existing public tables. Existing Prisma and runtime remain unchanged. CI uses network-disabled disposable PostgreSQL and a synthetic Auth fixture, not full Supabase.

## Tables and security
Eleven application tables: profiles, branches, subjects, curriculum, student_semesters, student_subjects, timetable, timetable_exceptions, attendance, attendance_baselines, attendance_changes. Composite foreign keys enforce ownership and semester consistency. Authenticated clients can read active catalogue and their own records, and write permitted profile fields only.

operations.sql adds one public SECURITY INVOKER RPC, foundation_mutate(p_action text, p_args jsonb), calling a private SECURITY DEFINER function owned by a NOLOGIN NOBYPASSRLS non-table-owner role foundation_writer. The private schema must not be exposed by PostgREST. The writer has explicit owner-based RLS policies and narrowly scoped grants; the authenticated role is not a member. All operations derive identity from auth.uid(), serialize mutations per student with a transaction advisory lock, and reject unknown commands. No service key is needed. Hosted role creation, default grants, schema exposure and Supabase Auth JWT behavior must be checked separately before promoting this candidate.

## Operations contract
- start_semester: branch_id, semester, choices (array of curriculum IDs), optional start_date, archive_semester_id (required if replacing active semester). Fixed subjects allocated automatically; explicit eligible choices and slot cardinality checked.
- add_custom_subject: semester_id, name, optional code, type.
- replace_choice: semester_id, subject_id, curriculum_id, confirm_archive (true when history/schedule exists). Archives the old subject, removes its current timetable entries/exceptions, retains attendance and baseline. No automatic transfer.
- set_period_timings: semester_id, timings (object keyed by 1–7 with start/end HH:mm or null).
- save_timetable: semester_id, entries [{subject_id, day, start_period, end_period}]. Replaces the full weekly schedule transactionally.
- add_exception: semester_id, date, type, optional subject_id/start_period/end_period/reason as appropriate. delete_exception: semester_id, exception_id.
- set_subject_preferences: semester_id, subject_id, optional counting_mode and target. Future attendance only.
- mark_attendance: semester_id, date, entries [{subject_id,start_period,end_period,status,request_key, optional source/notes}]. The client generates stable per-entry UUIDs for retries. Batch is atomic; conflicting reuse is rejected; units derived from current counting mode and snapshotted. New records need period numbers even without a timetable. Legacy date/time records with unknown periods block new marking on that date until reconciled.
- save_baseline: semester_id, subject_id, cutoff_date, total, attended, reason (required for revision). Reject overlapping attendance; no fabricated records.
- correct_attendance / void_attendance: semester_id, subject_id, attendance_id, reason; correction also requires status. Preserve historical units and append immutable-to-student correction history. Legacy records can be invalidated but not reclassified through ordinary correction.

## Remaining release gates
Native Supabase validation, generated TS types, real concurrent two-connection tests, role/grant and schema exposure review, linked curriculum/pathway rules and rotation suggestions, exception reconciliation against changing schedules, and legacy migration reconciliation remain outstanding. No official catalogue import or production backup/migration is included. FR-05 is not complete and must not be merged or deployed as a ready replacement.
