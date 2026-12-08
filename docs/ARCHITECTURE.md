# Architecture

This describes the PR #4 dependency head, not a production deployment guarantee. `src/app` is a Next.js App Router application; `src/components` supplies React UI, `src/app/actions` server actions, and `src/app/api/v1/attendance` REST endpoints. Shared domain and server code lives under `src/lib`. `prisma` contains the PostgreSQL schema, migrations and invariant tests; `scripts` contains guarded local tooling; `data/academic-sources` contains source transcriptions.

Supabase Auth handles sign-in and session cookies; the server DAL verifies claims and resolves the application user and student profile. Actions and attendance handlers validate inputs; attendance repository queries enforce owner context. See `src/lib/auth`, `src/lib/supabase`, and `src/lib/attendance`. User data must not be inferred from client-provided identity.

Prisma stores users, profiles, branch-scoped subjects, curriculum revisions and choice groups, plus enrollment, term, offering, class session, attendance and correction records. Student onboarding and subject selection resolve the CSE branch and semester; existing enrollment relations support saved attendance and history. The CSE seed builds a versioned catalogue from a local transcription, with guarded publication logic. Its publication state is not proof of official source verification or college offering.

Attendance flows from the authenticated actor through the API handler to ownership-scoped repository queries. Summaries count recorded PRESENT and LATE as attended, ABSENT as absent, and exclude EXCUSED from the denominator; no recorded denominator yields null. Database `DATE` and `TIME` handling requires explicit tests.

`DATABASE_URL` is the runtime connection; `MIGRATION_DATABASE_URL` is read by `prisma.config.ts`. Guarded npm migration commands allow local hosts, while the CSE seed additionally requires database `acadyra_test`. These checks are not a substitute for isolating networks and credentials. CI uses disposable PostgreSQL and placeholders. Production infrastructure and a release process are proposed, not established by this document.

## Proposed v1 architecture (not implemented)

Introduce a reconciled cutoff-dated per-subject baseline without fictional sessions; combine it with subsequent actual records while preventing overlap. Extend schedule data for student-owned periods, holidays, extra classes and exceptions; scheduled events alone never count as attendance. A deterministic pure calculation layer consumes confirmed totals and hypothetical schedules, applying target comparisons per subject. Leave simulations remain separate from actual records and flag missing data. Explicit semester instances must preserve prior enrollment, baseline, schedule and attendance. Migration and ownership design require review. Use Asia/Kolkata calendar dates throughout and test date-only serialization and midnight boundaries. See [domain contract](ATTENDANCE-LOGIC.md) and [data gaps](GAP-ANALYSIS.md).
