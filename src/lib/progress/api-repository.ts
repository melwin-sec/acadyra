import "server-only";

import type { Prisma, PrismaClient } from "@prisma/client";
import type { AttendanceSubjectOption } from "../attendance/api-contract";
import {
  calculatePersistedAttendanceSummary,
  type AttendanceStatusCount,
} from "../attendance/attendance-summary";
import type { AcademicProgressView } from "./api-contract";
import {
  ProgressContextNotFoundError,
  type ProgressActor,
  type ProgressFilters,
  type ProgressReader,
} from "./api-handlers";

export type ProgressDatabase = Pick<
  PrismaClient,
  "studentTermRegistration" | "attendanceRecord"
>;

const progressRegistrationInclude = {
  academicTerm: { select: { id: true, name: true, startsOn: true, endsOn: true } },
  studentEnrollment: {
    select: {
      curriculumId: true,
      programmeId: true,
      branchId: true,
      curriculum: {
        select: {
          branchId: true,
          status: true,
          programmes: { select: { programmeId: true } },
          subjects: { select: { subjectId: true, semester: true } },
        },
      },
    },
  },
  subjectEnrollments: {
    where: { status: { in: ["REGISTERED", "AUDIT"] } },
    include: {
      courseOffering: {
        select: {
          subjectId: true,
          section: true,
          subject: { select: { id: true, code: true, name: true } },
        },
      },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  },
} satisfies Prisma.StudentTermRegistrationInclude;

function dateString(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function subjectOption(
  registration: Prisma.StudentTermRegistrationGetPayload<{
    include: typeof progressRegistrationInclude;
  }>,
  enrollment: Prisma.StudentTermRegistrationGetPayload<{
    include: typeof progressRegistrationInclude;
  }>['subjectEnrollments'][number],
): AttendanceSubjectOption {
  const studentEnrollment = registration.studentEnrollment;
  const curriculum = studentEnrollment.curriculum;
  const curriculumMatches =
    curriculum &&
    curriculum.branchId === studentEnrollment.branchId &&
    curriculum.status === "PUBLISHED" &&
    curriculum.programmes.some(
      ({ programmeId }) => programmeId === studentEnrollment.programmeId,
    );
  const curriculumSubject = curriculumMatches
    ? curriculum.subjects.find(
        ({ subjectId }) => subjectId === enrollment.courseOffering.subjectId,
      )
    : undefined;

  return {
    subjectEnrollmentId: enrollment.id,
    subjectId: enrollment.courseOffering.subjectId,
    subjectCode: enrollment.courseOffering.subject.code,
    subjectName: enrollment.courseOffering.subject.name,
    section: enrollment.courseOffering.section,
    academicTermId: registration.academicTermId,
    academicTermName: registration.academicTerm.name,
    termStartsOn: dateString(registration.academicTerm.startsOn),
    termEndsOn: dateString(registration.academicTerm.endsOn),
    semester: curriculumSubject?.semester ?? null,
  };
}

export function createProgressRepository(database: ProgressDatabase): ProgressReader {
  return {
    async list(actor: ProgressActor, filters: ProgressFilters) {
      const registrations = await database.studentTermRegistration.findMany({
        where: {
          status: "REGISTERED",
          studentEnrollment: {
            studentProfileId: actor.studentProfileId,
            status: "ACTIVE",
          },
          ...(filters.studentEnrollmentId
            ? { studentEnrollmentId: filters.studentEnrollmentId }
            : {}),
          ...(filters.academicTermId
            ? { academicTermId: filters.academicTermId }
            : {}),
        },
        include: progressRegistrationInclude,
        orderBy: [{ registeredAt: "desc" }, { id: "asc" }],
      });

      if (
        (filters.studentEnrollmentId || filters.academicTermId) &&
        registrations.length === 0
      ) {
        throw new ProgressContextNotFoundError();
      }
      if (registrations.length === 0) return [];

      const enrollmentIds = registrations.flatMap((registration) =>
        registration.subjectEnrollments.map(({ id }) => id),
      );
      const grouped = enrollmentIds.length
        ? await database.attendanceRecord.groupBy({
            by: ["subjectEnrollmentId", "status"],
            where: {
              reportingUser: { studentProfile: { id: actor.studentProfileId } },
              subjectEnrollmentId: { in: enrollmentIds },
            },
            _count: { _all: true },
          })
        : [];
      const countsByEnrollment = new Map<string, AttendanceStatusCount[]>();
      for (const count of grouped) {
        const values = countsByEnrollment.get(count.subjectEnrollmentId) ?? [];
        values.push({
          subjectEnrollmentId: count.subjectEnrollmentId,
          status: count.status,
          count: count._count._all,
        });
        countsByEnrollment.set(count.subjectEnrollmentId, values);
      }

      return registrations.map((registration): AcademicProgressView => {
        const subjects = registration.subjectEnrollments.map((enrollment) =>
          subjectOption(registration, enrollment),
        );
        const counts = subjects.flatMap(
          (subject) => countsByEnrollment.get(subject.subjectEnrollmentId) ?? [],
        );
        return {
          studentEnrollmentId: registration.studentEnrollmentId,
          academicTermId: registration.academicTermId,
          academicTermName: registration.academicTerm.name,
          curriculumId: registration.studentEnrollment.curriculumId,
          attendance: calculatePersistedAttendanceSummary(subjects, counts),
        };
      });
    },
  };
}
