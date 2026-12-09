# FR-13A — Legacy mapping and disposable migration rehearsal

Stacked on FR-12A PR #50 at 480a0adb640d798ff0a56cb79756b9ba2b02c2be; FR-11 PR #49 remains unmerged. No production connection, export, provisioning, data write, runtime switch, or deployment. This is the first rehearsal for the personal attendance data model, not a complete production migration program.

## Source and inventory

source-inventory.json pins the legacy Prisma schema Git blob and provides a disposition for every one of its 38 mapped application models, including old shared and new personal data. This is a repository schema inventory, **not** the current hosted table inventory or row count. Auth users/identities are additional managed data. check_inventory.py refuses schema drift or missing dispositions. The current live database, role membership, catalogue state, row counts, table presence, legacy migration lineage and backup contents have not been read or verified.

Primary legacy path: users.auth_id → student_profiles.user_id → student_semesters.student_profile_id → student_subjects → personal_attendance_records / personal_attendance_baselines / attendance_changes. Verify auth_id against independently migrated Auth users; never join by email or create a new identity for a matching address. Existing application user IDs are mapped to Auth UUIDs; existing semester, subject, attendance, baseline and supported audit IDs are preserved. Accounts with no profile stay accounts without a fabricated profile. Non-student roles and managed Auth identities, password hashes, linked providers, password reset/confirmation and session handling require separately approved migration procedures and tests.

## Mapping rules and blockers

| Legacy data | Foundation disposition |
|---|---|
| User/profile | Verified Auth UUID, existing name, admission year, default attendance target; unresolved names/ownership block |
| Branch/curriculum | Explicit reviewed mapping to new catalogue; never activate unpublished courses |
| Semester cycles | Explicit active/archive decision and archive timestamp; no guess from newest cycle; multiple active or missing decisions block |
| Subject | Preserve original ID/name/code; reviewed official curriculum or custom classification, future counting mode and target; duplicate/ambiguous ownership or code blocks |
| Attendance | Preserve original ID/date/exact clock times/status; period fields stay null; source legacy, request key original record ID |
| Legacy effective status | Shared CANCELLED overrides stored status, exactly as personal-api-repository.ts; PRESENT/LATE count attended, ABSENT counts only denominator, CANCELLED/EXCUSED count zero |
| Legacy units | One counted unit per stored personal record, even a long lab; future counting preferences do not rewrite historical units |
| Baseline | Preserve ID, attended/conducted totals, inclusive date; any row at or before cutoff blocks rather than altering reported totals |
| Supported audit | STATUS correction with verified same-student actor and nonblank reason, before/after status/units and original JSON snapshots; unsupported kinds, missing actor/reason or ambiguous lineage block |
| Personal timetable/exceptions | Deferred: explicit period/timing, cycle and exception mapping needed; no guessed period mapping or dropped location/schedule metadata |
| Shared legacy attendance, schedule, enrollment and audit | Reconcile lineage against personal records to prevent duplicate history; inventory and preserve unresolved rows in restricted evidence |
| Institution/provenance/roles | Retain in protected backup/evidence; explicit review before any migration/retirement |

The synthetic fixture deliberately tests a partial subject snapshot, not a full valid student curriculum allocation. Real active-semester migration must validate compulsory subjects and actual elective/rotation allocations against the approved catalogue before admitting students. The rehearsal does not publish the draft catalogue. Real profiles may need explicit branch/semester review; do not convert historic official subjects to custom automatically.

## How the rehearsal runs

rehearse.sql is intentionally self-contained, fixed synthetic inputs and rollback-only. CI invokes it with a disposable session flag, expected empty public student data, exact database name foundation_test, existing candidate RPC and inactive CSE draft catalogue, inside the existing network-disabled PostgreSQL container. The local synthetic auth.users fixture has only IDs and is not real GoTrue Auth; this is not a password or account-login migration test. There is no remote URL argument, source export, import command, live apply mode, permanent staging table or commit. The session flag/database-name guard is not by itself proof of isolation; CI network/container boundary is essential. Do not run this script on a hosted database.

    python -m unittest discover -s database/foundation-v2/migration-rehearsal -p 'test_*.py' -v
    python database/foundation-v2/migration-rehearsal/check_inventory.py

The workflow first installs and validates the existing foundation, seeds inactive CSE candidate, runs existing catalogue tests, runs the inventory and migration rehearsal, then runs concurrency tests (which commit independent disposable fixtures). All prior native Supabase/browser checks remain.

Fixture: three Auth UUIDs, two profiles, three semester cycles, three subjects, one baseline, seven attendance records, one status audit. Includes an unprofiled account, archived semester, official and personal subjects, a long legacy session, late, absent, excused and cancellation override. Negative subtransactions reject unresolved identity, semester and subject mapping, overlapping baseline, overlapping times, foreign audit actor and unresolved schedule rows. Source totals are calculated independently from legacy semantics and compared by subject with the target counts. Original IDs and exact times are checked, two distinct student identities are tested under RLS, new period attendance over unknown historical times is rejected, and the entire transaction rolls back. Exact-head CI must pass; this is not a test of real production exports.

## Actual production rehearsal gates (future work)

- FR-03 encrypted backup with verified restore, read-only access and fresh complete source inventory, checksums, actual row counts, unresolved exceptions and lineage. Never log student data or credentials; store private evidence outside Git.
- FR-12B approved separate hosted staging/production targets, managed Auth migration feasibility, restricted roles, advisors, exact-origin configuration and hosted runtime integration. Verify existing account logins/recovery on supported Auth transfer. Keep legacy intact.
- Approved KTU/college catalogue and actual semester/subject mappings, including unsupported branches/S6–S8. Explicitly resolve cycle history, schedules/time mappings, baseline revisions, non-student actor audit rows, unlinked/duplicate identities, shared attendance lineage, and all unsupported families. Inventory/checker alone is not a migration authorization.
- Develop reviewed actual snapshot export/import and idempotent migration ledger, transaction strategy, completeness proof for every source family, per-account/subject totals, IDs, audit lineage and secure restore rehearsal. This PR contains no production importer.
- Dry-run against an isolated authorized staging copy; compare source/target rows and totals, reconcile all exceptions, verify real Auth and student access, approve rollback and write-freeze/delta plan. Only then consider explicitly authorized FR-13B production migration/cutover.
- No irreversible cleanup or legacy retirement until production stability and rollback retention have been verified.

Keep parent PR branches until children are retargeted and revalidated. FR-11 and FR-12A must pass their exact-head CI, then review/merge sequentially into develop, retarget and validate this PR again. No main merge or deployment is authorized.
