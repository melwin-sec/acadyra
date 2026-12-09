# FR-06A — CSE catalogue source audit (not an import)
Status: draft; no seed or publication authorized until FR-05 acceptance.

## Evidence
- Existing repository transcription: data/academic-sources/ACADYRA_KTU_2024_CSE_S1-S8_Course_Catalogue.txt.
- Existing derived JSON: data/academic-catalogue/ktu-2024-cse.json. It explicitly describes itself as unverified.
- University-branded B.Tech Curriculum 2024, CS Group A, college-hosted copies: https://www.mangalam.ac.in/assets/academics/curriculum/Computer_Science_and_Engg.pdf and https://stthomaskannur.ac.in/stm2/files/Btech_Curriculum_2024.pdf (CSE section at front).
- Official university catalogue landing page: https://ktu.edu.in/academics/branchcurriculum/hardcoded-btech (JavaScript-only in current retrieval). Text of college-hosted copies was retrievable, but PDF page-image retrieval failed. Confirm current official revisions and visually check tables before publication.

## Inventory
Existing JSON contains 128 semester subject entries, 121 distinct raw code strings (not normalized subject count). S1–S8 counts: 10, 11, 9, 18, 16, 21, 27, 16. S7/S8 combine alternative project codes; existing entries include outbound open-elective offerings. These counts must not be interpreted as approved student offerings.

## Required decisions and source-backed transformations
- Printed pages 1–2: S1/S2 slot B is a choose-one science rotation, GAPHT121 or GXCYT122. Slot I is a separate choose-one wellness rotation, UCHWT127 or UCHUT128. Current JSON incorrectly permits zero to four combined selections. Replace with two separate required slots, same rotation key per pair across S1/S2. Both source copies support GXCYT122 and UCSEM129; verify final revision before clearing source warnings. Digital 101 is a flexible S1/S2 online course, not a compulsory weekly attendance period; retain catalogue metadata and avoid automatic timetable allocation.
- Printed page 3: S3/S4 HMC is a choose-one complementary rotation. Confirm actual assignment; do not force earlier choice when history absent.
- Printed pages 3–8: programme electives are slot-based; choose approved actual course, never auto-enroll all options or slot placeholders.
- Printed pages 5 and 7: open electives are offered by other departments. CSE-listed OECST61N/72N/83N option codes are not automatically eligible for CSE students. Obtain other-department offering lists or student-confirmed college course details. No fabricated official course codes.
- Printed pages 6–8: S7/S8 internship/project choices use separate codes and span semesters; never make combined slash-delimited code an official subject, never silently allocate all alternatives, and verify pathway rules before activation.
- HMC options without codes, VAC, bridge/induction, industrial activity, and other variable non-timetabled requirements need explicit handling. Preserve source information; do not manufacture official subjects or mark as fixed regular attendance. Existing personal custom subjects can represent actual college-assigned classes, but cannot silently satisfy a required official choice without a reviewed rule.
- Distinguish theory, practical and combined using source L-T-P-R rows, not code suffix alone. Timetable stays manual; student chooses laboratory counting mode.

## Acceptance before import
1. Verify exact-head native CI, generated types and security review.
2. Confirm current university source/version, all eight semester tables and elective appendices, cross-department offerings and pathway rules.
3. Create a source-referenced normalized manifest with explicit exclusion/unresolved reasons; do not reuse the old JSON as a publication seed.
4. Dry-run and validate fixed courses, required choices, duplicates, source provenance, and two-student independence on disposable Supabase.
5. Only then publish the verified CSE catalogue to a test environment. No production changes under this task.
