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
  active: true,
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

  it("counts LATE as attended and excludes EXCUSED from the denominator", () => {
    const summary = calculatePersistedAttendanceSummary(
      [context, { ...context, subjectEnrollmentId: "enrollment-2" }],
      [
        { subjectEnrollmentId: "enrollment-1", status: "PRESENT", count: 2 },
        { subjectEnrollmentId: "enrollment-1", status: "LATE", count: 2 },
        { subjectEnrollmentId: "enrollment-1", status: "ABSENT", count: 1 },
        { subjectEnrollmentId: "enrollment-1", status: "EXCUSED", count: 3 },
      ],
    );

    expect(summary.subjects[0].counts).toEqual({
      totalRecordedClasses: 5,
      attendedClasses: 4,
      absentClasses: 1,
      otherStatuses: 3,
      attendancePercentage: 80,
    });
    expect(summary.subjects[1].counts.attendancePercentage).toBeNull();
    expect(summary.overall.totalRecordedClasses).toBe(5);
    expect(summary.overall.attendancePercentage).toBe(80);
  });

  it("leaves a subject with only excused records out of the denominator", () => {
    const summary = calculatePersistedAttendanceSummary(
      [context],
      [{ subjectEnrollmentId: "enrollment-1", status: "EXCUSED", count: 2 }],
    );

    expect(summary.overall).toEqual({
      totalRecordedClasses: 0,
      attendedClasses: 0,
      absentClasses: 0,
      otherStatuses: 2,
      attendancePercentage: null,
    });
    expect(summary.subjects[0].counts.attendancePercentage).toBeNull();
  });

  it("reports a zero-record subject without inventing absences", () => {
    const summary = calculatePersistedAttendanceSummary([context], []);

    expect(summary.overall.attendancePercentage).toBeNull();
    expect(summary.overall.totalRecordedClasses).toBe(0);
    expect(summary.subjects[0].counts).toEqual({
      totalRecordedClasses: 0,
      attendedClasses: 0,
      absentClasses: 0,
      otherStatuses: 0,
      attendancePercentage: null,
    });
  });
});
