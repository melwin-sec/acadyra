import type {
  AttendanceCounts,
  AttendanceSubjectOption,
  AttendanceSubjectSummary,
  AttendanceSummary,
} from "./api-contract";

export type AttendanceStatusCount = {
  subjectEnrollmentId: string;
  status: "PRESENT" | "ABSENT" | "CANCELLED" | "LATE" | "EXCUSED";
  count: number;
};

/**
 * Percentage semantics:
 * - PRESENT counts as attended.
 * - LATE counts as attended.
 * - ABSENT counts as not attended.
 * - EXCUSED is excluded from the denominator (a recorded class the student was
 *   formally excused from must not lower the percentage).
 */
function emptyCounts(): AttendanceCounts {
  return {
    totalRecordedClasses: 0,
    attendedClasses: 0,
    absentClasses: 0,
    otherStatuses: 0,
    attendancePercentage: null,
  };
}

function addCount(
  counts: AttendanceCounts,
  status: AttendanceStatusCount["status"],
  count: number,
): void {
  if (status === "PRESENT" || status === "LATE") {
    counts.totalRecordedClasses += count;
    counts.attendedClasses += count;
    return;
  }
  if (status === "ABSENT") {
    counts.totalRecordedClasses += count;
    counts.absentClasses += count;
    return;
  }
  // EXCUSED: retained for display but excluded from the percentage.
  counts.otherStatuses += count;
}

function finalizeCounts(counts: AttendanceCounts): AttendanceCounts {
  return {
    ...counts,
    attendancePercentage:
      counts.totalRecordedClasses === 0
        ? null
        : Math.round(
            (counts.attendedClasses / counts.totalRecordedClasses) * 1000,
          ) / 10,
  };
}

export function calculatePersistedAttendanceSummary(
  contexts: readonly AttendanceSubjectOption[],
  records: readonly AttendanceStatusCount[],
): AttendanceSummary {
  const countsByEnrollment = new Map<string, AttendanceCounts>(
    contexts.map((context) => [context.subjectEnrollmentId, emptyCounts()]),
  );

  for (const record of records) {
    const counts = countsByEnrollment.get(record.subjectEnrollmentId);
    if (counts) addCount(counts, record.status, record.count);
  }

  const subjects: AttendanceSubjectSummary[] = contexts.map((context) => ({
    ...context,
    counts: finalizeCounts(
      countsByEnrollment.get(context.subjectEnrollmentId) ?? emptyCounts(),
    ),
  }));
  const overall = emptyCounts();
  for (const subject of subjects) {
    overall.totalRecordedClasses += subject.counts.totalRecordedClasses;
    overall.attendedClasses += subject.counts.attendedClasses;
    overall.absentClasses += subject.counts.absentClasses;
    overall.otherStatuses += subject.counts.otherStatuses;
  }

  return { overall: finalizeCounts(overall), subjects };
}
