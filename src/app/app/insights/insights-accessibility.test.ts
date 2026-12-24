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
