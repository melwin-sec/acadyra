import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("PLR-02C professional design contract", () => {
  it("keeps public information and workspace dashboard surfaces free of decorative gradients", () => {
    for (const path of ["./public.module.css", "./public-info.module.css", "../../app/app/dashboard.css"]) {
      expect(read(path)).not.toMatch(/(?:linear|radial|conic)-gradient\(/);
    }
  });

  it("uses the shared control radius for interactive Insights subject selectors", () => {
    const css = read("../../app/app/insights/insights.css");
    expect(css).toMatch(/\.insights-workspace \.insights-subject-chip\s*\{[^}]*border-radius:\s*var\(--ux-radius-control\)/);
    expect(css).toContain('.insights-subject-chip[aria-pressed="true"]');
    expect(css).toContain(".insights-subject-chip:focus-visible");
  });

  it("retains meaningful academic headings and the approved landing copy", () => {
    for (const [path, heading] of [
      ["../../app/app/attendance/page.tsx", "My attendance: S"],
      ["../../app/app/timetable/page.tsx", "My timetable: S"],
      ["../../app/app/subjects/page.tsx", "My subjects: S"],
      ["../../app/app/insights/page.tsx", "My insights: S"],
    ]) {
      const source = read(path);
      expect(source).toContain(heading);
      expect(source).not.toContain(heading.replace(": S", " — S"));
    }
    const landing = read("../../app/page.tsx");
    expect(landing).toContain("Know your attendance.");
    expect(landing).toContain("Plan your next leave.");
    expect(landing).toContain("Already mid-semester?");
  });
});
