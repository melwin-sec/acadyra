import "server-only";

import type { Prisma, PrismaClient } from "@prisma/client";
import type { TimetableView } from "./api-contract";
import {
  TimetableContextNotFoundError,
  type TimetableActor,
  type TimetableFilters,
  type TimetableReader,
} from "./api-handlers";

export type TimetableDatabase = Pick<
  PrismaClient,
  "studentTermRegistration" | "timetable"
>;

const timetableInclude = {
  academicTerm: { select: { id: true, name: true } },
  entries: {
    include: {
      courseOffering: {
        select: {
          id: true,
          academicTermId: true,
          section: true,
          subject: { select: { id: true, code: true, name: true } },
          subjectEnrollments: {
            select: { termRegistrationId: true },
          },
        },
      },
    },
    orderBy: [{ weekday: "asc" }, { startTime: "asc" }, { id: "asc" }],
  },
  exceptions: {
    orderBy: [{ exceptionDate: "asc" }, { id: "asc" }],
  },
} satisfies Prisma.TimetableInclude;

const weekdayNames = {
  MONDAY: "monday",
  TUESDAY: "tuesday",
  WEDNESDAY: "wednesday",
  THURSDAY: "thursday",
  FRIDAY: "friday",
  SATURDAY: "saturday",
  SUNDAY: "sunday",
} as const;

const exceptionNames = {
  CANCELLED: "cancelled",
  RESCHEDULED: "rescheduled",
  ROOM_CHANGED: "room_changed",
} as const;

function dateString(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function timeString(value: Date): string {
  return `${String(value.getUTCHours()).padStart(2, "0")}:${String(
    value.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

export function createTimetableRepository(
  database: TimetableDatabase,
): TimetableReader {
  return {
    async list(actor: TimetableActor, filters: TimetableFilters) {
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
        select: { id: true, studentEnrollmentId: true, academicTermId: true },
      });

      if (
        (filters.studentEnrollmentId || filters.academicTermId) &&
        registrations.length === 0
      ) {
        throw new TimetableContextNotFoundError();
      }

      const validContexts = new Map(
        registrations.map((registration) => [
          `${registration.studentEnrollmentId}:${registration.academicTermId}`,
          registration.id,
        ]),
      );
      if (validContexts.size === 0) return [];

      const timetables = await database.timetable.findMany({
        where: {
          studentProfileId: actor.studentProfileId,
          ...(filters.studentEnrollmentId
            ? { studentEnrollmentId: filters.studentEnrollmentId }
            : {}),
          ...(filters.academicTermId
            ? { academicTermId: filters.academicTermId }
            : {}),
        },
        include: timetableInclude,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      });

      return timetables.flatMap((timetable): TimetableView[] => {
        const registrationId = validContexts.get(
          `${timetable.studentEnrollmentId}:${timetable.academicTermId}`,
        );
        if (!registrationId) return [];

        return [{
          id: timetable.id,
          name: timetable.name,
          studentEnrollmentId: timetable.studentEnrollmentId,
          academicTermId: timetable.academicTermId,
          academicTermName: timetable.academicTerm.name,
          curriculumId: timetable.curriculumId,
          entries: timetable.entries.flatMap((entry) => {
            const offering = entry.courseOffering;
            if (
              offering.academicTermId !== timetable.academicTermId ||
              !offering.subjectEnrollments.some(
                (enrollment) => enrollment.termRegistrationId === registrationId,
              )
            ) {
              return [];
            }
            return [{
              id: entry.id,
              courseOfferingId: offering.id,
              subjectId: offering.subject.id,
              subjectCode: offering.subject.code,
              subjectName: offering.subject.name,
              section: offering.section,
              weekday: weekdayNames[entry.weekday],
              startTime: timeString(entry.startTime),
              endTime: timeString(entry.endTime),
              location: entry.location,
            }];
          }),
          exceptions: timetable.exceptions.map((exception) => ({
            id: exception.id,
            exceptionDate: dateString(exception.exceptionDate),
            type: exceptionNames[exception.type],
            reason: exception.reason,
          })),
        }];
      });
    },
  };
}
