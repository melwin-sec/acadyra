import { describe, expect, it } from "vitest";
import { collectAttendanceBaselines } from "./attendance-baseline-read";

const baseline = { id: "baseline-a", student_subject_id: "a", cutoff_date: "2026-12-01", total_classes: 10, attended_classes: 8 };

describe("embedded attendance baseline integrity", () => {
  it("preserves audit IDs, absent baselines and both relationship representations", () => {
    for (const relation of [baseline, [baseline]]) {
      expect(collectAttendanceBaselines([{ id: "a", baselines: relation }, { id: "b", baselines: [] }, { id: "c", baselines: null }])).toEqual([baseline]);
    }
    expect(collectAttendanceBaselines([])).toEqual([]);
    expect(collectAttendanceBaselines([{ id: "a", baselines: [] }])).toEqual([]);
  });
  it("rejects missing IDs, wrong subjects, duplicates and invalid totals", () => {
    for (const relation of [undefined, [baseline, baseline], { ...baseline, id: "" }, { ...baseline, id: undefined }, { ...baseline, student_subject_id: "other" }, { ...baseline, attended_classes: 11 }, { ...baseline, total_classes: -1 }, { ...baseline, total_classes: 1.5 }]) {
      expect(collectAttendanceBaselines([{ id: "a", baselines: relation }])).toBeNull();
    }
    expect(collectAttendanceBaselines([{ id: "a", baselines: [] }, { id: "a", baselines: [] }])).toBeNull();
    expect(collectAttendanceBaselines([{ id: "a", baselines: baseline }, { id: "b", baselines: { ...baseline, student_subject_id: "b" } }])).toBeNull();
  });
});
