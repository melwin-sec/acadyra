# ACADYRA Database Architecture

## Overview

The database foundation is implemented with Prisma 7.10.1 and PostgreSQL. The Prisma client is server-only and initialized in `src/lib/prisma.ts`.

The initial migration is:

- `prisma/migrations/20261121190000_initial_database/migration.sql`

No database connection is required to validate or generate the schema.

## Models

- Identity and access: `User`, `StudentProfile`, `Role`, `UserRole`
- Institution: `University`, `College`, `Programme`, `Branch`
- Catalogue: `Regulation`, `Semester` is represented as an integer on `CurriculumSubject`, `Subject`, `Curriculum`, `CurriculumSubject`
- Enrollment: `StudentEnrollment`, `AcademicTerm`, `StudentTermRegistration`, `CourseOffering`, `SubjectEnrollment`
- Attendance: `ClassSession`, `AttendanceRecord`, `AttendanceCorrection`
- Timetable: `Timetable`, `TimetableEntry`, `TimetableException`
- Governance: `DataSource`, `VerificationRecord`, `AuditLog`

## Identity boundary

`User.authId` is reserved for the Supabase Auth UUID or identity identifier. No Supabase credentials or Supabase Auth implementation are included in this stage.

## Referential design

Historical academic records use `RESTRICT` on parent deletion. Timetable child entries and exceptions use `CASCADE`, because they are subordinate timetable details. User-role assignments use `CASCADE` for a role assignment without deleting the user or role.

## Constraints

- Curriculum versions are unique across regulation, branch, and integer version.
- Subject codes and most institution codes are unique.
- Course offerings are unique across term, subject, and section. A supplemental partial unique index treats `NULL` sections as equal, allowing at most one default-section offering per term and subject.
- Class sessions are unique across course offering, date, start time, and end time.
- One subject enrollment is allowed once per term registration and course offering.
- One attendance record is allowed for a subject enrollment and class session.
- Composite foreign keys connect attendance to matching course offerings and subject enrollments.
- Composite foreign keys connect course-offering term context to term registrations.
- Student, college, branch, and institution indexes support history and ownership lookups.
- Academic term and student-enrollment date ranges use PostgreSQL `DATE`.

## PostgreSQL constraints requiring later enforcement

Prisma cannot express all cross-table business rules. Use database triggers or transactional validation for:

1. Timetable exception dates within the owning academic term.
2. A timetable's student, enrollment, academic term, and curriculum remain compatible.

The migration now enforces date and time range CHECK constraints for academic terms, student
enrollment periods, class sessions, and timetable entries. Composite foreign keys enforce that
subject-enrollment term registrations and course offerings share a term, and that attendance
records connect a subject enrollment and class session from the same course offering. Prisma's
`@@unique` declaration enforces uniqueness for non-NULL sections; the follow-up migration adds a
partial unique index for the NULL/default section case because Prisma 7.10.1 cannot express
NULL-equal uniqueness in the schema.

Curricula may be edited while not published and may transition into `PUBLISHED`. Direct insertion
as `PUBLISHED`, updates or deletes of an already-published curriculum, and insert/update/delete
operations that affect subjects in a published curriculum are rejected. This includes moving a
subject out of a published curriculum. The follow-up migration uses row locks while checking
curriculum status so concurrent publication cannot bypass the subject guard.

## Supabase and pooling

Use separate environment variables:

- `DATABASE_URL`: runtime connection. On Vercel, prefer the Supabase transaction pooler port `6543`, with `pgbouncer=true` and an appropriate low `connection_limit`.
- `MIGRATION_DATABASE_URL`: direct Supabase PostgreSQL connection port `5432`, used only by Prisma migration commands.

Never use `DATABASE_URL` or `MIGRATION_DATABASE_URL` in browser code. Migration credentials must not be exposed to the application runtime.

Prisma's runtime client uses `@prisma/adapter-pg` in `src/lib/prisma.ts`.

## RLS and roles

RLS is not implemented in this stage because the production runtime role and authenticated `auth.uid()` mapping are not established. Prisma does not automatically become RLS-safe merely by using Supabase.

Before enabling RLS:

1. Decide whether Prisma connects with a dedicated role or the Supabase service role.
2. Map application users to Supabase Auth identities.
3. Add narrowly scoped policies for owned student records.
4. Test policies against pooled and direct connections.
5. Keep migration and schema-owner roles separate from browser-facing runtime roles.

## Local setup

Create local environment files:

```powershell
Copy-Item .env.example .env
```

Set `DATABASE_URL` and `MIGRATION_DATABASE_URL` to a disposable local or development PostgreSQL database. Never use a production URL for experimental changes.

Install dependencies:

```powershell
npm install
npx prisma validate
npx prisma generate
```

Apply the migration to a disposable development database:

```powershell
$env:MIGRATION_DATABASE_URL="<development-direct-connection>"
npx prisma migrate deploy
```

For interactive local migration development:

```powershell
$env:MIGRATION_DATABASE_URL="<development-direct-connection>"
npx prisma migrate dev
```
