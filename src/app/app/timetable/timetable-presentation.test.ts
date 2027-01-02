import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./timetable.css", import.meta.url), "utf8");
const refinement = css.split("/* UXV3-07:")[1];
const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const shell = readFileSync(new URL("./timetable-shell.tsx", import.meta.url), "utf8");
const editor = readFileSync(new URL("./weekly-editor.tsx", import.meta.url), "utf8");

describe("UXV3-07 timetable presentation", () => {
  it("keeps schedule geometry and hidden editing controls intact", () => {
    expect(refinement).toBeDefined();
    expect(refinement).not.toMatch(/grid-template|table-layout|display\s*:|position\s*:\s*(fixed|sticky)|overflow\s*:\s*(hidden|clip)|touch-action|overscroll-behavior/);
    expect(css).toContain(".timetable-workspace .tt-class-actions[hidden]");
    expect(css).toContain(".timetable-workspace .tt-save-form[hidden]");
    expect(shell).toContain('className="tt-slot" hidden={!visible}');
  });

  it("styles existing selected and saved states without creating new schedule states", () => {
    expect(refinement).toContain('.tt-view-option[aria-pressed="true"]');
    expect(refinement).toContain('a[data-selected-day="true"]');
    expect(refinement).toMatch(/\.tt-view-option\[aria-pressed="true"\]\s*\{[^}]*text-decoration:\s*none/);
    expect(refinement).toContain("var(--ux-selected)");
    expect(refinement).toContain('data-save-state="draft"');
    expect(refinement).toContain('data-save-state="saved"');
    expect(refinement).toContain('data-save-state="pending"');
    expect(editor).toContain('pending ? "pending" : dirty ? "draft" : "saved"');
    expect(refinement).toContain("outline-color: Highlight");
    expect(refinement).toContain("var(--ux-on-action)");
  });

  it("retains actual exception types, timing fields and explicit schedule wording", () => {
    expect(page).toContain("data-exception-type={e.type}");
    expect(page).toContain("Holiday — no planned classes.");
    expect(page).toContain("Cancel scheduled class");
    expect(page).toContain("Save extra class");
    expect(page).toContain('name="expected_timings"');
    expect(page).toContain('name={"start_" + p}');
    expect(page).toContain('name={"end_" + p}');
    for (const type of ["holiday", "cancelled", "extra"]) {
      expect(refinement).toContain('data-exception-type="' + type + '"');
    }
    expect(refinement).toContain("var(--ux-warning)");
    expect(refinement).toContain("var(--ux-danger)");
    expect(refinement).toContain("var(--ux-success)");
  });
});
