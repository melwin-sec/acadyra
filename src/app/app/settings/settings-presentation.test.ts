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
