import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workspace = readFileSync(new URL("./workspace.css", import.meta.url), "utf8");
const publicStyles = readFileSync(new URL("../../components/site/public.module.css", import.meta.url), "utf8");
const nav = readFileSync(new URL("./workspace-nav.tsx", import.meta.url), "utf8");
const globals = readFileSync(new URL("../globals.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");

describe("application-wide accessibility presentation contracts", () => {
  it("retains the five primary destinations and the original navigation semantics", () => {
    for (const label of ["Home", "Attendance", "Timetable", "Subjects", "Insights"]) {
      expect(nav).toContain('label: "' + label + '"');
    }
    expect(nav).toContain('aria-label="Student workspace"');
    expect(nav).toContain('aria-current="page"');
    expect(nav).toContain('aria-label={section.label}');
    expect(nav).toContain('"aria-label": section.label');
    expect(nav).not.toContain('fullLabel: "Dashboard"');
    expect(workspace).toContain(".foundation-current .foundation-nav-label");
    expect(workspace).toContain("text-decoration: underline");
  });
  it("reserves focus clearance without hiding navigation on input focus", () => {
    const refinement = workspace.split("/* UXP-12:")[1].split("/* UXV2-02:")[0];
    expect(refinement).toContain("scroll-margin-block-start");
    expect(refinement).toContain("scroll-margin-block-end");
    expect(refinement).toContain("env(safe-area-inset-bottom, 0px)");
    expect(refinement).toContain("(max-height: 440px)");
    expect(refinement).not.toContain("display: none");
    // Later shell rules may hide the obsolete footer, never the navigation.
    const shell = workspace.split("/* UXV2-02:")[1];
    expect(shell).toBeDefined();
    const hiddenRules = [...shell.matchAll(/([^{}]+)\{[^{}]*display:\s*none\b[^{}]*\}/g)].map(match => match[1].trim());
    expect(hiddenRules).toEqual([
      ".foundation-profile-link",
      ".foundation-workspace:has(.foundation-navigation) .foundation-entry-links",
      ".foundation-account-shortcuts",
    ]);
  });
  it("keeps reload independent of the gated account shortcuts", () => {
    expect(layout).toMatch(/className="foundation-header-actions">\s*<ReloadButton\s*\/>\s*<div className="foundation-account-shortcuts">/);
    expect(workspace).toContain(".foundation-account-shortcuts { display: none; }");
    expect(workspace).toContain(".foundation-workspace:has(.foundation-navigation) .foundation-account-shortcuts { display: flex;");
    expect(workspace).toMatch(/\.foundation-header-actions\s*\{[^}]*flex-wrap:\s*wrap/);
  });
  it("provides focus and wrapping for public surfaces including not-found", () => {
    const refinement = publicStyles.split("/* UXP-12:")[1];
    expect(refinement).toContain("overflow-wrap: anywhere");
    expect(refinement).toContain("minmax(min(100%,8rem),1fr)");
    expect(refinement).toContain(".header a:focus-visible");
    expect(refinement).toContain("outline-color: Highlight");
    expect(globals).toContain("#public-main:focus-visible");
  });
  it("keeps system high-contrast focus and existing reduced-motion rules", () => {
    expect(workspace).toContain("prefers-reduced-motion: reduce");
    expect(workspace).toContain("forced-colors: active");
    expect(workspace).toContain("outline-color: Highlight");
    expect(globals).toContain("scroll-behavior: auto !important");
  });
});
