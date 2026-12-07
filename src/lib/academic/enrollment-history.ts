/**
 * Historical semester lists come from the student's own enrollment rows, never
 * from today's catalogue: a subject added later must not appear as already
 * taken, and a subject the catalogue has since dropped must still be listed
 * when it carries attendance or was completed.
 */

export type EnrollmentHistoryStatus =
  | "REGISTERED"
  | "COMPLETED"
  | "WITHDRAWN"
  | "AUDIT";

export interface EnrollmentHistoryRow {
  status: EnrollmentHistoryStatus;
  attendanceCount: number;
  subject: { id: string; code: string; name: string };
}

export interface SemesterHistoryEntry {
  subjectId: string;
  code: string;
  name: string;
  status: EnrollmentHistoryStatus;
  hasAttendance: boolean;
}

export function buildSemesterHistory(
  rows: readonly EnrollmentHistoryRow[],
): SemesterHistoryEntry[] {
  const bySubject = new Map<string, SemesterHistoryEntry>();

  for (const row of rows) {
    // A dropped subject with no attendance was never really part of the
    // semester; keep it out of the list.
    if (row.status === "WITHDRAWN" && row.attendanceCount === 0) continue;

    const hasAttendance = row.attendanceCount > 0;
    const existing = bySubject.get(row.subject.id);
    if (existing) {
      // A duplicate enrollment for the same subject must not hide the active
      // one, and attendance seen on any row belongs to the subject.
      existing.hasAttendance = existing.hasAttendance || hasAttendance;
      if (existing.status === "WITHDRAWN" && row.status !== "WITHDRAWN") {
        existing.status = row.status;
      }
      continue;
    }

    bySubject.set(row.subject.id, {
      subjectId: row.subject.id,
      code: row.subject.code,
      name: row.subject.name,
      status: row.status,
      hasAttendance,
    });
  }

  return [...bySubject.values()].sort((left, right) =>
    left.code.localeCompare(right.code),
  );
}
