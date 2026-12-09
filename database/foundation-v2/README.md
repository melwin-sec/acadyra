# Foundation v2 — FR-05 candidate

**Current release direction (2026-12-09):** [Fresh installation](fresh-install/README.md). The owner reports deletion of the legacy Supabase project and requests a new empty project, with no legacy import. Prior migration and retirement documents are historical preparation, not the active release sequence. No hosted configuration is authorized yet.

This is a parallel, isolated schema candidate, not a deployable migration or replacement runtime. Never run against production. bootstrap.sql refuses existing public tables. Existing Prisma and runtime remain unchanged. CI has two paths: network-disabled disposable PostgreSQL with synthetic Auth, and a separately started unlinked local Supabase stack with SQL tests, real Auth/PostgREST smoke checks and type generation. No hosted database or cloud credentials are used.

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

## FR-05C hardening
- Repaired a malformed period-timing SQL edit. The isolated SQL suite passed at de4fedb.
- Restricted writer role attributes and RPC request size; mutations require READ COMMITTED so advisory-lock serialization sees the latest committed data.
- Added date exception checks: cancellations match scheduled blocks, extras cannot overlap uncancelled blocks, restoring a cancelled block cannot collide with extras, and replacing a timetable rejects conflicting future exceptions. Timetable-sourced attendance must match the effective schedule.
- Duplicate keys within one attendance batch are rejected; a two-connection test observes an actual lock wait and confirms identical retries produce one attendance row. The isolated SQL workflow including this test passed at 7dbb4c0.
- Catalogue required_companion_ids supports explicit source-backed AND dependencies, enforced at allocation and single-choice replacement. No inferred KTU mappings. The read-only foundation_rotation_suggestions RPC suggests the complementary option only when a two-option rotation and the prior selection are unambiguous; the student must confirm. Multi-option/pathway and coordinated multi-slot replacement rules still need source validation.
- Native CI pins Supabase CLI 2.122.0, creates an unlinked runner-local stack, uses synthetic accounts only, tests real Auth JWT and API permissions, and generates public-schema TypeScript types as a short-lived CI artifact. Native results and final-commit regression results must be reviewed before claiming completion. Generated types are not yet committed to the runtime.
 
## FR-05D installation and acceptance
- Previous commit c3b18f1: all three existing ACADYRA CI jobs and isolated PostgreSQL passed; native Supabase failed at auth.uid() schema access. The installer could transfer function ownership but could not grant access to the managed Auth schema.
- Clean isolated installation order: bootstrap.sql, writer-role.sql (database installer), writer-auth-grants.sql (authorized Auth schema/function owner), operations.sql (database installer). Do not run against a legacy or hosted database. The Auth grant script explicitly checks effective access and rejects any Auth table privileges; operations.sql independently rejects missing identity privileges or unsafe role attributes. Native CI runs the grant script as the disposable Supabase Auth owner. Hosted availability of this grant procedure must be established before choosing a production migration method.
- Native smoke now creates two real local synthetic accounts, runs successful semester/timetable/attendance operations, checks retries and verifies cross-owner, anonymous, direct-write and unexposed private RPC denial. Native CI generates public-schema types only after the smoke passes.
- Two-connection regression suite now covers retry, baseline-first conflict, attendance-first conflict and rollover-first conflict. Assertions require observed lock waits, expected errors and final row counts.
- Acceptance requires a green exact-head PostgreSQL and native SQL/Auth workflow, green existing CI, inspection of the generated type artifact, and review of grants/schema exposure. Production readiness additionally requires migration packaging, verified backup and restore, real catalogue mappings, reconciliation and explicit owner approval.
 
## Remaining release gates
Final-head CI and native Supabase verification, generated types review and adoption, security advisor review, hosted role/grant/default privilege and schema exposure review, source-backed pathway rules and legacy reconciliation remain outstanding. No official catalogue import or verified production backup/migration is included. Keep this PR in draft; do not merge or deploy as a ready replacement.
