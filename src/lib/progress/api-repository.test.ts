import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import type { ProgressActor } from "./api-handlers";
import { createProgressRepository, type ProgressDatabase } from "./api-repository";

const actor: ProgressActor = {
  studentProfileId: "123e4567-e89b-42d3-a456-426614174001",
};
const enrollmentId = "123e4567-e89b-42d3-a456-426614174002";
const termId = "123e4567-e89b-42d3-a456-426614174003";
const subjectEnrollmentId = "123e4567-e89b-42d3-a456-426614174004";
const noRecordsSubjectEnrollmentId = "123e4567-e89b-42d3-a456-426614174005";

function database() {
  const registrations = [
    {
      id: "123e4567-e89b-42d3-a456-426614174006",
      studentEnrollmentId: enrollmentId,
      academicTermId: termId,
      academicTerm: {
        id: termId,
        name: "Term One",
        startsOn: new Date("2026-01-01T00:00:00.000Z"),
        endsOn: new Date("2026-06-30T00:00:00.000Z"),
      },
      studentEnrollment: {
        curriculumId: null,
        programmeId: "123e4567-e89b-42d3-a456-426614174007",
        branchId: "123e4567-e89b-42d3-a456-426614174008",
        curriculum: null,
      },
      subjectEnrollments: [
        {
          id: subjectEnrollmentId,
          courseOffering: {
            subjectId: "123e4567-e89b-42d3-a456-426614174009",
            section: null,
            subject: {
              id: "123e4567-e89b-42d3-a456-426614174009",
              code: "SUB-1",
              name: "Recorded subject",
            },
          },
        },
        {
          id: noRecordsSubjectEnrollmentId,
          courseOffering: {
            subjectId: "123e4567-e89b-42d3-a456-426614174010",
            section: null,
            subject: {
              id: "123e4567-e89b-42d3-a456-426614174010",
              code: "SUB-2",
              name: "Unrecorded subject",
            },
          },
        },
      ],
    },
  ];
  const db = {
    studentTermRegistration: { findMany: vi.fn(async () => registrations) },
    attendanceRecord: {
      groupBy: vi.fn(async () => [
        { subjectEnrollmentId, status: "PRESENT", _count: { _all: 3 } },
        { subjectEnrollmentId, status: "ABSENT", _count: { _all: 1 } },
      ]),
    },
  };
  return db;
}

describe("academic progress repository", () => {
  it("uses only persisted owned attendance and preserves subjects with no records", async () => {
    const db = database();
    const repository = createProgressRepository(db as unknown as ProgressDatabase);

    const [progress] = await repository.list(actor, {
      studentEnrollmentId: enrollmentId,
      academicTermId: termId,
    });

    expect(progress.attendance.overall).toEqual({
      totalRecordedClasses: 4,
      attendedClasses: 3,
      absentClasses: 1,
      otherStatuses: 0,
      attendancePercentage: 75,
    });
    expect(progress.attendance.subjects[1]?.counts).toEqual({
      totalRecordedClasses: 0,
      attendedClasses: 0,
      absentClasses: 0,
      otherStatuses: 0,
      attendancePercentage: null,
    });
    expect(db.attendanceRecord.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          reportingUser: { studentProfile: { id: actor.studentProfileId } },
        }),
      }),
    );
  });
});
