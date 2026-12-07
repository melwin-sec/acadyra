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

## Owner-confirmed product decisions: v1.0 (DEV-003)

1. Mangalam College only initially.
2. Ezygo totals are entered manually; no credentials, scraping or automatic sync.
3. Profile: name, college, branch, semester, batch and division.
4. Auto-allocate compulsory subjects and permit applicable choices.
5. Support period-wise and whole-day attendance.
6. Student statuses: Present, Absent, Cancelled.
7. Default 75% target; higher personal targets allowed.
8. Students create their weekly timetable.
9. Provide safe class counts and date-wise leave planning.
10. Accept existing attended/conducted totals as a baseline.
11. Archive prior semester attendance on explicit progression.
12. Mobile-first responsive web is the primary platform.

These define behavior, not an approved schema or migration. Counting unit (period, contact hour or grouped lab), working days/periods, college elective offerings, official CSE verification, duty leave/relaxation, hosting, production DB release, retention/deletion/export and final mobile design remain unresolved. Legacy LATE/EXCUSED handling needs a backward-compatible design.
