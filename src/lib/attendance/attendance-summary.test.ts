import { describe, expect, it } from "vitest";
import { calculatePersistedAttendanceSummary } from "./attendance-summary";
import type { AttendanceSubjectOption } from "./api-contract";

const context: AttendanceSubjectOption = {
  subjectEnrollmentId: "enrollment-1",
  subjectId: "subject-1",
  subjectCode: "SUB-1",
  subjectName: "Subject One",
  section: null,
  academicTermId: "term-1",
  academicTermName: "Term One",
  termStartsOn: "2026-01-01",
  termEndsOn: "2026-06-30",
  semester: 1,
};

describe("persisted attendance summaries", () => {
  it("counts only stored sessions and does not infer unrecorded absences", () => {
    const summary = calculatePersistedAttendanceSummary(
      [context],
      [
        { subjectEnrollmentId: "enrollment-1", status: "PRESENT", count: 3 },
        { subjectEnrollmentId: "enrollment-1", status: "ABSENT", count: 1 },
      ],
    );

    expect(summary.overall).toEqual({
      totalRecordedClasses: 4,
      attendedClasses: 3,
      absentClasses: 1,
      otherStatuses: 0,
      attendancePercentage: 75,
    });
    expect(summary.subjects[0].counts).toEqual(summary.overall);
  });

  it("keeps other recorded statuses in the denominator and empty percentages null", () => {
    const summary = calculatePersistedAttendanceSummary(
      [context, { ...context, subjectEnrollmentId: "enrollment-2" }],
      [
        { subjectEnrollmentId: "enrollment-1", status: "PRESENT", count: 1 },
        { subjectEnrollmentId: "enrollment-1", status: "LATE", count: 1 },
        { subjectEnrollmentId: "enrollment-1", status: "EXCUSED", count: 1 },
      ],
    );

    expect(summary.subjects[0].counts).toEqual({
      totalRecordedClasses: 3,
      attendedClasses: 1,
      absentClasses: 0,
      otherStatuses: 2,
      attendancePercentage: 33.3,
    });
    expect(summary.subjects[1].counts.attendancePercentage).toBeNull();
    expect(summary.overall.totalRecordedClasses).toBe(3);
  });
});
