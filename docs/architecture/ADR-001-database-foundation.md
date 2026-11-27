# ADR-001: ACADYRA Database Foundation

## Status

Accepted

## Context

ACADYRA needs a versioned, auditable PostgreSQL foundation for institutional catalogue data, student enrollment history, attendance, timetables, and governance. Authentication will be added later by Supabase Auth.

## Decision

- Use Next.js 16 with Prisma ORM and Supabase PostgreSQL.
- Use one PostgreSQL schema modeled in `prisma/schema.prisma`.
- Use UUID primary keys and UTC-capable `TIMESTAMPTZ` columns.
- Use PostgreSQL enums for the controlled application states.
- Preserve enrollment history with immutable historical links; use `RESTRICT` instead of cascading academic or identity records.
- Keep curriculum subjects separate from subject identity and represent each curriculum version independently.
- Keep recurring timetable entries separate from dated class sessions.
- Keep academic results and grading out of this stage.
- Use composite foreign keys for course-offering compatibility where Prisma relationships support them.
- Use a direct migration connection and a pooled runtime connection.
- Defer RLS policy implementation because Prisma connection roles and Supabase policies have not yet been validated.

## Consequences

Future authentication can map a Supabase Auth identity to `User.authId` without storing credentials or service-role keys in the application.

Published curricula require application or database policy enforcement to prevent mutation. This migration establishes status and version constraints but cannot by itself prevent every update.

Several cross-model invariants require application transactions or PostgreSQL constraints:

- A subject enrollment must belong to the academic term of both its term registration and course offering.
- A student enrollment and term registration must share compatible academic context.
- A timetable belongs to the matching student, enrollment, term, and optional curriculum.
- Attendance subject enrollments and class sessions must share the same course offering.
- Student and academic-term date ranges are enforced with PostgreSQL CHECK constraints.
- Published curricula and their curriculum subjects are protected by PostgreSQL triggers.

RLS must be designed for the exact runtime role and migration role strategy in a later security stage.
