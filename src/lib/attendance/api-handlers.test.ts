import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AttendanceRecordNotFoundError,
  AttendanceSelectionPendingError,
} from "./api-errors";
import {
  createAttendanceHandlers,
  type AttendanceActor,
  type AttendanceReader,
} from "./api-handlers";
import type {
  AttendanceRecordView,
  AttendanceSummary,
} from "./api-contract";

const actor: AttendanceActor = {
  userId: "123e4567-e89b-42d3-a456-426614174000",
  studentProfileId: "123e4567-e89b-42d3-a456-426614174001",
  currentSemester: 3,
};
const subjectEnrollmentId = "123e4567-e89b-42d3-a456-426614174002";
const recordId = "123e4567-e89b-42d3-a456-426614174003";

const emptySummary: AttendanceSummary = {
  overall: {
    totalRecordedClasses: 0,
    attendedClasses: 0,
    absentClasses: 0,
    otherStatuses: 0,
    attendancePercentage: null,
  },
  subjects: [],
};

const emptyReader: AttendanceReader = {
  listSubjects: vi.fn(async () => ({ subjects: [], semesters: [] })),
  listRecords: vi.fn(async () => ({ records: [], nextCursor: null })),
  getSummary: vi.fn(async () => emptySummary),
  createRecord: vi.fn(async (): Promise<AttendanceRecordView> => {
    throw new Error("unexpected create");
  }),
  updateRecord: vi.fn(async (): Promise<AttendanceRecordView> => {
    throw new Error("unexpected update");
  }),
};

function request(path: string, init?: RequestInit): Request {
  return new Request(`http://localhost${path}`, init);
}

function handlers(
  reader: AttendanceReader = emptyReader,
  authentication:
    | { kind: "authenticated"; actor: AttendanceActor }
    | { kind: "unauthenticated" }
    | { kind: "student-profile-required" } = { kind: "authenticated", actor },
) {
  return createAttendanceHandlers(async () => authentication, reader);
}

