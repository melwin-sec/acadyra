# CAT-01 — CSE hosted catalogue integrity and publication preparation

Date: 2026-12-10. Base develop 42c03cfe8a5dea64f81de640b02f48488bc96e5b. Read-only hosted audit; no catalogue mutation, merge, deployment or approval. AUTH-07 core acceptance recorded separately.

## Evidence and method

Read exact candidate blob c3aee5579094c54979b963d8145a5942acbe36b9, enriched source blob ca7f7ff1a7a6d62ce75fa41a5cc2c5252a16ed7d, DB-01 validation JSON, original audit, compiler scripts/build-acadyra-fresh-install.mjs, native operations SQL, onboarding input/page and disposable smoke tests. Queried all hosted CSE rows joined to subjects. Compared each of 107 rows to candidate and enriched source plus compiler rules (code, title, type, allocation, slot, rotation key, min/max, transformed source reference/status, credit number/kind, weekly hours, course kind, attendance mode, source page, auto-enroll, full row metadata, inactive subject/mapping, empty companion list). Numeric strings normalized to numbers; JSON key order ignored. Zero mismatches, zero extra/missing mappings. All 132 unique semester/code source mappings accounted for by 107 runtime + 25 exclusions; no overlaps. 101 distinct subjects (79 theory, 11 combined, 11 practical). 26 source choice groups, not 26 implemented runtime slots. Exclusions: 15 outbound electives, 3 MOOCs, 5 project pathways, 2 delivery variants.

Hosted branch CSE remains draft/inactive; recorded source_verification hash_matched and pinned source SHA-256 3b2873db3c34b60955857bf679e74e1e3a424d5fb50d2715e79674a9d43f8b25; 105 runtime rows source_verified, 2 conflict_review_required. Credits: 95 fixed, 11 conditional base 3 with provenance, 1 unavailable. These are import compiler transformations, not new academic approval. All 107 rows and 101 subjects inactive. One approved user/profile/session, no enabled allowlist, zero semesters/attendance, 12 RLS tables; no hosted writes.

The original 12-page PDF is absent from the current Git tree; historical validation.json records the prior hash/page review, not an independently repeated check. University curriculum landing page https://ktu.edu.in/academics/branchcurriculum/hardcoded-btech returned a JavaScript-only page; Mangalam PDF https://www.mangalam.ac.in/assets/academics/curriculum/Computer_Science_and_Engg.pdf was inaccessible. St Thomas college-hosted copy https://stthomaskannur.ac.in/stm2/files/Btech_Curriculum_2024.pdf provided CSE text, including printed pp.1–4 and 5–8; screenshot retrieval failed. Text supports S1/S2 independent science/wellness rotations, S3/S4 humanities rotation, S3/S6 semester-table titles, earlier elective-title corrections and PECST749 basket credit discrepancy. It does not establish latest official revision or current Mangalam offering. No conflicts silently cleared.

## Inventory

| Semester | Mappings | Fixed | Rotational options | Elective options | Allocated by candidate* |
|---|---:|---:|---:|---:|---:|
| S1 | 9 | 5 | 4 | 0 | 7 |
| S2 | 10 | 6 | 4 | 0 | 8 |
| S3 | 9 | 7 | 2 | 0 | 8 |
| S4 | 18 | 6 | 2 | 10 | 8 |
| S5 | 15 | 6 | 0 | 9 | 7 |
| S6 | 16 | 6 | 0 | 10 | 7 |
| S7 | 21 | 1 | 0 | 20 | 3 |
| S8 | 9 | 0 | 0 | 9 | 1 |

*Fixed plus one per represented slot; not a certified complete semester workload. S1/S2 rotations are separate science/wellness slots; S3/S4 HMC rotation; PE1–6 are individual programme-elective slots. Never auto-enrol alternatives. Completion-only Digital 101 and non-default requirements remain provenance, not default attendance rows.

## Publication blockers

1. GAEST305 (S3, source physical p4) and GAEST605 (S6, p6): semester table titles differ from ESC summary. Preserve current conflict flags until authoritative evidence. PECST528, PECST753, PECST756 historical transcription corrections already incorporated; do not regress.
2. PECST749 S7 credit conflict (basket 5, requirement 3), keep null; PE6 S8 printed slot A/B discrepancy, retain internal PE6 until verified. Credit resolution is not needed for arithmetic of attendance but cannot be claimed as verified credit.
3. S6–S8 require incoming external or industry-linked electives; excluded outbound CSE electives cannot substitute. S7/S8 require project/internship pathways with linked constraints, approved HMC delivery and actual college registration. S7/S8 candidate allocation of only 3/1 subjects demonstrates incompleteness. No placeholder official codes.
4. Confirm college actual offerings/rotations, lecture/lab attendance units, linked subjects, optional minor/honours/remedial and non-timetabled courses. All companion arrays currently empty, not proof none required. Keep timetable student-managed.
5. Current UI and input validation accept S1–S5 only. SQL start_semester accepts S1–S8 if active and verified rows exist, enforces cardinality among active rows but does not independently validate the completeness of an approved semester manifest. Inactive missing fixed/choice rows could silently disappear from allocation; partial activation must never be used to bypass conflicts. Rotation suggestions are advisory, not hard no-repeat enforcement; college decision needed. Scope guard must be enforced server-side and tested independently of UI before publication. Do not merely expand selector to S8.
6. Existing cse-test-publish.sql is disposable-only; it forces synthetic source status/hash and activates all S1–S5 (61 rows) for tests, not a hosted publication candidate. Current green disposable tests prove behavior, not source accuracy. Never run it hosted.

## Proposed controlled pilot (not authorized)

Review cat01-pilot-review.json: S1/S2 whole candidate semesters only, 19 mappings / 15 unique subjects, expected 7/8 per student. This scope is a proposed low-complexity starting point, not owner-approved and not a substitute for current semester need. S4/S5 could follow after actual offered elective and HMC approval; S3 blocked by conflict; S6–S8 blocked by incompleteness. Do not activate S1/S2 until evidence and complete-semester guard pass.

Next steps: obtain original or current authoritative curriculum and Mangalam registered course/rotation/counting evidence; agree exact scope; reconcile candidate without marking unverified records verified; implement server-side supported-semester completeness and eligibility guards (with smallest architecture change); run disposable SQL/RLS/native browser tests for expected allocation, missing fixed/choice rows, invalid selections, unoffered alternatives, unauthorized account, unsupported semester, archived history and two-student independence. Prepare separately reviewed atomic recorded migration only after gates; use exact approved semester/code keys and pre/post checks of counts, status, permissions and unchanged student data. No blind all-row activation; no reuse of test seed; no direct hosted SQL from this document. Require explicit approval before publication. Verify authenticated actual allocation after publication; close signup; preserve existing test user and profile. Full historical migration-chain replay and hosted session refresh remain independent gates.

Conclusion: CAT-01 structural audit PASS; academic validation and publication BLOCKED pending source/college evidence and allocation guard. No data, schema, application code, or deployment changes.
