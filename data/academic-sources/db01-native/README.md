# DB-01 native CSE catalogue review

This package is a review-stage extraction of the KTU B.Tech 2024 CSE Group A
curriculum. The pinned source is `data/academic-sources/cse.pdf`, whose SHA-256
is `3b2873db3c34b60955857bf679e74e1e3a424d5fb50d2715e79674a9d43f8b25`.
The PDF was checked against that hash before reconciling this package.

## Evidence and reconciliation

- The 132 semester/code mappings and all 26 choice groups reconcile with the
  older `data/db_01/catalogue.json`; all original mapping fields match except
  that the PDF review resolves the earlier PECST528, PECST753, and PECST756
  conflict statuses.
- `catalogue_enriched.json` preserves all 132 semester/source mappings, their
  printed page references, L-T-P-R evidence where printed, credits, course
  kind, attendance mode, choice groups, and review notes.
- All 132 source code/title pairs were checked against their cited PDF pages.
  The three earlier transcription conflicts PECST528, PECST753, and PECST756
  are confirmed by the elective tables. GAEST305 and GAEST605 remain unresolved:
  the semester-table titles conflict with the ESC summary on printed page 10.
- L-T-P-R is present for 129 mappings. The three completion-only MOOC rows do
  not have a timetable L-T-P-R tuple. UCHUT347 shares the grouped HMC source
  row with UCHUT346; its tuple is inherited from that printed row.
- `native_candidate.json` maps 107 attendance-oriented semester rows to 101
  distinct subjects. The semester row counts are S1–S8:
  **9, 10, 9, 18, 15, 16, 21, 9**.
- The subject types derived from L-T-P-R are 79 theory, 11 practical, and 11
  combined. The 107 rows allocate as 37 fixed, 12 rotational, and 58 elective
  alternatives.
- The other 25 source mappings remain in the candidate's exclusions and in the
  full catalogue provenance: MOOCs/completion-only courses, outbound open
  electives (15), MOOCs (3), project/internship paths (5), and HMC delivery
  variants (2) that are not default CSE attendance subjects.
- Course types are derived from L-T-P-R, not copied from unverified labels.
  Credit amounts remain nullable when unsupported. Eleven programme-elective
  alternatives have conditional `[3, 5]` credits; the runtime stores base 3
  with conditional provenance. PECST749 remains credit-unavailable because
  its elective basket says 5 while the programme requirement says 3.

## Allocation and publication

The candidate retains compulsory fixed subjects, S1/S2 science and wellness
rotations, the S3/S4 humanities rotation, and six programme-elective groups.
Elective alternatives are not all compulsory or auto-enrolled. The runtime
must track only a student's fixed/registered subjects and explicitly chosen
options. MOOCs, completion-only requirements, external open electives, and
project/internship paths are retained for provenance but are not inserted as
attendance curriculum rows.

The S8 PE6 source slot is A in the semester table and B in the elective basket.
Both values remain in source provenance; the candidate uses the internal key
`PE6` without asserting either printed slot as authoritative. PECST749's credit
conflict is separate. GAEST305 and GAEST605 are the only remaining unresolved
course-title conflicts.

`validation.json` records the review evidence and blockers. The catalogue and
all seeded rows must stay inactive/draft; publication is blocked pending
resolution of source conflicts and college approval of subject registration,
choice, and delivery rules. This package is not authority to enroll students
or publish a live catalogue.

`scripts/build-acadyra-fresh-install.mjs` consumes this package and the
Foundation v2 schema sources to deterministically generate
`ACADYRA_FRESH_INSTALL.sql`. That combined script is for a guarded, disposable
local database only. It is not a hosted Supabase migration or installer.
