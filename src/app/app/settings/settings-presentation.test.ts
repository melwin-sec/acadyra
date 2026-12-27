import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SettingsSubmitButton } from "./settings-submit-button";
import ThemeControl from "../theme-control";

const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./settings.css", import.meta.url), "utf8");

describe("settings presentation", () => {
  it("keeps a named native submit control and announces submission state", () => {
    const html = renderToStaticMarkup(createElement(SettingsSubmitButton));
    expect(html).toContain('type="submit"');
    expect(html).toContain("Save profile settings");
    expect(html).toContain('aria-live="polite"');
    expect(html).not.toContain('disabled=""');
  });
  it("preserves profile fields, target precision and the single save action", () => {
    expect(page).toContain('action={saveSettings}');
    expect(page).toContain('name="name" defaultValue={p.full_name} required minLength={2} maxLength={100}');
    expect(page).toContain('name="college" defaultValue={p.college_name??""} maxLength={150}');
    expect(page).toContain('name="admission_year" type="number" min={2000}');
    expect(page).toContain('name="target" type="number" min={75} max={100} step="0.01"');
    expect(page).toContain("Existing subject targets and recorded attendance remain unchanged.");
    expect(page).toContain("Profile settings saved.");
  });
  it("uses the existing email-auth gate and mounts the single appearance control", () => {
    expect(page).toContain("emailAuthEnabled(previewConfig(process.env))");
    expect(page).toContain('passwordAvailable ? <Link href="/app?mode=password"');
    expect(page).toContain("<ThemeControl/>");
    expect(page).toContain("action={previewSignOut}");
    expect(page).toContain('href="/privacy"');
    expect(page).toContain('href="/terms"');
    const html = renderToStaticMarkup(createElement(ThemeControl));
    expect(html).toContain('id="workspace-appearance"');
    expect(html).toContain('aria-label="Appearance"');
    for (const option of ["system", "light", "dark"]) expect(html).toContain('value="' + option + '"');
  });
  it("keeps focus, touch sizing and forced-colors support", () => {
    expect(css).toContain("min-height: 48px");
    expect(css).toContain("overflow-wrap: anywhere");
    expect(css).toContain("outline: 2px solid var(--ux-focus)");
    expect(css).toContain("@media (forced-colors: active)");
  });
});

describe("UXV3-10 account and profile refinement", () => {
  it("preserves the single settings save and the separate sign-out action", () => {
    expect(page.match(/action=\{saveSettings\}/g)).toHaveLength(1);
    expect(page.match(/<ThemeControl\/>/g)).toHaveLength(1);
    expect(page).toContain('action={previewSignOut} className="settings-signout"');
    expect(page).toContain('className="settings-muted settings-default-note"');
    expect(page).toContain("Existing subject targets and recorded attendance remain unchanged.");
  });

  it("retains the disabled deletion control and separates it visually from normal settings", () => {
    expect(page).toContain('type="button" disabled aria-describedby="deletion-unavailable"');
    expect(page).toContain("No deletion request can be submitted here.");
    const refinement = css.split("/* UXV3-10:")[1];
    expect(refinement).toContain(".settings-danger button:disabled");
    expect(refinement).toContain("var(--ux-disabled)");
    expect(refinement).toContain("var(--ux-danger)");
    expect(refinement).toContain("var(--ux-pending)");
    expect(refinement).toContain("var(--ux-success)");
  });

  it("retains profile facts, missing-data distinctions and native theme focus", () => {
    const profile = readFileSync(new URL("../profile/page.tsx", import.meta.url), "utf8");
    expect(profile).toContain('p.college_name || "Not provided"');
    expect(profile).toContain('p.admission_year ?? "Not provided"');
    expect(profile).toContain('"Unavailable" : "Not configured"');
    expect(profile).toContain('className="settings-numeric">{p.default_attendance_target}%');
    expect(profile).toContain('href="/app/subjects"');
    expect(profile).toContain('href="/app/settings"');
    const refinement = css.split("/* UXV3-10:")[1];
    expect(refinement).toContain("#workspace-appearance");
    expect(refinement).toContain("min-height: 48px");
    expect(refinement).toContain("env(safe-area-inset-left, 0px)");
    expect(refinement).toContain("env(safe-area-inset-right, 0px)");
    expect(refinement).toContain("outline-color: Highlight");
    expect(refinement).not.toMatch(/position\s*:\s*(fixed|sticky)|overflow\s*:\s*(hidden|clip)|touch-action|overscroll-behavior/);
  });
});
