import "server-only";

import {
  AttendanceEntrySource,
  AttendanceStatus,
  AttendanceVerificationStatus,
  Prisma,
  PrismaClient,
} from "@prisma/client";
import type {
  AttendanceApiStatus,
  AttendanceRecordView,
  AttendanceSubjectOption,
  AttendanceSummary,
} from "./api-contract";
import {
  AttendanceDateOutsideEnrollmentError,
  AttendanceRecordNotFoundError,
  AttendanceSessionCancelledError,
  AttendanceSubjectNotFoundError,
} from "./api-errors";
import {
  calculatePersistedAttendanceSummary,
  type AttendanceStatusCount,
} from "./attendance-summary";
import type {
  AttendanceActor,
  AttendanceReader,
  CreateAttendanceInput,
} from "./api-handlers";

export type AttendanceDatabase = Pick<
  PrismaClient,
  "$transaction" | "attendanceRecord" | "classSession" | "subjectEnrollment"
>;

const subjectContextInclude = {
  courseOffering: {
    select: {
      id: true,
      subjectId: true,
      section: true,
      subject: { select: { id: true, code: true, name: true } },
    },
  },
  termRegistration: {
    select: {
      academicTermId: true,
      academicTerm: {
        select: {
          id: true,
          name: true,
          startsOn: true,
          endsOn: true,
        },
      },
      studentEnrollment: {
        select: {
          programmeId: true,
          branchId: true,
          startDate: true,
          endDate: true,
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
    },
  },
} satisfies Prisma.SubjectEnrollmentInclude;

const recordSelect = {
  id: true,
  subjectEnrollmentId: true,
  status: true,
  verificationStatus: true,
  createdAt: true,
  classSession: {
    select: { id: true, sessionDate: true, startTime: true, endTime: true },
  },
  subjectEnrollment: {
    select: {
      courseOffering: {
        select: {
          subjectId: true,
          subject: { select: { code: true, name: true } },
        },
      },
      termRegistration: {
        select: {
          academicTerm: { select: { id: true, name: true } },
        },
      },
    },
  },
} satisfies Prisma.AttendanceRecordSelect;

type SubjectContext = Prisma.SubjectEnrollmentGetPayload<{
  include: typeof subjectContextInclude;
}>;
type AttendanceRecordWithContext = Prisma.AttendanceRecordGetPayload<{
  select: typeof recordSelect;
}>;
type AttendanceTransaction = Prisma.TransactionClient;

const statusNames: Record<AttendanceStatus, AttendanceApiStatus> = {
  PRESENT: "present",
  ABSENT: "absent",
  LATE: "late",
  EXCUSED: "excused",
};

const verificationNames: Record<
  AttendanceVerificationStatus,
  AttendanceRecordView["verificationStatus"]
> = {
  UNVERIFIED: "unverified",
  VERIFIED: "verified",
  DISPUTED: "disputed",
  REJECTED: "rejected",
};

function dateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function timeString(time: Date): string {
  return `${String(time.getUTCHours()).padStart(2, "0")}:${String(
    time.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

function dateValue(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function timeValue(value: string): Date {
  return new Date(`1970-01-01T${value}:00.000Z`);
}

function mapSubjectContext(
  context: SubjectContext,
  requireCurriculumMatch: boolean,
): AttendanceSubjectOption | null {
  const enrollment = context.termRegistration.studentEnrollment;
  const curriculum = enrollment.curriculum;
  let semester: number | null = null;

  if (curriculum) {
    if (curriculum.branchId !== enrollment.branchId) return null;
    if (
      requireCurriculumMatch &&
      (curriculum.status !== "PUBLISHED" ||
        !curriculum.programmes.some(
          ({ programmeId }) => programmeId === enrollment.programmeId,
        ))
    ) {
      return null;
    }
    const curriculumSubject = curriculum.subjects.find(
      ({ subjectId }) => subjectId === context.courseOffering.subjectId,
    );
    if (!curriculumSubject && requireCurriculumMatch) return null;
    semester = curriculumSubject?.semester ?? null;
  }

  return {
    subjectEnrollmentId: context.id,
    subjectId: context.courseOffering.subjectId,
    subjectCode: context.courseOffering.subject.code,
    subjectName: context.courseOffering.subject.name,
    section: context.courseOffering.section,
    academicTermId: context.termRegistration.academicTermId,
    academicTermName: context.termRegistration.academicTerm.name,
    termStartsOn: dateString(context.termRegistration.academicTerm.startsOn),
    termEndsOn: dateString(context.termRegistration.academicTerm.endsOn),
    semester,
  };
}

function mapRecord(record: AttendanceRecordWithContext): AttendanceRecordView {
  const offering = record.subjectEnrollment.courseOffering;
  const term = record.subjectEnrollment.termRegistration.academicTerm;

  return {
    id: record.id,
    subjectEnrollmentId: record.subjectEnrollmentId,
    subjectId: offering.subjectId,
    subjectCode: offering.subject.code,
    subjectName: offering.subject.name,
    academicTermId: term.id,
    academicTermName: term.name,
    sessionDate: dateString(record.classSession.sessionDate),
    startTime: timeString(record.classSession.startTime),
    endTime: timeString(record.classSession.endTime),
    status: statusNames[record.status],
    verificationStatus: verificationNames[record.verificationStatus],
    createdAt: record.createdAt.toISOString(),
  };
}

const enrollmentOwnershipWhere = (actor: AttendanceActor) => ({
  termRegistration: {
    studentEnrollment: { studentProfileId: actor.studentProfileId },
  },
});

async function findEligibleSubject(
  database: Pick<AttendanceTransaction, "subjectEnrollment">,
  actor: AttendanceActor,
  subjectEnrollmentId: string,
): Promise<SubjectContext> {
  const context = await database.subjectEnrollment.findFirst({
    where: {
      id: subjectEnrollmentId,
      status: { in: ["REGISTERED", "AUDIT"] },
      termRegistration: {
        status: "REGISTERED",
        studentEnrollment: {
          studentProfileId: actor.studentProfileId,
          status: "ACTIVE",
        },
      },
    },
    include: subjectContextInclude,
  });
  if (!context || !mapSubjectContext(context, true)) {
    throw new AttendanceSubjectNotFoundError();
  }
  return context;
}

function assertSessionDateInContext(
  context: SubjectContext,
  sessionDate: string,
): void {
  const { academicTerm, studentEnrollment } =
    context.termRegistration;
  const date = dateValue(sessionDate);
  if (
    date < academicTerm.startsOn ||
    date > academicTerm.endsOn ||
    date < studentEnrollment.startDate ||
    (studentEnrollment.endDate && date > studentEnrollment.endDate)
  ) {
    throw new AttendanceDateOutsideEnrollmentError();
  }
}

function recordOwnershipWhere(actor: AttendanceActor) {
  return {
    reportingUserId: actor.userId,
    subjectEnrollment: enrollmentOwnershipWhere(actor),
  };
}

function toDatabaseStatus(
  status: "present" | "absent",
): AttendanceStatus {
  return status === "present" ? "PRESENT" : "ABSENT";
}

export function createAttendanceRepository(
  database: AttendanceDatabase,
): AttendanceReader {
  return {
    async listSubjects(actor) {
      const contexts = await database.subjectEnrollment.findMany({
        where: {
          status: { in: ["REGISTERED", "AUDIT"] },
          termRegistration: {
            status: "REGISTERED",
            studentEnrollment: {
              studentProfileId: actor.studentProfileId,
              status: "ACTIVE",
            },
          },
        },
        include: subjectContextInclude,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      });

      return contexts.flatMap((context) => {
        const option = mapSubjectContext(context, true);
        return option ? [option] : [];
      });
    },

    async listRecords(actor, filters) {
      const rows = await database.attendanceRecord.findMany({
        where: {
          ...recordOwnershipWhere(actor),
          ...(filters.subjectEnrollmentId
            ? { subjectEnrollmentId: filters.subjectEnrollmentId }
            : {}),
        },
        select: recordSelect,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: filters.limit + 1,
        ...(filters.cursor ? { cursor: { id: filters.cursor }, skip: 1 } : {}),
      });
      const hasMore = rows.length > filters.limit;
      const selectedRows = hasMore ? rows.slice(0, filters.limit) : rows;

      return {
        records: selectedRows.map(mapRecord),
        nextCursor: hasMore
          ? selectedRows[selectedRows.length - 1]?.id ?? null
          : null,
      };
    },

    async getSummary(actor, subjectEnrollmentId): Promise<AttendanceSummary> {
      const where = {
        ...recordOwnershipWhere(actor),
        ...(subjectEnrollmentId ? { subjectEnrollmentId } : {}),
      };
      const grouped = await database.attendanceRecord.groupBy({
        by: ["subjectEnrollmentId", "status"],
        where,
        _count: { _all: true },
      });
      const recordedIds = grouped.map(({ subjectEnrollmentId: id }) => id);
      const contexts = await database.subjectEnrollment.findMany({
        where: {
          ...(subjectEnrollmentId
            ? {
                id: subjectEnrollmentId,
                ...enrollmentOwnershipWhere(actor),
              }
            : {
                OR: [
                  {
                    id: { in: recordedIds },
                    ...enrollmentOwnershipWhere(actor),
                  },
                  {
                    status: { in: ["REGISTERED", "AUDIT"] },
                    termRegistration: {
                      status: "REGISTERED",
                      studentEnrollment: {
                        studentProfileId: actor.studentProfileId,
                        status: "ACTIVE",
                      },
                    },
                  },
                ],
              }),
        },
        include: subjectContextInclude,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      });
      const options = contexts.flatMap((context) => {
        const option = mapSubjectContext(context, false);
        return option ? [option] : [];
      });
      const recordCounts: AttendanceStatusCount[] = grouped.map((record) => ({
        subjectEnrollmentId: record.subjectEnrollmentId,
        status: record.status,
        count: record._count._all,
      }));

      return calculatePersistedAttendanceSummary(options, recordCounts);
    },

    async createRecord(actor, input: CreateAttendanceInput) {
      return database.$transaction(async (transaction) => {
        const context = await findEligibleSubject(
          transaction,
          actor,
          input.subjectEnrollmentId,
        );
        assertSessionDateInContext(context, input.sessionDate);
        const courseOfferingId = context.courseOfferingId;
        const sessionDate = dateValue(input.sessionDate);
        const startTime = timeValue(input.startTime);
        const endTime = timeValue(input.endTime);
        const session = await transaction.classSession.upsert({
          where: {
            courseOfferingId_sessionDate_startTime_endTime: {
              courseOfferingId,
              sessionDate,
              startTime,
              endTime,
            },
          },
          create: {
            courseOfferingId,
            createdByUserId: actor.userId,
            sessionDate,
            startTime,
            endTime,
          },
          update: {},
        });
        if (session.status === "CANCELLED") {
          throw new AttendanceSessionCancelledError();
        }

        const record = await transaction.attendanceRecord.create({
          data: {
            courseOfferingId,
            subjectEnrollmentId: input.subjectEnrollmentId,
            classSessionId: session.id,
            reportingUserId: actor.userId,
            status: toDatabaseStatus(input.status),
            entrySource: AttendanceEntrySource.MANUAL,
            verificationStatus: AttendanceVerificationStatus.UNVERIFIED,
          },
          select: recordSelect,
        });
        return mapRecord(record);
      });
    },

    async updateRecord(actor, recordId, status) {
      return database.$transaction(async (transaction) => {
        const existing = await transaction.attendanceRecord.findFirst({
          where: {
            id: recordId,
            ...recordOwnershipWhere(actor),
            entrySource: "MANUAL",
          },
          select: recordSelect,
        });
        if (!existing) throw new AttendanceRecordNotFoundError();

        const nextStatus = toDatabaseStatus(status);
        if (existing.status === nextStatus) return mapRecord(existing);

        const updated = await transaction.attendanceRecord.update({
          where: { id: existing.id },
          data: {
            status: nextStatus,
            verificationStatus: "UNVERIFIED",
          },
          select: recordSelect,
        });
        await transaction.attendanceCorrection.create({
          data: {
            attendanceRecordId: existing.id,
            actorUserId: actor.userId,
            previousStatus: existing.status,
            newStatus: updated.status,
            previousVerification: existing.verificationStatus,
            newVerification: updated.verificationStatus,
            reason: "Student corrected their manually recorded attendance.",
          },
        });

        return mapRecord(updated);
      });
    },
  };
}
