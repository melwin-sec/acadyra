import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RiskOverview from "./risk-overview";
import AttendanceInsights from "./attendance-insights";
import Prediction from "./prediction";
import LeavePlanner from "./leave-planner";
import RecoveryPlanner from "./recovery-planner";
import GoalSimulator from "./goal-simulator";

describe("attendance intelligence presentation", () => {
  const subjects = [
    { id: "stable", name: "Stable course", counts: { attended: 9, total: 10 }, target: 75 },
    { id: "empty", name: "Unmeasured course", counts: { attended: 0, total: 0 }, target: 85 },
    { id: "recover", name: "Recovery course", counts: { attended: 3, total: 5 }, target: 75 },
    { id: "unreachable", name: "Unreachable course", counts: { attended: 1, total: 2 }, target: 100 },
  ];
  it("preserves risk ordering, evidence, unknowns and recovery outcomes", () => {
    const html = renderToStaticMarkup(createElement(RiskOverview, { subjects }));
    expect(html.indexOf("Unreachable course")).toBeLessThan(html.indexOf("Recovery course"));
    expect(html.indexOf("Recovery course")).toBeLessThan(html.indexOf("Unmeasured course"));
    expect(html.indexOf("Unmeasured course")).toBeLessThan(html.indexOf("Stable course"));
    expect(html).toContain("Cannot reach target by attending more classes alone");
    expect(html).toContain("Attend 3 more counted units without misses");
    expect(html).toContain("Not assessed yet");
    expect(html).toContain("Not started");
  });
  it("keeps recommendation units and exact custom targets visible", () => {
    const input = { ...subjects[2], target: 75.25, countingMode: "per_session" as const };
    const html = renderToStaticMarkup(createElement(AttendanceInsights, { subjects: [input] }));
    expect(html).toContain("75.25%");
    expect(html).toContain("counted sessions");
    expect(html).toContain("Advisory only.");
  });
  it("retains zero safe units and read-only scenario controls", () => {
    const props = { counts: { attended: 3, total: 4 }, target: 75, countingMode: "per_period" as const };
    const prediction = renderToStaticMarkup(createElement(Prediction, props));
    expect(prediction).toContain("75.00%");
    expect(prediction).toContain("miss up to 0 additional counted periods");
    for (const html of [
      prediction,
      renderToStaticMarkup(createElement(LeavePlanner, props)),
      renderToStaticMarkup(createElement(RecoveryPlanner, props)),
      renderToStaticMarkup(createElement(GoalSimulator, props)),
    ]) {
      expect(html).toContain('type="button"');
      expect(html).toContain('max="10000"');
      expect(html).not.toContain("<form");
      expect(html).not.toContain('type="submit"');
    }
  });
  it("does not fabricate an advisory when no subjects exist", () => {
    expect(renderToStaticMarkup(createElement(RiskOverview, { subjects: [] }))).toBe("");
    expect(renderToStaticMarkup(createElement(AttendanceInsights, { subjects: [] }))).toBe("");
  });
});
