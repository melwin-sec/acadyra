# Roadmap

Each task needs ownership and data-preservation review. Human approval is required for merge, major architecture, destructive actions, production changes and sensitive permissions. Reuse current components and relations where safe; see [gap analysis](GAP-ANALYSIS.md) for evidence and [attendance contract](ATTENDANCE-LOGIC.md) for fixtures.

| Task | Objective / scope | Dependencies and reuse | Tests and acceptance / approval |
| --- | --- | --- | --- |
| DEV-001 | CI and security foundation; previously validated, integration unverified. | PR #4, existing CI. | Three jobs on merge candidate; verify protection; human merge approval. |
| DEV-002 | AI operating system; committed, integration pending. | DEV-001, documentation branch. | Review and merge; no deployment. |
| DEV-003 | Align v1 product and gap analysis. | DEV-002 and current source. | Traceability and diff review; human review. |
| DEV-004 | Triage and remediate core audit/security issues. | DEV-001–003; DAL and guards. | Ownership, race and configuration tests; no weakened controls; approve architecture. |
| DEV-005 | Validate CSE auth, profile and S1–S8 allocation. | DEV-004; auth and choice rules. | Source/college offerings, profile, selection, ownership and E2E cases; protect PII. |
| DEV-006 | Baseline and period/day attendance including cancellation. | DEV-005 and counting-unit decision; existing attendance/corrections. | Cutoff, atomic bulk, legacy status, races and ownership; approve migration design. |
| DEV-007 | Student timetable and exceptions. | DEV-005; existing timetable schema. | Period/lab/holiday/extra class and ownership/date tests; approve schema. |
| DEV-008 | Deterministic attendance intelligence. | DEV-006; existing summary. | All calculation fixtures, exact thresholds and unknowns; no actual-record mutation. |
| DEV-009 | Date-wise leave planner. | DEV-007–008; schedule and calculation layer. | Multiple dates, intermediate shortages, exceptions and incomplete data; prediction is non-mutating. |
| DEV-010 | Semester progression, settings and account lifecycle. | DEV-006–009; history/settings. | Archive, idempotency, S8 and privacy cases; approve retention and migration. |
| DEV-011 | Mobile UI/UX and accessibility. | DEV-005–010; existing UI. | Keyboard, contrast, 320–1440px, states and risk labels; owner accepts design. |
| DEV-012 | Browser E2E, security and performance validation. | DEV-004–011; existing CI. | Isolated accounts, multi-student denial, concurrency and agreed performance targets. |
| DEV-013 | Staging, production infrastructure, backups and monitoring. | DEV-012; CI safeguards. | Restore/rollback drills and secrets review; infrastructure approval. |
| DEV-014 | CSE v1.0 release. | DEV-013 and accepted academic/counting rules. | Full checklist and explicit production deployment/migration approval. |
| DEV-015 onward | ECE, EEE, Civil, Mechanical expansion separately. | DEV-014 and source/offerings approval. | Branch/semester data and ownership E2E before enabling each. |
