import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./workspace.css", import.meta.url), "utf8");
const loading = readFileSync(new URL("./workspace-loading.tsx", import.meta.url), "utf8");
describe("compact workspace shell", () => {
  it("removes duplicate banner and keeps legal access without the full private footer", () => {
    expect(layout).not.toContain("Academic workspace · CSE · KTU 2024");
    expect(layout).toContain('href="#foundation-main"');
    expect(css).toContain(".foundation-workspace:has(.foundation-navigation) .foundation-entry-links { display: none; }");
    expect(layout).not.toContain("SiteFooter");
    expect(layout).toContain('href="/app/settings"');
    expect(layout).toContain("<ThemeSync />");
    expect(layout).toContain('href="/privacy"');
    expect(layout).toContain('href="/terms"');
  });
  it("keeps a truthful status without a branded loading panel", () => {
    expect(loading).toContain('role="status"');
    expect(loading).not.toContain("BrandSymbol");
    expect(loading).not.toContain("ux-state-placeholder");
  });
});

const publicStyles = readFileSync(new URL("../../components/site/public.module.css", import.meta.url), "utf8");

describe("UXV3-02 shared chrome", () => {
  it("uses the canonical palette and retains named account access", () => {
    const chrome = css.split("/* UXV3-02:")[1].split("/* Static, theme-aware")[0];
    expect(chrome).toContain("--shell-chrome: var(--ux-canvas)");
    expect(chrome).toContain("var(--ux-selected)");
    expect(chrome).toContain("border-color: var(--ux-control-edge)");
    expect(chrome).toContain("outline-color: Highlight");
    expect(chrome).toContain("env(safe-area-inset-left, 0px)");
    expect(chrome).toContain("env(safe-area-inset-right, 0px)");
    expect(chrome).not.toMatch(/position:|overflow:|touch-action:|overscroll-behavior:/);
    expect(layout).toContain('className="foundation-header-context">Student workspace');
    expect(layout).toContain('aria-label="Profile"');
    expect(layout).toContain('aria-label="Settings"');
  });
  it("scopes public chrome refinement away from the protected landing", () => {
    const chrome = publicStyles.split("/* UXV3-02:")[1].split("/* Single-screen landing:")[0];
    expect(chrome).toContain(".shell:not(.landingShell) > .header");
    expect(chrome).toContain(".shell:not(.landingShell) > .footer");
    expect(chrome).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(chrome).not.toMatch(/position:|overflow:|touch-action:|overscroll-behavior:/);
  });
});
