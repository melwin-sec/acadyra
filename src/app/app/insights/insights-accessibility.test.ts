import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import HistoricalTrends from "./historical-trends";

describe("Insights accessibility contracts", () => {
  it("provides a named keyboard-scrollable table and text alternative to bars", () => {
    const point = { date: "2026-12-21", attended: 3, total: 4 };
    const html = renderToStaticMarkup(createElement(HistoricalTrends, {
      subjects: [{ id: "sample", name: "Synthetic subject", code: null,
        target: 75, status: "active", baseline: null,
        trends: { daily: [point], weekly: [point], monthly: [point] } }],
    }));
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Attendance percentage chart"');
    expect(html).toContain('aria-label="Recorded attendance table" tabindex="0"');
    expect(html).toContain('scope="col"');
    expect(html).toContain('scope="row"');
    expect(html).toContain("3/4 counted units");
    expect(html).toContain("View chart data");
    expect(html).toContain("Target met");
  });

  it("reserves touch targets and supports high contrast without clipping controls", () => {
    const css = readFileSync(new URL("./insights.css", import.meta.url), "utf8").split("/* UXV2-18:")[1];
    expect(css).toContain("min-height: 44px");
    expect(css).toContain("max-width: 100%");
    expect(css).toContain("overflow-wrap: anywhere");
    expect(css).toContain("forced-colors: active");
    expect(css).toContain("outline-color: Highlight");
    const workspace = readFileSync(new URL("../workspace.css", import.meta.url), "utf8").split("/* UXV2-18:")[1];
    expect(workspace).toContain("max-width: 300px");
    expect(workspace).toContain("position: static");
    expect(workspace).toContain("env(safe-area-inset-bottom, 0px)");
    expect(workspace).not.toContain("display: none");
  });
});

describe("UXV3-09 Insights presentation", () => {
  it("keeps chart bars descriptive, target markers distinct, and recorded data accessible", () => {
    const point = { date: "2026-12-21", attended: 3, total: 4 };
    const html = renderToStaticMarkup(createElement(HistoricalTrends, {
      subjects: [{ id: "sample", name: "Synthetic subject", code: null,
        target: 75, status: "active", baseline: null,
        trends: { daily: [point], weekly: [point], monthly: [point] } }],
    }));
    expect(html).toContain("insights-trend-fill");
    expect(html).toContain("insights-trend-target");
    expect(html).toContain("width:75%");
    expect(html).toContain("3/4 counted units");
    expect(html).toContain("Target met");
    expect(html).toContain("Recorded attendance bar");
    expect(html).toContain('aria-label="Recorded attendance table" tabindex="0"');
    expect(html).toContain('class="ux-link insights-page-control"');
  });

  it("preserves recorded-versus-projected labels and existing read-only planner boundaries", () => {
    const leave = readFileSync(new URL("./date-leave-planner.tsx", import.meta.url), "utf8");
    const planner = readFileSync(new URL("./smart-planner.tsx", import.meta.url), "utf8");
    const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    expect(leave).toContain("formatAttendancePercentage(subject.counts)");
    expect(leave).toContain("formatAttendancePercentage(projected)");
    expect(leave).toContain("No attendance is saved or changed.");
    expect(planner).toContain("Recorded attendance");
    expect(planner).toContain("Hypothetical projections");
    expect(planner).toContain("Read-only estimates only. Saved attendance is never modified.");
    expect(page).toContain("Interactive future planning tools are available only for your active semester.");
  });

  it("scopes theme refinements to Insights and preserves native layout and focus", () => {
    const css = readFileSync(new URL("./insights.css", import.meta.url), "utf8").split("/* UXV3-09:")[1];
    expect(css).toContain(".insights-workspace .insights-trend-fill { background: var(--ux-accent); }");
    expect(css).toContain("var(--ux-info)");
    expect(css).toContain("var(--ux-selected)");
    expect(css).toContain("outline-color: Highlight");
    expect(css).not.toMatch(/grid-template|table-layout|position\s*:\s*(fixed|sticky)|overflow\s*:\s*(hidden|clip)|touch-action|overscroll-behavior/);
  });
});
