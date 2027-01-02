import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./attendance.css", import.meta.url), "utf8");
const refinement = css.split("/* UXV3-06:")[1];
const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");

describe("UXV3-06 attendance presentation", () => {
  it("isolates the new appearance from the dedicated Insights route and table geometry", () => {
    expect(refinement).toBeDefined();
    const selectors = [...refinement.matchAll(/(?:^|\n)\s*(\.attendance-workspace[^\n]*)/g)].map(match => match[1]);
    expect(selectors.length).toBeGreaterThan(20);
    expect(selectors.every(selector => selector.startsWith(".attendance-workspace:not(.insights-workspace)"))).toBe(true);
    expect(refinement).not.toMatch(/grid-template|table-layout|touch-action|overscroll-behavior|position:\s*(fixed|sticky)|overflow:\s*(hidden|clip)/);
  });

  it("retains explicit pressed and disabled states, semantic outcome colors and keyboard focus", () => {
    expect(refinement).toContain('button[data-outcome="present"] { --outcome-ink: var(--ux-success); }');
    expect(refinement).toContain('button[data-outcome="absent"] { --outcome-ink: var(--ux-danger); }');
    expect(refinement).toContain('button[data-outcome="cancelled"] { --outcome-ink: var(--ux-neutral); }');
    expect(refinement).toContain('button[aria-pressed="true"]');
    expect(refinement).toMatch(/button\[aria-pressed="true"\]\s*\{[^}]*text-decoration:\s*none/);
    expect(refinement).toContain("outline: 2px solid var(--ux-focus)");
    expect(refinement).toContain("opacity: 1");
    expect(refinement).toContain("var(--ux-on-action)");
    expect(refinement).toContain("outline-color: Highlight");
  });

  it("uses the existing target assessment rather than deriving a new rounded status", () => {
    expect(page).toContain('data-target-state={t.meets === null ? "unassessed" : t.meets ? "met" : "below"}');
    expect(page).toContain("Not assessed — no counted attendance.");
    expect(page).toContain('t.meets ? "Target met" : "Below target"');
    expect(page).toContain("formatAttendancePercentage(c)");
    expect(refinement).toContain('data-target-state="unassessed"');
    expect(refinement).toContain('data-target-state="below"');
    expect(refinement).toContain('data-target-state="met"');
  });
});
