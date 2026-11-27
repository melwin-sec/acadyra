import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import {
  AttendanceRecordNotFoundError,
  AttendanceSubjectNotFoundError,
} from "./api-errors";
import type { AttendanceActor } from "./api-handlers";
import {
  createAttendanceRepository,
  type AttendanceDatabase,
} from "./api-repository";

const actor: AttendanceActor = {
  userId: "123e4567-e89b-42d3-a456-426614174000",
  studentProfileId: "123e4567-e89b-42d3-a456-426614174001",
};
const subjectEnrollmentId = "123e4567-e89b-42d3-a456-426614174002";
const recordId = "123e4567-e89b-42d3-a456-426614174003";

function fakeDatabase(transaction: Record<string, unknown> = {}) {
  const tx = {
    subjectEnrollment: {
      findFirst: vi.fn(async () => null),
    },
    classSession: {
      upsert: vi.fn(),
    },
    attendanceRecord: {
      findFirst: vi.fn(async () => null),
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
        where: {
          id: subjectEnrollmentId,
          termRegistration: {
            studentEnrollment: { studentProfileId: actor.studentProfileId },
          },
        },
      }),
    );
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
