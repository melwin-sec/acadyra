import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import {
  AttendanceBaselineOverlapError,
  AttendanceRecordNotFoundError,
  AttendanceSelectionPendingError,
  AttendanceSubjectNotFoundError,
  DuplicateAttendanceError,
} from "./api-errors";
import type { AttendanceActor } from "./api-handlers";
import {
  createAttendanceRepository,
  type AttendanceDatabase,
} from "./api-repository";

const actor: AttendanceActor = {
  userId: "123e4567-e89b-42d3-a456-426614174000",
  studentProfileId: "123e4567-e89b-42d3-a456-426614174001",
  currentSemester: 4,
};
const subjectEnrollmentId = "123e4567-e89b-42d3-a456-426614174002";
const recordId = "123e4567-e89b-42d3-a456-426614174003";

function fakeDatabase(transaction: Record<string, unknown> = {}) {
  const tx = {
    $queryRaw: vi.fn(async () => []),
    attendanceBaseline: { findUnique: vi.fn(async () => null) },
    subjectEnrollment: {
      findFirst: vi.fn(async (): Promise<unknown> => null),
    },
    classSession: {
      upsert: vi.fn(),
    },
    attendanceRecord: {
      findFirst: vi.fn(async (): Promise<unknown> => null),
      findMany: vi.fn(async () => []),
      create: vi.fn(),
      update: vi.fn(),
      groupBy: vi.fn(async () => []),
    },
    attendanceCorrection: {
      create: vi.fn(),
    },
    ...transaction,
  };
  const database = {
    subjectEnrollment: {
      findFirst: vi.fn(async () => null),
      findMany: vi.fn(async () => []),
    },
    classSession: { upsert: vi.fn() },
    attendanceRecord: {
      findFirst: vi.fn(async () => null),
      findMany: vi.fn(async () => []),
      create: vi.fn(),
      update: vi.fn(),
      groupBy: vi.fn(async () => []),
    },
    $transaction: vi.fn(
      async (callback: (transactionClient: typeof tx) => Promise<unknown>) =>
        callback(tx),
    ),
  };

  return {
    db: database as unknown as AttendanceDatabase,
    outer: database,
    tx,
  };
}

