import { describe, expect, it, vi } from "vitest";
import type { AcademicProgressView } from "./api-contract";
import {
  createProgressHandlers,
  ProgressContextNotFoundError,
  type ProgressReader,
} from "./api-handlers";

const actor = { studentProfileId: "123e4567-e89b-42d3-a456-426614174001" };
const enrollmentId = "123e4567-e89b-42d3-a456-426614174002";
const emptyReader: ProgressReader = { list: vi.fn(async () => []) };

function api(reader: ProgressReader = emptyReader, authenticated = true) {
  return createProgressHandlers(
    async () =>
      authenticated
        ? { kind: "authenticated" as const, actor }
        : { kind: "unauthenticated" as const },
    reader,
  );
}

describe("academic progress API handlers", () => {
  it("returns persisted attendance progress only for the authenticated student", async () => {
    const data: AcademicProgressView[] = [{
      studentEnrollmentId: enrollmentId,
      academicTermId: "123e4567-e89b-42d3-a456-426614174003",
      academicTermName: "Term One",
      curriculumId: null,
      attendance: {
        overall: {
          totalRecordedClasses: 1,
          attendedClasses: 1,
          absentClasses: 0,
          otherStatuses: 0,
          attendancePercentage: 100,
        },
        subjects: [],
      },
    }];
    const reader: ProgressReader = { list: vi.fn(async () => data) };
    const result = await api(reader).list(new Request("http://localhost/api/v1/progress"));
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({ data, meta: { count: 1 } });
    expect(reader.list).toHaveBeenCalledWith(actor, {});
  });

  it("rejects unauthenticated, malformed, and cross-student contexts", async () => {
    expect(
      (await api(emptyReader, false).list(new Request("http://localhost/api/v1/progress"))).status,
    ).toBe(401);
    expect(
      (await api().list(new Request("http://localhost/api/v1/progress?studentEnrollmentId=nope"))).status,
    ).toBe(400);
    const reader: ProgressReader = {
      list: vi.fn(async () => {
        throw new ProgressContextNotFoundError();
      }),
    };
    expect(
      (await api(reader).list(new Request(`http://localhost/api/v1/progress?studentEnrollmentId=${enrollmentId}`))).status,
    ).toBe(404);
  });
});
