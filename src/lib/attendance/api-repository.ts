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
} from "./api-contract";
import {
  AttendanceBaselineOverlapError,
  AttendanceRecordNotFoundError,
  AttendanceSelectionPendingError,
  AttendanceSessionCancelledError,
  AttendanceSubjectNotFoundError,
  DuplicateAttendanceError,
} from "./api-errors";
import {
  calculatePersistedAttendanceSummary,
  type AttendanceStatusCount,
} from "./attendance-summary";
import { attendanceDateValue } from "./attendance-date";
import type {
  AttendanceActor,
  AttendanceReader,
  AttendanceSubjectCatalog,
  CreateAttendanceInput,
} from "./api-handlers";

export type AttendanceDatabase = Pick<
  PrismaClient,
  "$transaction" | "attendanceRecord" | "classSession" | "subjectEnrollment"
>;

const subjectContextInclude = {
  baseline: { select: { attended: true, conducted: true, cutoffDate: true } },
  courseOffering: {
    select: {
      id: true,
      subjectId: true,
      section: true,
      subject: {
        select: { id: true, code: true, name: true, semester: true },
      },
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
          subject: { select: { code: true, name: true, semester: true } },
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
  CANCELLED: "cancelled",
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

function timeValue(value: string): Date {
  return new Date(`1970-01-01T${value}:00.000Z`);
}

function mapSubjectContext(context: SubjectContext): AttendanceSubjectOption {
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
    semester: context.courseOffering.subject.semester,
    active: context.status !== "WITHDRAWN",
    baseline: context.baseline ? { attended: context.baseline.attended, conducted: context.baseline.conducted, cutoffDate: dateString(context.baseline.cutoffDate) } : null,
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

/**
 * Every subject enrollment the student still holds. Semester switching adds
 * enrollments and never withdraws them, so historical semesters stay readable.
 */
const activeEnrollmentWhere = (
  actor: AttendanceActor,
): Prisma.SubjectEnrollmentWhereInput => ({
  status: { in: ["REGISTERED", "AUDIT"] },
  termRegistration: {
    status: "REGISTERED",
    studentEnrollment: {
      studentProfileId: actor.studentProfileId,
      status: "ACTIVE",
    },
  },
});

/**
 * Subjects the student can see for a semester: the ones they are taking, plus a
 * dropped subject that already has attendance history so that history stays
 * readable and filterable.
 */
const visibleEnrollmentWhere = (
  actor: AttendanceActor,
): Prisma.SubjectEnrollmentWhereInput => ({
  termRegistration: {
    status: "REGISTERED" as const,
    studentEnrollment: {
      studentProfileId: actor.studentProfileId,
      status: "ACTIVE" as const,
    },
  },
  OR: [
    { status: { in: ["REGISTERED", "AUDIT"] } },
    { status: "WITHDRAWN", attendanceRecords: { some: {} } },
  ],
});

/** Attendance is grouped by the semester recorded on the subject itself. */
const semesterWhere = (semester?: number) =>
  semester === undefined
    ? {}
    : { courseOffering: { subject: { semester } } };

async function findEligibleSubject(
  database: Pick<AttendanceTransaction, "subjectEnrollment">,
  actor: AttendanceActor,
  subjectEnrollmentId: string,
): Promise<SubjectContext> {
  const context = await database.subjectEnrollment.findFirst({
    where: {
      id: subjectEnrollmentId,
      ...activeEnrollmentWhere(actor),
    },
    include: subjectContextInclude,
  });
  if (!context) throw new AttendanceSubjectNotFoundError();
  return context;
}

/**
 * Attendance records have no direct course-offering relation, so a semester
 * filter must travel through the record's own subject enrollment. The
 * ownership scope stays on the same nested enrollment: replacing it with the
 * semester filter would leak another student's history.
 */
function recordOwnershipWhere(actor: AttendanceActor, semester?: number) {
  return {
    reportingUserId: actor.userId,
    subjectEnrollment: {
      ...enrollmentOwnershipWhere(actor),
      ...(semester === undefined
        ? {}
        : { courseOffering: { subject: { semester } } }),
    },
  };
}

function toDatabaseStatus(
  status: "present" | "absent" | "cancelled",
): AttendanceStatus {
  return status === "present" ? "PRESENT" : status === "absent" ? "ABSENT" : "CANCELLED";
}

export interface AttendanceRepositoryOptions {
  /**
   * Returns true while the student still has an unfilled required subject
   * choice. Marking attendance must wait until that selection is saved; reading
   * past attendance stays available.
   */
  isSelectionPending?: (actor: AttendanceActor) => Promise<boolean>;
}

export function createAttendanceRepository(
  database: AttendanceDatabase,
  options: AttendanceRepositoryOptions = {},
): AttendanceReader {
  return {
    async listSubjects(actor, semester): Promise<AttendanceSubjectCatalog> {
      const contexts = await database.subjectEnrollment.findMany({
        where: visibleEnrollmentWhere(actor),
        include: subjectContextInclude,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      });
      const options = contexts.map(mapSubjectContext);
      const semesters = Array.from(
        new Set(
          options
            .map((option) => option.semester)
            .filter((value): value is number => value !== null),
        ),
      ).sort((left, right) => left - right);

      return {
        subjects:
          semester === undefined
            ? options
            : options.filter((option) => option.semester === semester),
        semesters,
      };
    },

    async listRecords(actor, filters) {
      const sessionDate = {
        ...(filters.from ? { gte: attendanceDateValue(filters.from) } : {}),
        ...(filters.to ? { lte: attendanceDateValue(filters.to) } : {}),
      };
      const rows = await database.attendanceRecord.findMany({
        where: {
          ...recordOwnershipWhere(actor, filters.semester),
          ...(filters.subjectEnrollmentId
            ? { subjectEnrollmentId: filters.subjectEnrollmentId }
            : {}),
          ...(filters.from || filters.to ? { classSession: { sessionDate } } : {}),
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

    async getSummary(actor, subjectEnrollmentId, range, semester) {
      const sessionDate = {
        ...(range?.from ? { gte: attendanceDateValue(range.from) } : {}),
        ...(range?.to ? { lte: attendanceDateValue(range.to) } : {}),
      };
      const where = {
        ...recordOwnershipWhere(actor, semester),
        ...(subjectEnrollmentId ? { subjectEnrollmentId } : {}),
        ...(range?.from || range?.to ? { classSession: { sessionDate } } : {}),
      };
      const grouped = await database.attendanceRecord.groupBy({
        by: ["subjectEnrollmentId", "status"],
        where,
        _count: { _all: true },
      });
      // The subject list and the summary use the same semester context, so a
      // selected historical semester shows its own subjects and percentages.
      const contexts = await database.subjectEnrollment.findMany({
        where: {
          ...visibleEnrollmentWhere(actor),
          ...(subjectEnrollmentId ? { id: subjectEnrollmentId } : {}),
          ...semesterWhere(semester),
        },
        include: subjectContextInclude,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      });
      const options = contexts.map(mapSubjectContext);
      const recordCounts: AttendanceStatusCount[] = grouped.map((record) => ({
        subjectEnrollmentId: record.subjectEnrollmentId,
        status: record.status,
        count: record._count._all,
      }));

      // Baselines cover all history through the cutoff; a date-filtered view
      // cannot safely attribute those totals to an arbitrary subrange.
      if (!range?.from && !range?.to) {
        for (const context of contexts) {
          if (!context.baseline) continue;
          recordCounts.push({ subjectEnrollmentId: context.id, status: "PRESENT", count: context.baseline.attended });
          recordCounts.push({ subjectEnrollmentId: context.id, status: "ABSENT", count: context.baseline.conducted - context.baseline.attended });
        }
      }

      return calculatePersistedAttendanceSummary(options, recordCounts);
    },

    async createRecord(actor, input: CreateAttendanceInput) {
      if (options.isSelectionPending && (await options.isSelectionPending(actor))) {
        throw new AttendanceSelectionPendingError();
      }

      return database.$transaction(async (transaction) => {
        await transaction.$queryRaw`SELECT id FROM subject_enrollments WHERE id = ${input.subjectEnrollmentId}::uuid FOR UPDATE`;
        const context = await findEligibleSubject(
          transaction,
          actor,
          input.subjectEnrollmentId,
        );
        const courseOfferingId = context.courseOfferingId;
        const sessionDate = attendanceDateValue(input.sessionDate);
        const baseline = await transaction.attendanceBaseline.findUnique({
          where: { subjectEnrollmentId: input.subjectEnrollmentId },
          select: { cutoffDate: true },
        });
        if (baseline && sessionDate <= baseline.cutoffDate) throw new AttendanceBaselineOverlapError();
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

        const duplicate = await transaction.attendanceRecord.findFirst({
          where: {
            subjectEnrollmentId: input.subjectEnrollmentId,
            classSessionId: session.id,
          },
          select: { id: true },
        });
        if (duplicate) throw new DuplicateAttendanceError();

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

    async createBulk(actor, inputs) {
      if (options.isSelectionPending && await options.isSelectionPending(actor)) throw new AttendanceSelectionPendingError();
      return database.$transaction(async (tx) => {
        // Lock in a stable order to serialize baseline and period mutations.
        for (const id of [...new Set(inputs.map((input) => input.subjectEnrollmentId))].sort()) {
          await tx.$queryRaw`SELECT id FROM subject_enrollments WHERE id = ${id}::uuid FOR UPDATE`;
        }
        const result: AttendanceRecordView[] = [];
        for (const input of inputs) {
          const context = await findEligibleSubject(tx, actor, input.subjectEnrollmentId);
          const sessionDate = attendanceDateValue(input.sessionDate);
          const baseline = await tx.attendanceBaseline.findUnique({ where: { subjectEnrollmentId: input.subjectEnrollmentId }, select: { cutoffDate: true } });
          if (baseline && sessionDate <= baseline.cutoffDate) throw new AttendanceBaselineOverlapError();
          const startTime = timeValue(input.startTime), endTime = timeValue(input.endTime);
          const session = await tx.classSession.upsert({
            where: { courseOfferingId_sessionDate_startTime_endTime: { courseOfferingId: context.courseOfferingId, sessionDate, startTime, endTime } },
            create: { courseOfferingId: context.courseOfferingId, createdByUserId: actor.userId, sessionDate, startTime, endTime },
            update: {},
          });
          if (session.status === "CANCELLED") continue;
          const existing = await tx.attendanceRecord.findFirst({ where: { subjectEnrollmentId: input.subjectEnrollmentId, classSessionId: session.id }, select: { id: true, status: true } });
          if (existing?.status === "CANCELLED") continue;
          if (existing) throw new DuplicateAttendanceError();
          const record = await tx.attendanceRecord.create({
            data: { courseOfferingId: context.courseOfferingId, subjectEnrollmentId: input.subjectEnrollmentId, classSessionId: session.id, reportingUserId: actor.userId, status: toDatabaseStatus(input.status), entrySource: AttendanceEntrySource.MANUAL, verificationStatus: AttendanceVerificationStatus.UNVERIFIED },
            select: recordSelect,
          });
          result.push(mapRecord(record));
        }
        return result;
      });
    },

    async updateRecord(actor, recordId, status) {
      return database.$transaction(async (transaction) => {
        await transaction.$queryRaw`SELECT id FROM attendance_records WHERE id = ${recordId}::uuid FOR UPDATE`;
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
