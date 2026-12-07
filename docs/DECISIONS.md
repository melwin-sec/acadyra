# Architecture decisions

Record each decision with an ID, date, status (proposed, accepted, superseded), context, decision, consequences, evidence and links to replacements. Do not backdate a decision or infer approval from code alone. Existing detailed database rationale is in [ADR-001](architecture/ADR-001-database-foundation.md).

## Observed implementation decisions (approval history unverified)

- Next.js App Router, React, TypeScript and Tailwind implement the web application; Supabase Auth and PostgreSQL with Prisma implement identity and persistence (`package.json`, `prisma/schema.prisma`).
- Attendance uses enrollment, offering, session, record and correction relations; ownership is enforced in server queries (`src/lib/attendance/api-repository.ts`).
- Curriculum choice groups distinguish selections from compulsory courses; CSE seed publication uses revisions (`scripts/seed-cse-catalogue.mjs`).
- CI uses Node 22 and disposable PostgreSQL, with dependency and secret checks (`.github/workflows/ci.yml`). This implementation is pending PR #4 merge.

## Proposed or unresolved

- Production hosting, deployment and migration approvals, backup/restore policy, retention, and student data deletion are not established here.
- Official verification standards for transcribed curricula, college offerings, and expansion beyond CSE require explicit decisions.
