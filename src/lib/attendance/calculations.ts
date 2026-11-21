import type {
  AttendanceCounts,
  AttendanceSessionRecord,
  AttendanceSummary,
  AttendanceTargetProjection,
} from "@/lib/attendance/model";

const attendanceStatuses = new Set(["present", "absent"]);
const recordOrigins = new Set([
  "illustrative-demo",
  "local-entry",
  "backend",
  "backend-import",
]);
const verificationStatuses = new Set([
  "verified",
  "unverified",
  "illustrative",
  "unavailable",
]);

export function isValidAttendanceDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
  );
}

function hasValidRecordShape(
  value: unknown,
): value is AttendanceSessionRecord {
  if (!value || typeof value !== "object") return false;

  const record = value as Record<string, unknown>;

  return (
    typeof record.id === "string" &&
    record.id.trim().length > 0 &&
    typeof record.subjectId === "string" &&
    record.subjectId.trim().length > 0 &&
    isValidAttendanceDate(record.sessionDate) &&
    typeof record.status === "string" &&
    attendanceStatuses.has(record.status) &&
    typeof record.origin === "string" &&
    recordOrigins.has(record.origin) &&
    typeof record.verificationStatus === "string" &&
    verificationStatuses.has(record.verificationStatus) &&
    (record.academicContextId === null ||
      (typeof record.academicContextId === "string" &&
        record.academicContextId.trim().length > 0))
  );
}

export function getValidAttendanceSessions(
  records: readonly unknown[],
  subjectIds: readonly string[],
): AttendanceSessionRecord[] {
  const knownSubjectIds = new Set(subjectIds);
  return records.filter(
    (record): record is AttendanceSessionRecord =>
      hasValidRecordShape(record) && knownSubjectIds.has(record.subjectId),
  );
}

function percentage(presentSessions: number, conductedSessions: number) {
  if (conductedSessions === 0) return null;
  return Math.round((presentSessions / conductedSessions) * 1000) / 10;
}

function countsFor(records: readonly AttendanceSessionRecord[]): AttendanceCounts {
  const presentSessions = records.filter(
    (record) => record.status === "present",
  ).length;
  const conductedSessions = records.length;
  const absentSessions = conductedSessions - presentSessions;

  return {
    conductedSessions,
    presentSessions,
    absentSessions,
    attendancePercentage: percentage(presentSessions, conductedSessions),
  };
}

export function calculateAttendanceSummary(
  records: readonly unknown[],
  subjectIds: readonly string[],
): AttendanceSummary {
  const knownSubjectIds = new Set(subjectIds);
  let missingSubjectReferenceCount = 0;
  const validRecords: AttendanceSessionRecord[] = [];

  for (const record of records) {
    if (!hasValidRecordShape(record)) continue;
    if (!knownSubjectIds.has(record.subjectId)) {
      missingSubjectReferenceCount += 1;
      continue;
    }
    validRecords.push(record);
  }

  const overall = countsFor(validRecords);
  const subjects = Object.fromEntries(
    subjectIds.map((subjectId) => [
      subjectId,
      {
        subjectId,
        ...countsFor(
          validRecords.filter((record) => record.subjectId === subjectId),
        ),
      },
    ]),
  );

  return {
    ...overall,
    subjects,
    invalidRecordCount:
      records.length - validRecords.length - missingSubjectReferenceCount,
    missingSubjectReferenceCount,
  };
}

export function isDuplicateAttendanceSession(
  records: readonly unknown[],
  subjectId: string,
  sessionDate: string,
): boolean {
  return records.some(
    (record) =>
      !!record &&
      typeof record === "object" &&
      "subjectId" in record &&
      "sessionDate" in record &&
      record.subjectId === subjectId &&
      record.sessionDate === sessionDate,
  );
}

export function calculateAttendanceProjection(
  counts: AttendanceCounts,
  targetPercentage: number,
  remainingSessions: number,
): AttendanceTargetProjection | null {
  const countsAreValid =
    Number.isSafeInteger(counts.conductedSessions) &&
    counts.conductedSessions >= 0 &&
    Number.isSafeInteger(counts.presentSessions) &&
    counts.presentSessions >= 0 &&
    Number.isSafeInteger(counts.absentSessions) &&
    counts.absentSessions >= 0 &&
    counts.presentSessions + counts.absentSessions ===
      counts.conductedSessions;
  const targetIsValid =
    Number.isFinite(targetPercentage) &&
    targetPercentage >= 0 &&
    targetPercentage <= 100;
  const remainingSessionsAreValid =
    Number.isSafeInteger(remainingSessions) && remainingSessions >= 0;

  if (!countsAreValid || !targetIsValid || !remainingSessionsAreValid) {
    return null;
  }

  const currentAttendancePercentage = percentage(
    counts.presentSessions,
    counts.conductedSessions,
  );
  const targetAchieved =
    counts.conductedSessions === 0
      ? null
      : (counts.presentSessions / counts.conductedSessions) * 100 >=
        targetPercentage;
  const projectedTotal = counts.conductedSessions + remainingSessions;
  const projectedAttendancePercentage =
    projectedTotal === 0
      ? null
      : percentage(
          counts.presentSessions + remainingSessions,
          projectedTotal,
        );

  let canReachTarget: boolean | null = targetAchieved;
  let requiredAdditionalPresentSessions: number | null = null;

  if (counts.conductedSessions > 0) {
    if (targetAchieved) {
      requiredAdditionalPresentSessions = 0;
      canReachTarget = true;
    } else if (targetPercentage === 100 && counts.absentSessions > 0) {
      canReachTarget = false;
    } else {
      // Future sessions are assumed present; existing absences remain unchanged.
      const target = targetPercentage / 100;
      requiredAdditionalPresentSessions = Math.max(
        0,
        Math.ceil(
          (target * counts.conductedSessions -
            counts.presentSessions -
            1e-10) /
            (1 - target),
        ),
      );
      canReachTarget = true;
    }
  }

  return {
    currentAttendancePercentage,
    targetAchieved,
    canReachTarget,
    requiredAdditionalPresentSessions,
    projectedAttendancePercentage,
  };
}
