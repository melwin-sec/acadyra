# CAT-03A — CSE academic scope review (2026-12-10)

Base develop 4cf8a523f9fcd537e19eda665c8129727889042b. PR #73 merged; all six PR jobs and final post-merge application CI passed. Read-only hosted inspection confirms three recorded migrations, CAT-02C worker/guard fingerprints, zero approved manifests, zero active branches/subjects/mappings, zero enabled allowlist entries, 1 user/profile, zero semesters/attendance, 12 RLS tables. All 107 hosted semester/code mappings match the native candidate's name, type, allocation, slot, rotation key and min/max; companion arrays are empty. This is integrity evidence, not publication approval.

## Sources and limitations

- University-authored CSE Group A 2024 curriculum, affiliated college copy: https://stthomaskannur.ac.in/stm2/files/Btech_Curriculum_2024.pdf ; CSE occupies first 12 physical pages, printed pp.1–11 after cover. S1/S2 printed p1 and S3/S4 printed p3 visually inspected; relevant other pages read via extracted text, screenshots unavailable. Original pinned cse.pdf absent from Git; exact original hash not independently rechecked and latest KTU revision not established.
- Mangalam curriculum listing https://www.mangalam.ac.in/academics/curriculum ; its CSE PDF indexed but direct retrieval unavailable: https://www.mangalam.ac.in/assets/academics/curriculum/Computer_Science_and_Engg.pdf . Listing does not establish actual class/division offerings.
- KTU institutional course selection guidance https://app.ktu.edu.in/eu/anon/institutionFAQ.htm distinguishes approved curriculum options from institution-selected courses and actual student enrolment.
- Group A S3 title corroborated by university general curriculum, SCMS-hosted copy printed p7 (physical p8): https://www.scmsgroup.org/sset/wp-content/uploads/2024/08/KTU-B.-Tech_-Curriculum_-2024.pdf#page=8 ; supplementary course-specific syllabus mirror https://ktuspecial.in/wp-content/uploads/ktu-syllabus/2024/Computer_Science_and_Engineering/S3/syllabus/GAEST305_Digital_Electronics_and_Logic_Design_Syllabus.pdf . Mirror is not official KTU website. Current S6 syllabus listings use both GAEST605 and GXEST605; do not infer a code migration.

## Decisions

GAEST305: Group A semester table and course-specific syllabus support Digital Electronics & Logic Design, not the generic summary title. Recommend clearing conflict only in a separately reviewed S3 publication/reconciliation migration after scope approval. No source flag changed in CAT-03A. GAEST605: CSE semester table printed p5 supports Design Thinking and Product Development; summary printed p9 says Design Thinking and Creativity; GXEST605 code also appears in third-party syllabus listings. Retain conflict until official applicable syllabus/registered code is supplied. PECST528, PECST753 and PECST756 existing corrections corroborated by printed pp5/7; no change. PECST749 printed p7 credits 5 versus PE requirement 3 in summary; keep unavailable, no credit calculation. S8 printed p8 table A versus basket B: retain PE6 as internal choice key, not an academic slot assertion.

## Completeness for attendance, not degree-credit certification

| Semester | Mappings | Fixed | Rotation slots | PE slots | Candidate allocated | Review disposition |
|---|---:|---:|---:|---:|---:|---|
| S1 | 9 | 5 | 2 | 0 | 7 | Proposed pilot |
| S2 | 10 | 6 | 2 | 0 | 8 | Proposed pilot |
| S3 | 9 | 7 | 1 | 0 | 8 | Complete structure; GAEST305 evidence supports later flag reconciliation; actual HMC/optional registration needed |
| S4 | 18 | 6 | 1 | 1 | 8 | Complete candidate structure; actual HMC and PE1 offerings needed |
| S5 | 15 | 6 | 0 | 1 | 7 | Complete candidate structure; actual PE2 offerings needed |
| S6 | 16 | 6 | 0 | 1 | 7 | Missing incoming OE/ILE1 and unresolved code/title |
| S7 | 21 | 1 | 0 | 2 | 3 | Missing incoming OE/ILE2, HMC and project/internship delivery |
| S8 | 9 | 0 | 0 | 1 | 1 | Missing incoming OE/ILE3, HMC and project/internship delivery |

S1–S5 structural attendance coverage does not imply college registration or university credit completion. S6–S8 remain blocked, including backend supported-semester limit. The 25 excluded source rows (3 completion-only MOOCs, 15 outbound open electives, 5 project paths, 2 delivery variants) are retained in provenance. Do not automatically enrol all elective alternatives. Do not substitute outbound CSE electives for incoming ones. Do not fabricate codes or use credits as attendance period counts.

## Exact first publication candidate

Review cat03a-s1-s2-publication-review.json. Proposed CSE S1/S2 only: 19 semester/course mappings, 15 distinct subjects, 7/8 default student subjects respectively. Two independent required choices each semester (science and wellness), one registered option per slot. Across S1/S2 choose complementary options in line with actual registration; current complementary suggestion is advisory, not a hard cross-semester rule. Digital 101 is not a default daily attendance subject. GXEST104 is a single course with two parts. Confirm actual laboratory attendance units and whether optional registered courses should be tracked separately.

The proposed manifest is generated from reviewed static repository rows and compared against hosted inactive records, not generated from whatever rows happen to be active. Its arrays match the existing guard exactly. 88 other mappings and 86 other unique subjects would remain inactive; no approved manifest is installed today. No SQL included; no academic flags changed. The owner may prioritize another complete semester after evidence, particularly their actual semester.

## Next gate

Obtain owner/college confirmation of applicable curriculum and actual registration/rotation options, lab counting convention and optional subjects. Avoid new catalogue architecture. After exact scope approval, prepare a separate atomic publication candidate and run disposable positive/negative tests (all four independent science/wellness combinations, complementary S2, incomplete catalogues, unsupported semesters, wrong choices, no cross-student writes). Require explicit hosted publication authorization. Keep registration closed; preserve user/profile, RLS, migration history and all nonselected rows. No hosted mutation, merge or deploy performed.
