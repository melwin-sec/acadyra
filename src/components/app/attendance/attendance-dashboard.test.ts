import { afterEach, describe, expect, it, vi } from "vitest";
import { loadAttendance, type AttendanceFilters } from "./attendance-dashboard";

const filters: AttendanceFilters = { semester: "1", subjectEnrollmentId: "", from: "", to: "" };
const subjects = { data: [], meta: { count: 0, semesters: [1] } };
const records = { data: [], meta: { nextCursor: null } };
const summary = { data: { overall: {}, subjects: [] } };

afterEach(() => vi.unstubAllGlobals());

describe("attendance data loading", () => {
  it("reuses the current semester's subjects for a filter-only change", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/subjects")) return Response.json(subjects);
      if (url.includes("/summary")) return Response.json(summary);
      return Response.json(records);
    });
    vi.stubGlobal("fetch", fetchMock);

    const initial = await loadAttendance(filters);
    expect(initial.semesters).toEqual([1]);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    await loadAttendance({ ...filters, from: "2026-01-01" }, undefined, subjects);
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(fetchMock.mock.calls.filter(([url]) => url.includes("/subjects"))).toHaveLength(1);
  });

  it("surfaces a failed request instead of treating it as empty data", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url.includes("/summary")
        ? Response.json({ error: { message: "Attendance unavailable" } }, { status: 503 })
        : Response.json(url.includes("/subjects") ? subjects : records),
    ));
    await expect(loadAttendance(filters)).rejects.toThrow("Attendance unavailable");
  });
});
