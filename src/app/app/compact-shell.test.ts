import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./workspace.css", import.meta.url), "utf8");
const accountHeader = readFileSync(new URL("./account-route-header.tsx", import.meta.url), "utf8");
const accountCss = readFileSync(new URL("./account-shell.css", import.meta.url), "utf8");
const loading = readFileSync(new URL("./workspace-loading.tsx", import.meta.url), "utf8");
describe("compact workspace shell", () => {
  it("removes duplicate banner and keeps legal access without the full private footer", () => {
    expect(layout).not.toContain("Academic workspace · CSE · KTU 2024");
    expect(layout).toContain('href="#foundation-main"');
    expect(css).toContain(".foundation-workspace:has(.foundation-navigation) .foundation-entry-links { display: none; }");
    expect(layout).not.toContain("SiteFooter");
    expect(layout).toContain("<AccountRouteHeader>");
    expect(accountHeader).toContain('pathname === "/app/profile" ? <ProfileSettingsShortcut />');
    expect(layout).not.toContain('href="/app/settings"');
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
    expect(layout).not.toContain('aria-label="Settings"');
  });
  it("scopes public chrome refinement away from the protected landing", () => {
    const chrome = publicStyles.split("/* UXV3-02:")[1].split("/* Single-screen landing:")[0];
    expect(chrome).toContain(".shell:not(.landingShell) > .header");
    expect(chrome).toContain(".shell:not(.landingShell) > .footer");
    expect(chrome).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(chrome).not.toMatch(/position:|overflow:|touch-action:|overscroll-behavior:/);
  });
});

describe("profile-only account shortcuts", () => {
  it("keeps Profile accessible from the workspace and Settings exclusive to the active Profile page", () => {
    const shortcut = readFileSync(new URL("./profile-settings-shortcut.tsx", import.meta.url), "utf8");
    const gate = shortcut.indexOf('if (pathname !== "/app/profile") return null;');
    const link = shortcut.indexOf('href="/app/settings"');
    expect(gate).toBeGreaterThanOrEqual(0);
    expect(link).toBeGreaterThan(gate);
    expect(shortcut).toContain("usePathname()");
    expect(shortcut).toContain('aria-label="Settings"');
    expect(shortcut).toContain('prefetch="auto"');
    expect(shortcut).not.toContain("prefetch={true}");
    expect(shortcut).toContain("<WorkspaceLinkStatus />");
    expect(layout).toContain('href="/app/profile"');
    expect(layout).toContain('aria-label="Profile"');
    expect(layout).toContain("<AccountRouteHeader>");
    expect(accountHeader).toContain('pathname === "/app/profile" ? <ProfileSettingsShortcut />');
    expect(layout).not.toContain('href="/app/settings"');
  });
  it("uses borderless icons while preserving touch targets and keyboard focus", () => {
    const chrome = css.split("/* UXV3-02:")[1].split("/* Static, theme-aware")[0];
    expect(chrome).toContain('.foundation-workspace:has(.foundation-navigation) .foundation-profile-link {\n  background: transparent;\n  border: 0;\n  box-shadow: none;');
    expect(css).toContain(".foundation-account-shortcuts .foundation-profile-link { min-width: 44px; min-height: 44px; }");
    expect(chrome).toContain("outline: 2px solid var(--ux-focus)");
    expect(chrome).toContain("outline-color: Highlight");
  });
});

describe("PSE-04B dedicated account chrome", () => {
  it("limits the replacement header to the three account routes", () => {
    expect(accountHeader).toContain('"/app/profile": "Profile"');
    expect(accountHeader).toContain('"/app/settings": "Settings"');
    expect(accountHeader).toContain('"/app/profile/edit": "Edit profile"');
    expect(accountHeader).toContain("if (!title) return children;");
    expect(accountHeader).toContain('aria-label="Back"');
    expect(accountHeader).not.toContain("BrandLogo");
    expect(accountHeader).toContain('useRef("/app")');
    expect(accountHeader).toContain('router.push(pathname === "/app/profile" ? lastWorkspace.current : "/app/profile")');
  });
  it("hides the workspace dock only on mobile account routes and retains safe-area spacing", () => {
    expect(accountCss).toContain("@media (max-width: 1023px)");
    expect(accountCss).toContain(".foundation-workspace:has(> .account-page-header) .foundation-navigation { display: none; }");
    expect(accountCss).toContain("env(safe-area-inset-bottom, 0px)");
    expect(accountCss).toContain("min-height: 44px");
    expect(accountCss).toContain("outline: 2px solid var(--ux-focus)");
  });
});
