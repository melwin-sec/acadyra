import { describe, expect, it } from "vitest";
import { predictLeave, type PlannedPeriod } from "./leave-prediction";

const monday: PlannedPeriod = { id: "one", subjectId: "a", weekday: "MONDAY", startTime: "09:00", endTime: "10:00" };
const tuesday: PlannedPeriod = { id: "two", subjectId: "a", weekday: "TUESDAY", startTime: "09:00", endTime: "10:00" };
const base = { today: "2026-01-04", dates: ["2026-01-05"], schedule: [monday], exceptions: [], subjects: [{ id: "a", name: "Math", totals: { attended: 3, conducted: 4 } }], target: 75, scheduleComplete: true };

describe("conservative leave prediction", () => {
  it("does not round a shortage to the target", () => {
    expect(predictLeave(base)[0]).toMatchObject({ outcome: "shortage", subjects: [{ missed: 1, meetsTarget: false, percentage: 60 }] });
  });
  it("accumulates consecutive dates and preserves earlier shortages", () => {
    const result = predictLeave({ ...base, dates: ["2026-01-06", "2026-01-05"], schedule: [monday, tuesday] });
    expect(result.map((day) => day.outcome)).toEqual(["shortage", "shortage"]);
    expect(result[1].subjects[0].percentage).toBe(50);
  });
  it("excludes cancelled periods and counts explicit extra periods", () => {
    const result = predictLeave({ ...base, exceptions: [
      { date: "2026-01-05", type: "CANCELLED", subjectId: "a", startTime: "09:00", endTime: "10:00" },
      { date: "2026-01-05", type: "EXTRA", subjectId: "a", startTime: "11:00", endTime: "12:00" },
    ] });
    expect(result[0].subjects[0].missed).toBe(1);
  });
  it("does not claim a safe result when totals or schedules are unknown", () => {
    expect(predictLeave({ ...base, subjects: [{ id: "a", name: "Math", totals: { attended: 0, conducted: 0 } }] })[0].outcome).toBe("unknown");
    expect(predictLeave({ ...base, scheduleComplete: false })[0].outcome).toBe("unknown");
    expect(predictLeave({ ...base, schedule: [] })[0].outcome).toBe("unknown");
  });
  it("keeps later dates unknown after an unresolved exception", () => {
    const result = predictLeave({ ...base, dates: ["2026-01-05", "2026-01-06"], schedule: [monday, tuesday], exceptions: [{ date: "2026-01-05", type: "RESCHEDULED", subjectId: null, startTime: null, endTime: null }] });
    expect(result.map((day) => day.outcome)).toEqual(["unknown", "unknown"]);
  });
  it("credits other scheduled days only when planned mode is explicitly selected", () => {
    const input = { ...base, dates: ["2026-01-06"], schedule: [monday, tuesday] };
    expect(predictLeave(input)[0].subjects[0].percentage).toBe(60);
    expect(predictLeave({ ...input, mode: "planned" })[0].subjects[0].percentage).toBeCloseTo(66.6667, 3);
  });
  it("does not label a plan safe when another scheduled subject has unknown totals", () => {
    const other: PlannedPeriod = { id: "three", subjectId: "b", weekday: "WEDNESDAY", startTime: "09:00", endTime: "10:00" };
    expect(predictLeave({ ...base, schedule: [monday, other], subjects: [{ id: "a", name: "Math", totals: { attended: 40, conducted: 50 } }, { id: "b", name: "Lab", totals: null }] })[0].outcome).toBe("unknown");
  });
  it("does not credit an extra period that was also cancelled", () => {
    const result = predictLeave({ ...base, dates: ["2026-01-06"], schedule: [monday, tuesday], mode: "planned", exceptions: [
      { date: "2026-01-05", type: "EXTRA", subjectId: "a", startTime: "11:00", endTime: "12:00" },
      { date: "2026-01-05", type: "CANCELLED", subjectId: "a", startTime: "11:00", endTime: "12:00" },
    ] });
    expect(result[0].subjects[0].percentage).toBeCloseTo(66.6667, 3);
  });
  it("rejects dates outside the forecast horizon", () => {
    expect(() => predictLeave({ ...base, dates: ["2027-01-01"] })).toThrow();
  });
});