describe("attendance repository authorization", () => {
  it("combines baseline and subsequent records without counting cancelled periods", async () => {
    const { db, outer } = fakeDatabase();
    outer.subjectEnrollment.findMany.mockResolvedValue([{
      id: subjectEnrollmentId, status: "REGISTERED",
      baseline: { attended: 40, conducted: 50, cutoffDate: new Date("2020-01-31T00:00:00Z") },
      courseOffering: { id: "offering-1", subjectId: "subject-1", section: null, subject: { id: "subject-1", code: "CS1", name: "Subject", semester: 4 } },
      termRegistration: { academicTermId: "term-1", academicTerm: { id: "term-1", name: "Term", startsOn: new Date("2020-01-01T00:00:00Z"), endsOn: new Date("2020-12-31T00:00:00Z") } },
    }] as never);
    outer.attendanceRecord.groupBy.mockResolvedValue([
      { subjectEnrollmentId, status: "PRESENT", _count: { _all: 8 } },
      { subjectEnrollmentId, status: "ABSENT", _count: { _all: 2 } },
      { subjectEnrollmentId, status: "CANCELLED", _count: { _all: 1 } },
    ] as never);
    const result = await createAttendanceRepository(db).getSummary(actor);
    expect(result.subjects[0].counts).toMatchObject({ attendedClasses: 48, totalRecordedClasses: 60, attendancePercentage: 80 });
  });
  it("rejects a period included in an owned baseline", async () => {
    const { db, tx } = fakeDatabase();
    tx.subjectEnrollment.findFirst.mockResolvedValue({ id: subjectEnrollmentId, courseOfferingId: "offering-1" });
    tx.attendanceBaseline.findUnique.mockResolvedValue({ cutoffDate: new Date("2020-01-31T00:00:00Z") } as never);
    const repository = createAttendanceRepository(db);
    await expect(repository.createRecord(actor, { subjectEnrollmentId, sessionDate: "2020-01-31", startTime: "09:00", endTime: "10:00", status: "present" })).rejects.toBeInstanceOf(AttendanceBaselineOverlapError);
    expect(tx.attendanceRecord.create).not.toHaveBeenCalled();
  });

  it("preserves an existing cancelled period during bulk marking", async () => {
    const { db, tx } = fakeDatabase();
    tx.subjectEnrollment.findFirst.mockResolvedValue({ id: subjectEnrollmentId, courseOfferingId: "offering-1" });
    tx.classSession.upsert.mockResolvedValue({ id: "session-1", status: "PROPOSED" });
    tx.attendanceRecord.findFirst.mockResolvedValue({ id: "record-1", status: "CANCELLED" });
    const repository = createAttendanceRepository(db);
    const result = await repository.createBulk!(actor, [{ subjectEnrollmentId, sessionDate: "2020-02-01", startTime: "09:00", endTime: "10:00", status: "present" }]);
    expect(result).toEqual([]);
    expect(tx.attendanceRecord.create).not.toHaveBeenCalled();
    expect(tx.attendanceRecord.update).not.toHaveBeenCalled();
  });

  it("rejects a bulk period whose enrollment is not owned by the actor", async () => {
    const { db, tx } = fakeDatabase();
    const repository = createAttendanceRepository(db);
    await expect(repository.createBulk!(actor, [{ subjectEnrollmentId, sessionDate: "2020-02-01", startTime: "09:00", endTime: "10:00", status: "present" }])).rejects.toBeInstanceOf(AttendanceSubjectNotFoundError);
    expect(tx.subjectEnrollment.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ termRegistration: { status: "REGISTERED", studentEnrollment: { studentProfileId: actor.studentProfileId, status: "ACTIVE" } } }) }));
    expect(tx.attendanceRecord.create).not.toHaveBeenCalled();
  });
  it("scopes record reads to both the reporting account and its student profile", async () => {
    const { db, outer } = fakeDatabase();
    const repository = createAttendanceRepository(db);

    await repository.listRecords(actor, { limit: 50 });

    expect(outer.attendanceRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          reportingUserId: actor.userId,
          subjectEnrollment: {
            termRegistration: {
              studentEnrollment: { studentProfileId: actor.studentProfileId },
            },
          },
        },
      }),
    );
  });

  it("scopes a subject summary to the requested owned enrollment", async () => {
    const { db, outer } = fakeDatabase();
    const repository = createAttendanceRepository(db);

    await repository.getSummary(actor, subjectEnrollmentId);

    expect(outer.subjectEnrollment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: subjectEnrollmentId,
          termRegistration: {
            status: "REGISTERED",
            studentEnrollment: {
              studentProfileId: actor.studentProfileId,
              status: "ACTIVE",
            },
          },
          OR: [
            { status: { in: ["REGISTERED", "AUDIT"] } },
            { status: "WITHDRAWN", attendanceRecords: { some: {} } },
          ],
        }),
      }),
    );
  });

  it("applies an inclusive session-date range to record filtering", async () => {
    const { db, outer } = fakeDatabase();
    const repository = createAttendanceRepository(db);

    await repository.listRecords(actor, {
      subjectEnrollmentId,
      from: "2026-03-01",
      to: "2026-03-31",
      limit: 50,
    });

    expect(outer.attendanceRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          subjectEnrollmentId,
          classSession: {
            sessionDate: {
              gte: new Date("2026-03-01T00:00:00.000Z"),
              lte: new Date("2026-03-31T00:00:00.000Z"),
            },
          },
        }),
      }),
    );
  });

  it("scopes records and summaries to one semester of history", async () => {
    const { db, outer } = fakeDatabase();
    const repository = createAttendanceRepository(db);

    await repository.listRecords(actor, { semester: 3, limit: 50 });
    expect(outer.attendanceRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          reportingUserId: actor.userId,
          subjectEnrollment: {
            termRegistration: {
              studentEnrollment: {
                studentProfileId: actor.studentProfileId,
              },
            },
            courseOffering: { subject: { semester: 3 } },
          },
        }),
      }),
    );

    await repository.getSummary(actor, undefined, undefined, 3);
    expect(outer.subjectEnrollment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          courseOffering: { subject: { semester: 3 } },
        }),
      }),
    );
    expect(outer.attendanceRecord.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          reportingUserId: actor.userId,
          subjectEnrollment: {
            termRegistration: {
              studentEnrollment: {
                studentProfileId: actor.studentProfileId,
              },
            },
            courseOffering: { subject: { semester: 3 } },
          },
        }),
      }),
    );
  });

  it("keeps earlier semesters readable after the current semester changes", async () => {
    const { db, outer } = fakeDatabase();
    const s3 = {
      id: "enrollment-s3",
      courseOfferingId: "offering-s3",
      status: "REGISTERED" as const,
      courseOffering: {
        id: "offering-s3",
        subjectId: "subject-s3",
        section: null,
        subject: {
          id: "subject-s3",
          code: "PCCST303",
          name: "Data Structures",
          semester: 3,
        },
      },
      termRegistration: {
        academicTermId: "term-1",
        academicTerm: {
          id: "term-1",
          name: "Personal attendance tracking",
          startsOn: new Date("1970-01-01T00:00:00.000Z"),
          endsOn: new Date("9999-12-31T00:00:00.000Z"),
        },
      },
    };
    const s4 = {
      ...s3,
      id: "enrollment-s4",
      courseOfferingId: "offering-s4",
      courseOffering: {
        ...s3.courseOffering,
        id: "offering-s4",
        subjectId: "subject-s4",
        subject: {
          id: "subject-s4",
          code: "PCCST402",
          name: "Database Management Systems",
          semester: 4,
        },
      },
    };
    outer.subjectEnrollment.findMany.mockResolvedValue([s4, s3] as never);
    const repository = createAttendanceRepository(db);

    const current = await repository.listSubjects(actor, 4);
    expect(current.semesters).toEqual([3, 4]);
    expect(current.subjects.map((subject) => subject.subjectCode)).toEqual([
      "PCCST402",
    ]);

    const history = await repository.listSubjects(actor, 3);
    expect(history.subjects.map((subject) => subject.subjectCode)).toEqual([
      "PCCST303",
    ]);
  });

  it("keeps a dropped elective as inactive history for that semester", async () => {
    const { db, outer } = fakeDatabase();
    outer.subjectEnrollment.findMany.mockResolvedValue([
      {
        id: "enrollment-dropped",
        courseOfferingId: "offering-dropped",
        status: "WITHDRAWN",
        courseOffering: {
          id: "offering-dropped",
          subjectId: "subject-dropped",
          section: null,
          subject: {
            id: "subject-dropped",
            code: "PECST411",
            name: "Software Engineering",
            semester: 4,
          },
        },
        termRegistration: {
          academicTermId: "term-1",
          academicTerm: {
            id: "term-1",
            name: "Personal attendance tracking",
            startsOn: new Date("1970-01-01T00:00:00.000Z"),
            endsOn: new Date("9999-12-31T00:00:00.000Z"),
          },
        },
      },
    ] as never);
    const repository = createAttendanceRepository(db);

    const catalog = await repository.listSubjects(actor, 4);

    expect(catalog.subjects).toHaveLength(1);
    expect(catalog.subjects[0]).toMatchObject({
      subjectCode: "PECST411",
      active: false,
    });
  });

  it("rejects a second attendance record for the same subject, date and period", async () => {
    const { db, tx } = fakeDatabase();
    tx.subjectEnrollment.findFirst.mockResolvedValue({
      id: subjectEnrollmentId,
      courseOfferingId: "offering-1",
      status: "REGISTERED",
      courseOffering: {
        id: "offering-1",
        subjectId: "subject-1",
        section: null,
        subject: { id: "subject-1", code: "PCCST303", name: "Data Structures" },
      },
      termRegistration: {
        academicTermId: "term-1",
        academicTerm: {
          id: "term-1",
          name: "Personal attendance tracking",
          startsOn: new Date("2026-01-01T00:00:00.000Z"),
          endsOn: new Date("2026-12-31T00:00:00.000Z"),
        },
        studentEnrollment: {
          programmeId: null,
          branchId: "branch-1",
          startDate: new Date("2026-01-01T00:00:00.000Z"),
          endDate: null,
          curriculum: null,
        },
      },
    });
    tx.classSession.upsert.mockResolvedValue({ id: "session-1", status: "PROPOSED" });
    tx.attendanceRecord.findFirst.mockResolvedValue({ id: recordId });
    const repository = createAttendanceRepository(db);

    await expect(
      repository.createRecord(actor, {
        subjectEnrollmentId,
        sessionDate: "2026-03-02",
        startTime: "09:00",
        endTime: "10:00",
        status: "present",
      }),
    ).rejects.toBeInstanceOf(DuplicateAttendanceError);

    expect(tx.attendanceRecord.findFirst).toHaveBeenCalledWith({
      where: { subjectEnrollmentId, classSessionId: "session-1" },
      select: { id: true },
    });
    expect(tx.attendanceRecord.create).not.toHaveBeenCalled();
  });

  it("refuses to mark attendance while a required selection is pending", async () => {
    const { db, tx } = fakeDatabase();
    const repository = createAttendanceRepository(db, {
      isSelectionPending: async () => true,
    });

    await expect(
      repository.createRecord(actor, {
        subjectEnrollmentId,
        sessionDate: "2026-03-02",
        startTime: "09:00",
        endTime: "10:00",
        status: "present",
      }),
    ).rejects.toBeInstanceOf(AttendanceSelectionPendingError);

    expect(tx.subjectEnrollment.findFirst).not.toHaveBeenCalled();
    expect(tx.classSession.upsert).not.toHaveBeenCalled();
    expect(tx.attendanceRecord.create).not.toHaveBeenCalled();
  });

  it("rejects a subject enrollment not owned by the authenticated student", async () => {
    const { db, tx } = fakeDatabase();
    const repository = createAttendanceRepository(db);

    await expect(
      repository.createRecord(actor, {
        subjectEnrollmentId,
        sessionDate: "2026-03-02",
        startTime: "09:00",
        endTime: "10:00",
        status: "present",
      }),
    ).rejects.toBeInstanceOf(AttendanceSubjectNotFoundError);

    expect(tx.subjectEnrollment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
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
      }),
    );
    expect(tx.classSession.upsert).not.toHaveBeenCalled();
    expect(tx.attendanceRecord.create).not.toHaveBeenCalled();
  });

  it("hides another student's record and only targets manual owned entries", async () => {
    const { db, tx } = fakeDatabase();
    const repository = createAttendanceRepository(db);

    await expect(
      repository.updateRecord(actor, recordId, "absent"),
    ).rejects.toBeInstanceOf(AttendanceRecordNotFoundError);

    expect(tx.attendanceRecord.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: recordId,
          reportingUserId: actor.userId,
          subjectEnrollment: {
            termRegistration: {
              studentEnrollment: { studentProfileId: actor.studentProfileId },
            },
          },
          entrySource: "MANUAL",
        },
      }),
    );
    expect(tx.attendanceRecord.update).not.toHaveBeenCalled();
    expect(tx.attendanceCorrection.create).not.toHaveBeenCalled();
  });
});
