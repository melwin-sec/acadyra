import "server-only";
import { AttendanceStatus, Prisma, type PrismaClient } from "@prisma/client";
import type { AttendanceApiStatus, AttendanceRecordView, AttendanceSubjectOption } from "./api-contract";
import { AttendanceBaselineOverlapError, AttendanceRecordNotFoundError, AttendanceSelectionPendingError, AttendanceSubjectNotFoundError, DuplicateAttendanceError } from "./api-errors";
import { calculatePersistedAttendanceSummary, type AttendanceStatusCount } from "./attendance-summary";
import { attendanceDateValue } from "./attendance-date";
import type { AttendanceActor, AttendanceReader } from "./api-handlers";

const subjectInclude = { semester: true, baseline: true } satisfies Prisma.StudentSubjectInclude;
const recordInclude = { subject: { include: { semester: true } } } satisfies Prisma.StudentAttendanceRecordInclude;
type Subject = Prisma.StudentSubjectGetPayload<{ include: typeof subjectInclude }>;
type RecordWithSubject = Prisma.StudentAttendanceRecordGetPayload<{ include: typeof recordInclude }>;
type Database = Pick<PrismaClient, "$transaction" | "studentSubject" | "studentAttendanceRecord">;
const activeStatuses = ["REGISTERED", "AUDIT"] as const;

const dateString = (value: Date) => value.toISOString().slice(0, 10);
const timeString = (value: Date) => `${String(value.getUTCHours()).padStart(2, "0")}:${String(value.getUTCMinutes()).padStart(2, "0")}`;
const timeValue = (value: string) => new Date(`1970-01-01T${value}:00.000Z`);
const databaseStatus = (value: "present" | "absent" | "cancelled"): AttendanceStatus => value === "present" ? "PRESENT" : value === "absent" ? "ABSENT" : "CANCELLED";
const apiStatus = (value: AttendanceStatus): AttendanceApiStatus => value.toLowerCase() as AttendanceApiStatus;

function subjectView(subject: Subject): AttendanceSubjectOption {
  return {
    subjectEnrollmentId: subject.id, subjectId: subject.subjectCode, subjectCode: subject.subjectCode,
    subjectName: subject.subjectName, section: subject.section, academicTermId: subject.studentSemesterId,
    academicTermName: `Semester S${subject.semester.semester}`, termStartsOn: null, termEndsOn: null,
    semester: subject.semester.semester, active: subject.status === "REGISTERED" || subject.status === "AUDIT",
    baseline: subject.baseline ? { attended: subject.baseline.attended, conducted: subject.baseline.conducted, cutoffDate: dateString(subject.baseline.cutoffDate) } : null,
  };
}
function recordView(record: RecordWithSubject): AttendanceRecordView {
  return {
    id: record.id, subjectEnrollmentId: record.studentSubjectId, subjectId: record.subject.subjectCode,
    subjectCode: record.subject.subjectCode, subjectName: record.subject.subjectName,
    academicTermId: record.subject.studentSemesterId, academicTermName: `Semester S${record.subject.semester.semester}`,
    sessionDate: dateString(record.sessionDate), startTime: timeString(record.startTime), endTime: timeString(record.endTime),
    status: apiStatus(record.legacySessionStatus === "CANCELLED" ? "CANCELLED" : record.status),
    verificationStatus: (record.legacyVerification ?? "UNVERIFIED").toLowerCase() as AttendanceRecordView["verificationStatus"],
    createdAt: record.createdAt.toISOString(),
  };
}
const visibleWhere = (actor: AttendanceActor): Prisma.StudentSubjectWhereInput => ({
  studentProfileId: actor.studentProfileId,
  OR: [{ status: { in: [...activeStatuses, "COMPLETED"] } }, { status: "WITHDRAWN", records: { some: {} } }, { status: "WITHDRAWN", baseline: { isNot: null } }],
});
const semesterWhere = (semester?: number): Prisma.StudentSubjectWhereInput => semester === undefined ? {} : { semester: { semester } };

