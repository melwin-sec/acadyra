# CAT-02C — Recorded hosted allocation guard installation

Date: 2026-12-10. Target: ACADYRA project nlhxpjqnydtypwszycsa. Integrated develop 3e02a4fb296d99ea4a762ca7dbed95f96fdb1365; PR #71 head 92d5cbe605293d0bb53fd7901bdba762045ea30d. All six PR jobs and three post-merge application jobs passed. Rehearsal run 48500768145 replayed both historical migrations, installed the candidate, preserved the synthetic profile, and passed local JWT, RPC, RLS and allocation smoke tests.

The owner explicitly authorized CAT-02C and waived the backup prerequisite for this development-stage migration after confirming the Free plan has no scheduled backups. No backup or restore point was verified; the waiver is limited to this installation. Preserve the old function in DB-02 for a separately reviewed forward correction if ever required. No reset, migration repair or reapplication of the historical chain on hosted.

## Installation evidence

- Before installation (14:40:47 IST): project ACTIVE_HEALTHY, PostgreSQL 17.12, exact two recorded migrations matched Git byte-for-byte, all five existing function fingerprints matched reviewed baseline. 1 confirmed Google account, owned profile and session; 101 subjects, 107 mappings, 0 active catalogue rows/approved manifests; 0 enabled allowlist entries, 0 semesters/student subjects/attendance. All 12 tables RLS-enabled, 25 public policies. Writer restricted, no catalogue write or Auth schema access.
- Applied the exact reviewed candidate once using the recorded migration API; success confirmed.
- Recorded version: 20261210091103, name acadyra_cat02c_semester_allocation_guard. Single statement, 35099 characters; MD5 c0211f0d2113f1a1c8439a5e9c5adb12; Git blob b780298670f5711b521ca36aad818770fa370ae2. The retrieved recorded statement, candidate and synchronized migration file are identical.
- Post-installation (14:41:34 IST): all counts above preserved; now exactly 3 recorded migrations. Profile, branch, subject, curriculum and RLS policy aggregate fingerprints unchanged. Worker and guard bodies match the reviewed hosted adaptation exactly. Worker owner foundation_writer, original ACL and empty search_path preserved; new private invoker guard grants only postgres and foundation_writer EXECUTE. Writer role membership restored to original restricted state. Existing identity helper, public RPCs and registration hook fingerprints/ACLs unchanged. Synthetic malformed and unapproved hook calls return HTTP 403; no allowlist enabled.
- Security advisor unchanged: one known leaked-password protection warning. Review before production. Managed signup and Data API exposure settings were previously owner-confirmed; connector cannot independently read them now. No settings changed. Actual hosted browser/session refresh and academic allocation acceptance still pending; disposable tests are not hosted browser tests.

## Next steps

Review this synchronization PR and CI. This is historical evidence, not a pending migration to run on hosted. Do not rerun it. The catalogue is still entirely inactive, with no approved semester manifests. Separate academic source and college offering approval, reviewed publication manifest/atomic migration, and explicit publication authorization are required. No catalogue activation, Auth settings changes, new accounts, merges or deployment performed during CAT-02C.
