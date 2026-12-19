# Status

## Current baseline — 2026-12-10

ACADYRA V1 is live with open Google registration. The owner reported six successful registration checks, including new-account onboarding, existing-account continuity and cross-student attendance isolation. The hosted hook migration was recorded as 20261210141657 and is synchronized by the V1-FINAL closure PR. See [release notes](releases/v1.0.0.md) and [backup and recovery runbook](v1-backup-recovery.md).

Development is feature-frozen. The existing live application commit is e035737; release-closure documentation and migration synchronization do not require a redeploy or another hosted migration. Final closure CI, owner review, tag creation, operational backup/restore and data-lifecycle procedures remain outstanding. The catalogue supports official CSE S1–S2 only.

The original status below is historical and does not describe the current runtime or authorization to operate on production.

## Historical snapshot

Snapshot: 2026-12-07. This documentation branch is based on PR #4 head `3fa0410`; PR #4 targets `develop`, remains open and draft, and is a dependency of this documentation. Remote `develop` was `9648ba3` and `main` was `d66d2c6` at inspection. Verify current refs and checks before review or merge.

PR #4 CI run [47865928954](https://github.com/melwin-sec/acadyra/actions/runs/47865928954) reported success for quality/build, PostgreSQL invariants/catalogue, and dependency/secret checks. This is evidence about that commit and CI environment, not production or browser end-to-end validation. On this documentation worktree, `npm test` passed 157 tests across 21 files on 2026-12-07.

Implemented: authenticated student flows, CSE-oriented profile/subject selection, persisted attendance, and a CSE catalogue seed. Pending: PR review, source verification, complete CSE student-flow validation, department expansion, production security and release readiness. See [audit](AUDIT.md) and [roadmap](ROADMAP.md).

DEV-003 aligns owner-approved v1 requirements and records current gaps; it adds no features. PR #4 remains an unmerged dependency of the documentation branch. The DEV-003 documentation worktree ran `npm test`: 157 tests passed across 21 files on 2026-12-07; no browser E2E or database integration was run in DEV-003. Next: DEV-004 core audit remediation, then DEV-005 CSE authentication/profile/allocation validation. See [gap analysis](GAP-ANALYSIS.md).
