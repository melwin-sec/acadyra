import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SubjectSubmitButton } from "./subject-submit-button";

const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./subjects.css", import.meta.url), "utf8");

describe("subject management presentation", () => {
  it("preserves the existing named native submit controls", () => {
    for (const label of ["Save preferences", "Replace subject", "Add custom subject", "Start next semester"]) {
      const props: Parameters<typeof SubjectSubmitButton>[0] = {
        children: label, pendingLabel: "Saving…", className: "subject-button",
      };
      const html = renderToStaticMarkup(createElement(SubjectSubmitButton, props));
      expect(html).toContain('type="submit"');
      expect(html).toContain('aria-live="polite"');
      expect(html).toContain(label);
      expect(html).not.toContain('disabled=""');
      expect(page).toContain(">" + label + "</SubjectSubmitButton>");
    }
  });
  it("keeps target precision, counting mode and explicit confirmations in the route source", () => {
    expect(page).toContain('name="target" type="number" min={75} max={100} step="0.01" required defaultValue={s.attendance_target}');
    expect(page).toContain('name="counting_mode" aria-label="Counting method" defaultValue={s.counting_mode}');
    expect(page).toContain('name="curriculum_id" aria-label="Replacement subject" defaultValue="" required');
    expect(page).toContain('name="confirm_archive" value="yes" required');
    expect(page).toContain('name="confirm_rollover" value="yes" required');
    expect(page).toContain('name="archive_semester_id" value={active.id}');
    expect(page).toContain("Existing units are preserved.");
    expect(page).toContain("Nothing is transferred.");
    expect(page).toContain("Existing subjects and attendance stay in the previous semester.");
  });
  it("retains read-only history, subject identity and established browser labels", () => {
    expect(page).toContain('aria-label={s.name}');
    expect(page).toContain('My subjects — S${viewing.semester}');
    expect(page).toContain('Archived semester — read only.');
    expect(page).toContain('Correct subject choice');
    expect(page).toContain('aria-label="Semester history"');
    expect(page).toContain('Saved attendance target');
    expect(page).toContain('No other eligible alternatives');
    expect(page).not.toContain('Overall attendance');
  });
  it("includes scoped wrapping, focus, touch sizing and system preferences", () => {
    expect(css).toContain("overflow-wrap: anywhere");
    expect(css).toContain("min-height: 48px");
    expect(css).toContain("outline: 2px solid var(--ux-focus)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("@media (forced-colors: active)");
  });
});

describe("UXV3-08 subject and semester refinement", () => {
  const refinement = css.split("/* UXV3-08:")[1].split("/* Compact subject index")[0];

  it("distinguishes active and archived semesters using the existing read-only state", () => {
    expect(page).toContain('data-semester-state={readonly?"archived":"active"}');
    expect(refinement).toContain('[data-semester-state="archived"]');
    expect(refinement).toContain("var(--ux-neutral)");
    expect(refinement).toContain('.subject-history a[aria-current="page"]');
    expect(refinement).toMatch(/\.subject-history a\[aria-current="page"\]\s*\{[^}]*text-decoration:\s*none/);
    expect(page).toContain('const readonly = viewing.status==="archived"');
  });

  it("emphasizes the existing consequences without weakening native confirmations", () => {
    expect(page).toContain('className="subject-confirmation flex items-start gap-2"><input type="checkbox" name="confirm_archive" value="yes" required');
    expect(page).toContain('className="subject-confirmation flex items-start gap-2"><input type="checkbox" name="confirm_rollover" value="yes" required');
    expect(page).toContain('className="subject-compulsory list-disc pl-5"');
    expect(page).toContain('className="subject-preservation-note text-sm"');
    expect(refinement).toContain("var(--ux-warning)");
    expect(refinement).toContain('button.subject-button[aria-busy="true"]');
    expect(refinement).toContain("var(--ux-pending)");
  });

  it("keeps the subject grid and native disclosures while supporting narrow viewports and system colors", () => {
    expect(refinement).toContain(".subject-disclosure[open] > summary");
    expect(refinement).toContain("env(safe-area-inset-left, 0px)");
    expect(refinement).toContain("env(safe-area-inset-right, 0px)");
    expect(refinement).toContain("@media (max-width: 360px)");
    expect(refinement).toContain("outline-color: Highlight");
    expect(refinement).not.toContain(".subject-grid");
    expect(refinement).not.toMatch(/position\s*:\s*(fixed|sticky)|overflow\s*:\s*(hidden|clip)|touch-action|overscroll-behavior/);
  });
});

describe("compact subject management", () => {
  it("uses an owner-scoped selection and keeps preferences out of the list", () => {
    expect(page).toContain('current.find(s=>s.id===query.subject)');
    expect(page).toContain('if (!selected) return <article');
    expect(page.indexOf('if (!selected) return <article')).toBeLessThan(page.indexOf('className="subject-saved"'));
    expect(page).toContain('aria-label="Add personal subject"');
    expect(page).toContain('const adding = !readonly');
    expect(page).toContain('const managing = !readonly');
    expect(page).toContain('listView && retired.length>0');
    expect(page).toContain('history="+encodeURIComponent(viewing.id)');
    expect(page).toContain('prefetch={false}');
    expect(page).not.toContain('ACTIVE SUBJECT');
    expect(page).not.toContain('ACADEMIC WORKSPACE');
  });
  it("keeps one semester management entry in Settings and retains the real form", () => {
    const settings = readFileSync(new URL("../settings/page.tsx", import.meta.url), "utf8");
    expect(settings).toContain('href="/app/subjects?manage=semester"');
    expect(page).toContain('query.manage==="semester"');
    expect(page).toContain('action={advanceSemester}');
    expect(page).toContain('action={addSubject}');
    expect(page).toContain('action={savePreferences}');
    expect(page).toContain('action={replaceSubject}');
    expect(css).toContain('.subject-workspace .subject-row-link');
    expect(css).toContain('min-height: 48px');
  });
});
