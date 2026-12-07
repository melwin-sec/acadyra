import { describe, expect, it } from "vitest";
import {
  ATTENDANCE_TIME_ZONE,
  attendanceDateValue,
  formatAttendanceDate,
  isFutureAttendanceDate,
  isValidAttendanceDate,
  localToday,
} from "./attendance-date";

describe("attendance calendar dates", () => {
  it("uses the college's local calendar date", () => {
    expect(ATTENDANCE_TIME_ZONE).toBe("Asia/Kolkata");
    // 18:29 UTC is already the next day in India.
    expect(localToday(new Date("2026-12-06T18:29:00.000Z"))).toBe("2026-12-06");
    expect(localToday(new Date("2026-12-06T18:31:00.000Z"))).toBe("2026-12-07");
  });

  it("accepts real calendar dates only", () => {
    expect(isValidAttendanceDate("2026-02-28")).toBe(true);
    expect(isValidAttendanceDate("2026-02-30")).toBe(false);
    expect(isValidAttendanceDate("06-02-2026")).toBe(false);
    expect(isValidAttendanceDate("2026-2-6")).toBe(false);
    expect(isValidAttendanceDate("")).toBe(false);
  });

  it("treats today and yesterday as recordable and tomorrow as future", () => {
    const now = new Date("2026-12-06T08:00:00.000Z");

    expect(isFutureAttendanceDate("2026-12-06", now)).toBe(false);
    expect(isFutureAttendanceDate("2026-12-05", now)).toBe(false);
    expect(isFutureAttendanceDate("2026-12-07", now)).toBe(true);
  });

  it("uses the India boundary rather than the UTC boundary", () => {
    // 19:00 UTC on 6 December is 00:30 on 7 December in India.
    const now = new Date("2026-12-06T19:00:00.000Z");

    expect(isFutureAttendanceDate("2026-12-06", now)).toBe(false);
    expect(isFutureAttendanceDate("2026-12-07", now)).toBe(false);
    expect(isFutureAttendanceDate("2026-12-08", now)).toBe(true);
  });

  it("stores the same calendar day it received", () => {
    expect(attendanceDateValue("2026-03-01").toISOString()).toBe(
      "2026-03-01T00:00:00.000Z",
    );
    expect(formatAttendanceDate("2026-03-01")).toContain("2026");
  });
});