async function lockOwnedSubject(tx: Prisma.TransactionClient, actor: AttendanceActor, id: string) {
  await tx.$queryRaw`SELECT id FROM student_subjects WHERE id = ${id}::uuid AND student_profile_id = ${actor.studentProfileId}::uuid FOR UPDATE`;
  const subject = await tx.studentSubject.findFirst({ where: { id, studentProfileId: actor.studentProfileId, status: { in: [...activeStatuses] } }, include: subjectInclude });
  if (!subject) throw new AttendanceSubjectNotFoundError();
  return subject;
}
async function ensureAfterBaseline(tx: Prisma.TransactionClient, subjectId: string, date: Date) {
  const baseline = await tx.studentAttendanceBaseline.findUnique({ where: { studentSubjectId: subjectId }, select: { cutoffDate: true } });
  if (baseline && date <= baseline.cutoffDate) throw new AttendanceBaselineOverlapError();
}

export function createPersonalAttendanceRepository(database: Database, options: { isSelectionPending?: (actor: AttendanceActor) => Promise<boolean> } = {}): AttendanceReader {
  return {
    async listSubjects(actor, semester) {
      const rows = await database.studentSubject.findMany({ where: visibleWhere(actor), include: subjectInclude, orderBy: [{ createdAt: "desc" }, { id: "asc" }] });
      const subjects = rows.map(subjectView);
      const semesters = [...new Set(subjects.map((subject) => subject.semester).filter((value): value is number => value !== null))].sort((a, b) => a - b);
      return { subjects: semester === undefined ? subjects : subjects.filter((subject) => subject.semester === semester), semesters };
    },
    async listRecords(actor, filters) {
      const sessionDate = { ...(filters.from ? { gte: attendanceDateValue(filters.from) } : {}), ...(filters.to ? { lte: attendanceDateValue(filters.to) } : {}) };
      const rows = await database.studentAttendanceRecord.findMany({
        where: { subject: { studentProfileId: actor.studentProfileId, ...semesterWhere(filters.semester) }, ...(filters.subjectEnrollmentId ? { studentSubjectId: filters.subjectEnrollmentId } : {}), ...(filters.from || filters.to ? { sessionDate } : {}) },
        include: recordInclude, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: filters.limit + 1,
        ...(filters.cursor ? { cursor: { id: filters.cursor }, skip: 1 } : {}),
      });
      const hasMore = rows.length > filters.limit;
      const page = hasMore ? rows.slice(0, filters.limit) : rows;
      return { records: page.map(recordView), nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null };
    },
    async getSummary(actor, subjectId, range, semester) {
      const sessionDate = { ...(range?.from ? { gte: attendanceDateValue(range.from) } : {}), ...(range?.to ? { lte: attendanceDateValue(range.to) } : {}) };
      const rows = await database.studentAttendanceRecord.findMany({
        where: { subject: { studentProfileId: actor.studentProfileId, ...semesterWhere(semester) }, ...(subjectId ? { studentSubjectId: subjectId } : {}), ...(range?.from || range?.to ? { sessionDate } : {}) },
        select: { studentSubjectId: true, status: true, legacySessionStatus: true },
      });
      const subjects = await database.studentSubject.findMany({ where: { ...visibleWhere(actor), ...semesterWhere(semester), ...(subjectId ? { id: subjectId } : {}) }, include: subjectInclude });
      const counts: AttendanceStatusCount[] = rows.map((row) => ({ subjectEnrollmentId: row.studentSubjectId, status: row.legacySessionStatus === "CANCELLED" ? "CANCELLED" : row.status, count: 1 }));
      if (!range?.from && !range?.to) for (const subject of subjects) {
        if (!subject.baseline) continue;
        counts.push({ subjectEnrollmentId: subject.id, status: "PRESENT", count: subject.baseline.attended });
        counts.push({ subjectEnrollmentId: subject.id, status: "ABSENT", count: subject.baseline.conducted - subject.baseline.attended });
      }
      return calculatePersistedAttendanceSummary(subjects.map(subjectView), counts);
    },
    async createRecord(actor, input) {
      if (options.isSelectionPending && await options.isSelectionPending(actor)) throw new AttendanceSelectionPendingError();
      return database.$transaction(async (tx) => {
        await lockOwnedSubject(tx, actor, input.subjectEnrollmentId);
        const sessionDate = attendanceDateValue(input.sessionDate), startTime = timeValue(input.startTime), endTime = timeValue(input.endTime);
        await ensureAfterBaseline(tx, input.subjectEnrollmentId, sessionDate);
        const existing = await tx.studentAttendanceRecord.findUnique({ where: { studentSubjectId_sessionDate_startTime_endTime: { studentSubjectId: input.subjectEnrollmentId, sessionDate, startTime, endTime } }, select: { id: true } });
        if (existing) throw new DuplicateAttendanceError();
        const row = await tx.studentAttendanceRecord.create({ data: { studentSubjectId: input.subjectEnrollmentId, sessionDate, startTime, endTime, status: databaseStatus(input.status) }, include: recordInclude });
        return recordView(row);
      });
    },
    async createBulk(actor, inputs) {
      if (options.isSelectionPending && await options.isSelectionPending(actor)) throw new AttendanceSelectionPendingError();
      return database.$transaction(async (tx) => {
        for (const id of [...new Set(inputs.map((input) => input.subjectEnrollmentId))].sort()) await lockOwnedSubject(tx, actor, id);
        const records: AttendanceRecordView[] = [];
        for (const input of inputs) {
          const sessionDate = attendanceDateValue(input.sessionDate), startTime = timeValue(input.startTime), endTime = timeValue(input.endTime);
          await ensureAfterBaseline(tx, input.subjectEnrollmentId, sessionDate);
          const existing = await tx.studentAttendanceRecord.findUnique({ where: { studentSubjectId_sessionDate_startTime_endTime: { studentSubjectId: input.subjectEnrollmentId, sessionDate, startTime, endTime } }, select: { status: true, legacySessionStatus: true } });
          if (existing?.status === "CANCELLED" || existing?.legacySessionStatus === "CANCELLED") continue;
          if (existing) throw new DuplicateAttendanceError();
          const row = await tx.studentAttendanceRecord.create({ data: { studentSubjectId: input.subjectEnrollmentId, sessionDate, startTime, endTime, status: databaseStatus(input.status) }, include: recordInclude });
          records.push(recordView(row));
        }
        return records;
      });
    },
    async updateRecord(actor, recordId, status) {
      return database.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM personal_attendance_records WHERE id = ${recordId}::uuid AND student_subject_id IN (SELECT id FROM student_subjects WHERE student_profile_id = ${actor.studentProfileId}::uuid) FOR UPDATE`;
        const existing = await tx.studentAttendanceRecord.findFirst({ where: { id: recordId, subject: { studentProfileId: actor.studentProfileId }, OR: [{ legacyEntrySource: null }, { legacyEntrySource: "MANUAL" }] }, include: recordInclude });
        if (!existing) throw new AttendanceRecordNotFoundError();
        const next = databaseStatus(status);
        if (existing.status === next && existing.legacySessionStatus !== "CANCELLED") return recordView(existing);
        const updated = await tx.studentAttendanceRecord.update({ where: { id: existing.id }, data: { status: next, legacySessionStatus: null }, include: recordInclude });
        await tx.studentAttendanceChange.create({ data: { recordId, kind: "STATUS", previous: { status: existing.status, legacySessionStatus: existing.legacySessionStatus }, next: { status: updated.status }, actorUserId: actor.userId, reason: "Student corrected attendance." } });
        return recordView(updated);
      });
    },
  };
}
