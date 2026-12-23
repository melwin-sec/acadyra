import { describe, expect, it } from "vitest";
import { attendanceTrends } from "./attendance-trends";
import { countsFor, type AttendanceRow } from "./attendance";

const row = (attendance_date: string, status: string, units = 1, voided_at: string | null = null): AttendanceRow => ({ attendance_date, status, units, voided_at });
const rows = [
  row("2026-02-02", "present", 3), row("2026-01-31", "absent", 2),
  row("2026-02-01", "late"), row("2026-02-02", "absent"),
  row("2026-02-03", "cancelled"), row("2026-02-04", "excused"),
  row("2026-02-05", "present", 2, "2026-02-06"),
];
describe("historical attendance trends", () => {
  it("groups recorded units by date without invented missing days", () => {
    expect(attendanceTrends(rows, null, "daily")).toEqual([
      { date: "2026-01-31", attended: 0, total: 2 },
      { date: "2026-02-01", attended: 1, total: 1 },
      { date: "2026-02-02", attended: 3, total: 4 },
    ]);
  });
  it("groups weeks starting Monday across month boundaries", () => {
    expect(attendanceTrends(rows, null, "weekly")).toEqual([
      { date: "2026-01-26", attended: 1, total: 3 },
      { date: "2026-02-02", attended: 3, total: 4 },
    ]);
  });
  it("groups calendar months using counted units, not average percentages", () => {
    expect(attendanceTrends(rows, null, "monthly")).toEqual([
      { date: "2026-01", attended: 0, total: 2 },
      { date: "2026-02", attended: 4, total: 5 },
    ]);
  });
  it("excludes baseline snapshot and superseded dates inclusively", () => {
    const baseline = { cutoff_date: "2026-02-01", attended_classes: 9, total_classes: 10 };
    const points = attendanceTrends(rows, baseline, "daily");
    expect(points).toEqual([{ date: "2026-02-02", attended: 3, total: 4 }]);
    expect(countsFor(rows, baseline)).toEqual({ attended: 12, total: 14 });
  });
  it("returns no chart points for empty or baseline-only history", () => {
    expect(attendanceTrends([], null, "daily")).toEqual([]);
    expect(attendanceTrends(rows, { cutoff_date: "2026-02-06", attended_classes: 9, total_classes: 10 }, "weekly")).toEqual([]);
  });
  it("reconciles all recorded buckets with canonical counts without mutation", () => {
    const snapshot = JSON.stringify(rows);
    for (const period of ["daily", "weekly", "monthly"] as const) {
      const sum = attendanceTrends(rows, null, period).reduce((a, p) => ({ attended: a.attended + p.attended, total: a.total + p.total }), { attended: 0, total: 0 });
      expect(sum).toEqual(countsFor(rows, null));
    }
    expect(JSON.stringify(rows)).toBe(snapshot);
  });
});