describe("attendance API handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("requires authentication and a student profile", async () => {
    const unauthenticated = handlers(emptyReader, {
      kind: "unauthenticated",
    });
    const noProfile = handlers(emptyReader, {
      kind: "student-profile-required",
    });

    expect((await unauthenticated.records.GET(request("/api/v1/attendance"))).status).toBe(401);
    expect((await noProfile.subjects(request("/api/v1/attendance/subjects"))).status).toBe(403);
    expect(emptyReader.listRecords).not.toHaveBeenCalled();
    expect(emptyReader.listSubjects).not.toHaveBeenCalled();
  });

  it("lists only through the authenticated actor and validates filters", async () => {
    const api = handlers();
    const valid = await api.records.GET(
      request(`/api/v1/attendance?subjectEnrollmentId=${subjectEnrollmentId}&limit=25`),
    );
    const body = await valid.json();

    expect(valid.status).toBe(200);
    expect(body).toEqual({ data: [], meta: { count: 0, nextCursor: null } });
    expect(emptyReader.listRecords).toHaveBeenCalledWith(actor, {
      subjectEnrollmentId,
      semester: 3,
      from: undefined,
      to: undefined,
      limit: 25,
      cursor: undefined,
    });

    const invalid = await api.records.GET(
      request("/api/v1/attendance?limit=101"),
    );
    expect(invalid.status).toBe(400);
    expect(emptyReader.listRecords).toHaveBeenCalledTimes(1);
  });

  it("forwards an inclusive subject and date filter and rejects an inverted range", async () => {
    const api = handlers();
    const filtered = await api.records.GET(
      request(
        `/api/v1/attendance?subjectEnrollmentId=${subjectEnrollmentId}&from=2026-03-01&to=2026-03-31`,
      ),
    );

    expect(filtered.status).toBe(200);
    expect(emptyReader.listRecords).toHaveBeenCalledWith(actor, {
      subjectEnrollmentId,
      semester: 3,
      from: "2026-03-01",
      to: "2026-03-31",
      limit: 50,
      cursor: undefined,
    });

    const inverted = await api.records.GET(
      request("/api/v1/attendance?from=2026-04-01&to=2026-03-31"),
    );
    expect(inverted.status).toBe(400);

    const summary = await api.summary(
      request("/api/v1/attendance/summary?from=2026-03-01&to=2026-03-31"),
    );
    expect(summary.status).toBe(200);
    expect(emptyReader.getSummary).toHaveBeenCalledWith(
      actor,
      undefined,
      {
        from: "2026-03-01",
        to: "2026-03-31",
      },
      3,
    );
  });

  it.each(["present", "absent"] as const)(
    "creates a valid %s record without accepting a client identity",
    async (status) => {
      const createRecord = vi.fn(async () => ({
        id: recordId,
        subjectEnrollmentId,
        subjectId: "123e4567-e89b-42d3-a456-426614174004",
        subjectCode: "TEST-1",
        subjectName: "Test Subject",
        academicTermId: "123e4567-e89b-42d3-a456-426614174005",
        academicTermName: "Test Term",
        sessionDate: "2026-02-02",
        startTime: "09:00",
        endTime: "10:00",
        status,
        verificationStatus: "unverified" as const,
        createdAt: "2026-02-02T09:00:00.000Z",
      }));
      const reader = { ...emptyReader, createRecord };
      const api = handlers(reader);
      const result = await api.records.POST(
        request("/api/v1/attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subjectEnrollmentId,
            sessionDate: "2026-02-02",
            startTime: "09:00",
            endTime: "10:00",
            status,
          }),
        }),
      );

      expect(result.status).toBe(201);
      expect(createRecord).toHaveBeenCalledWith(actor, {
        subjectEnrollmentId,
        sessionDate: "2026-02-02",
        startTime: "09:00",
        endTime: "10:00",
        status,
      });

      const withClientIdentity = await api.records.POST(
        request("/api/v1/attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subjectEnrollmentId,
            sessionDate: "2026-02-02",
            startTime: "09:00",
            endTime: "10:00",
            status,
            studentId: "attacker-controlled",
          }),
        }),
      );
      expect(withClientIdentity.status).toBe(400);
      expect(createRecord).toHaveBeenCalledTimes(1);
    },
  );

  it("rejects malformed dates, periods, and statuses", async () => {
    const api = handlers();
    const invalidBodies = [
      {
        subjectEnrollmentId,
        sessionDate: "2026-02-30",
        startTime: "09:00",
        endTime: "10:00",
        status: "present",
      },
      {
        subjectEnrollmentId,
        sessionDate: "2026-02-02",
        startTime: "10:00",
        endTime: "09:00",
        status: "present",
      },
      {
        subjectEnrollmentId,
        sessionDate: "2026-02-02",
        startTime: "09:00",
        endTime: "10:00",
        status: "late",
      },
    ];

    for (const body of invalidBodies) {
      const result = await api.records.POST(
        request("/api/v1/attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
      expect(result.status).toBe(400);
    }
    expect(emptyReader.createRecord).not.toHaveBeenCalled();
  });

  it("maps a pending required selection to a conflict response", async () => {
    const createRecord = vi.fn(async () => {
      throw new AttendanceSelectionPendingError();
    });
    const api = handlers({ ...emptyReader, createRecord });
    const result = await api.records.POST(
      request("/api/v1/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectEnrollmentId,
          sessionDate: "2026-02-02",
          startTime: "09:00",
          endTime: "10:00",
          status: "present",
        }),
      }),
    );

    expect(result.status).toBe(409);
    expect(await result.json()).toEqual({
      error: {
        code: "SUBJECT_SELECTION_REQUIRED",
        message:
          "Finish your current semester subject choices before marking attendance.",
      },
    });
  });

  it("maps duplicate database entries to a safe conflict response", async () => {
    const createRecord = vi.fn(async () => {
      throw { code: "P2002" };
    });
    const api = handlers({ ...emptyReader, createRecord });
    const result = await api.records.POST(
      request("/api/v1/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectEnrollmentId,
          sessionDate: "2026-02-02",
          startTime: "09:00",
          endTime: "10:00",
          status: "present",
        }),
      }),
    );

    expect(result.status).toBe(409);
    expect(await result.json()).toEqual({
      error: {
        code: "DUPLICATE_ATTENDANCE",
        message: "Attendance is already recorded for this subject, date and period.",
      },
    });
  });

  it("returns a safe configuration response for a missing attendance schema relation", async () => {
    const listSubjects = vi.fn(async () => {
      throw { code: "P2021", name: "PrismaClientKnownRequestError" };
    });
    const result = await handlers({ ...emptyReader, listSubjects }).subjects(
      request("/api/v1/attendance/subjects"),
    );

    expect(result.status).toBe(503);
    expect(await result.json()).toEqual({
      error: {
        code: "ATTENDANCE_SCHEMA_UNAVAILABLE",
        message:
          "Attendance data is temporarily unavailable while its database schema is being updated.",
      },
    });
  });

  it("returns an empty persisted summary and validates summary filters", async () => {
    const api = handlers();
    const result = await api.summary(request("/api/v1/attendance/summary"));
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({ data: emptySummary });

    const invalid = await api.summary(
      request("/api/v1/attendance/summary?subjectEnrollmentId=not-a-uuid"),
    );
    expect(invalid.status).toBe(400);
  });

  it("allows owned updates and hides records the repository cannot authorize", async () => {
    const updateRecord = vi.fn(async () => {
      throw new AttendanceRecordNotFoundError();
    });
    const api = handlers({ ...emptyReader, updateRecord });
    const result = await api.record.PATCH(
      request(`/api/v1/attendance/${recordId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "absent" }),
      }),
    );

    expect(result.status).toBe(404);
    expect(updateRecord).toHaveBeenCalledWith(actor, recordId, "absent");
  });

  it("defaults every view to the student's current semester", async () => {
    const listSubjects = vi.fn(async () => ({
      subjects: [],
      semesters: [3, 4],
    }));
    const api = handlers({ ...emptyReader, listSubjects });

    const subjects = await api.subjects(
      request("/api/v1/attendance/subjects"),
    );
    expect(listSubjects).toHaveBeenCalledWith(actor, 3);
    expect(await subjects.json()).toEqual({
      data: [],
      meta: { count: 0, semesters: [3, 4] },
    });

    await api.subjects(request("/api/v1/attendance/subjects?semester=4"));
    expect(listSubjects).toHaveBeenLastCalledWith(actor, 4);

    await api.records.GET(request("/api/v1/attendance?semester=4"));
    expect(emptyReader.listRecords).toHaveBeenLastCalledWith(
      actor,
      expect.objectContaining({ semester: 4 }),
    );

    await api.summary(request("/api/v1/attendance/summary?semester=4"));
    expect(emptyReader.getSummary).toHaveBeenLastCalledWith(
      actor,
      undefined,
      { from: undefined, to: undefined },
      4,
    );
  });

  it("rejects an unsupported semester filter", async () => {
    const api = handlers();

    expect((await api.subjects(request("/api/v1/attendance/subjects?semester=9"))).status).toBe(
      400,
    );
    expect((await api.records.GET(request("/api/v1/attendance?semester=0"))).status).toBe(
      400,
    );
    expect((await api.summary(request("/api/v1/attendance/summary?semester=x"))).status).toBe(
      400,
    );
    expect(emptyReader.listRecords).not.toHaveBeenCalled();
  });

  it("accepts a backdated class and rejects a future date", async () => {
    const createRecord = vi.fn(
      async () => ({ id: recordId }) as unknown as AttendanceRecordView,
    );
    const api = handlers({ ...emptyReader, createRecord });
    const payload = {
      subjectEnrollmentId,
      startTime: "09:00",
      endTime: "10:00",
      status: "present" as const,
    };

    const past = await api.records.POST(
      request("/api/v1/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, sessionDate: "2020-01-15" }),
      }),
    );
    expect(past.status).toBe(201);
    expect(createRecord).toHaveBeenCalledWith(
      actor,
      expect.objectContaining({ sessionDate: "2020-01-15" }),
    );

    const future = await api.records.POST(
      request("/api/v1/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, sessionDate: "2999-01-01" }),
      }),
    );
    expect(future.status).toBe(422);
    expect(await future.json()).toEqual({
      error: {
        code: "FUTURE_ATTENDANCE_DATE",
        message: "Attendance cannot be recorded for a future date.",
      },
    });
    expect(createRecord).toHaveBeenCalledTimes(1);
  });

  it("does not expose unexpected database errors", async () => {
    const listSubjects = vi.fn(async () => {
      throw new Error("sensitive database detail");
    });
    const api = handlers({ ...emptyReader, listSubjects });
    const result = await api.subjects(request("/api/v1/attendance/subjects"));

    expect(result.status).toBe(500);
    expect(await result.text()).not.toContain("sensitive database detail");
  });
});
