import type {
  AttendanceCounts,
  AttendanceSubjectOption,
  AttendanceSubjectSummary,
  AttendanceSummary,
} from "./api-contract";

export type AttendanceStatusCount = {
  subjectEnrollmentId: string;
  status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
  count: number;
};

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
  counts.totalRecordedClasses += count;
  if (status === "PRESENT") {
    counts.attendedClasses += count;
  } else if (status === "ABSENT") {
    counts.absentClasses += count;
  } else {
    counts.otherStatuses += count;
  }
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
