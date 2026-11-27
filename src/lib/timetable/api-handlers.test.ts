import { describe, expect, it, vi } from "vitest";
import {
  createTimetableHandlers,
  TimetableContextNotFoundError,
  type TimetableReader,
} from "./api-handlers";

const actor = { studentProfileId: "123e4567-e89b-42d3-a456-426614174001" };
const enrollmentId = "123e4567-e89b-42d3-a456-426614174002";
const termId = "123e4567-e89b-42d3-a456-426614174003";
const emptyReader: TimetableReader = { list: vi.fn(async () => []) };

function api(reader: TimetableReader = emptyReader, authenticated = true) {
  return createTimetableHandlers(
    async () =>
      authenticated
        ? { kind: "authenticated" as const, actor }
        : { kind: "unauthenticated" as const },
    reader,
  );
}

describe("timetable API handlers", () => {
  it("returns timetable entries for the authenticated student's academic context", async () => {
    const reader: TimetableReader = {
      list: vi.fn(async () => [
        {
          id: "123e4567-e89b-42d3-a456-426614174004",
          name: "Term One",
          studentEnrollmentId: enrollmentId,
          academicTermId: termId,
          academicTermName: "Term One",
          curriculumId: null,
          entries: [
            {
              id: "123e4567-e89b-42d3-a456-426614174005",
              courseOfferingId: "123e4567-e89b-42d3-a456-426614174006",
              subjectId: "123e4567-e89b-42d3-a456-426614174007",
              subjectCode: "SUB-1",
              subjectName: "Subject One",
              section: null,
              weekday: "monday" as const,
              startTime: "09:00",
              endTime: "10:00",
              location: "Room 1",
            },
          ],
          exceptions: [],
        },
      ]),
    };
    const result = await api(reader).list(
      new Request(`http://localhost/api/v1/timetable?studentEnrollmentId=${enrollmentId}&academicTermId=${termId}`),
    );
    expect(result.status).toBe(200);
    expect((await result.json()).meta).toEqual({ count: 1 });
    expect(reader.list).toHaveBeenCalledWith(actor, {
      studentEnrollmentId: enrollmentId,
      academicTermId: termId,
    });
  });

  it("returns a consistent empty timetable response", async () => {
    const result = await api().list(new Request("http://localhost/api/v1/timetable"));
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({ data: [], meta: { count: 0 } });
  });

  it("rejects unauthenticated, malformed, and unowned academic contexts", async () => {
    expect(
      (await api(emptyReader, false).list(new Request("http://localhost/api/v1/timetable"))).status,
    ).toBe(401);
    expect(
      (await api().list(new Request("http://localhost/api/v1/timetable?academicTermId=invalid"))).status,
    ).toBe(400);
    const reader: TimetableReader = {
      list: vi.fn(async () => {
        throw new TimetableContextNotFoundError();
      }),
    };
    expect(
      (await api(reader).list(new Request(`http://localhost/api/v1/timetable?studentEnrollmentId=${enrollmentId}`))).status,
    ).toBe(404);
  });
});
