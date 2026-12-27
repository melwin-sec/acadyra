import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const globals = readFileSync("src/app/globals.css", "utf8");
const styles = readFileSync("src/app/premium.css", "utf8");
const palette = {
  "canvas": ["FFFFFF", "000000"],
  "surface": ["FAFAFA", "111111"],
  "raised": ["F5F5F5", "191919"],
  "text": ["000000", "FFFFFF"],
  "muted": ["525252", "A3A3A3"],
  "rule": ["E5E5E5", "292929"],
  "control-edge": ["696969", "929292"],
  "accent": ["6D28D9", "A78BFA"],
  "accent-hover": ["5B21B6", "C4B5FD"],
  "on-accent": ["FFFFFF", "000000"],
  "action": ["7C3AED", "7C3AED"],
  "action-hover": ["6D28D9", "8145E9"],
  "on-action": ["FFFFFF", "FFFFFF"],
  "focus": ["6D28D9", "C4B5FD"],
  "success": ["166534", "86EFAC"],
  "warning": ["92400E", "FCD34D"],
  "danger": ["B91C1C", "FCA5A5"],
  "info": ["1D4ED8", "93C5FD"],
  "neutral": ["525252", "A3A3A3"],
  "disabled": ["525252", "A3A3A3"],
  "pending": ["1D4ED8", "93C5FD"],
  "selected": ["6D28D9", "A78BFA"]
};

function rgb(hex: string) {
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}

function mix(ink: number[], paper: number[], fraction: number) {
  return ink.map((c, i) => c * fraction + paper[i] * (1 - fraction));
}

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((n) => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
}

function contrast(a: number[], b: number[]) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}

describe("premium colour contract", () => {
  it("exposes the monochrome/violet themes and Tailwind aliases without modifying artwork", () => {
    const light = globals.split("/* UXP-01:")[1];
    const [root, dark] = light.split(':root[data-theme="dark"]');
    for (const [key, [day, night]] of Object.entries(palette)) {
      expect(root).toContain(`--ux-${key}: #${day};`);
      expect(dark).toContain(`--ux-${key}: #${night};`);
      expect(dark).toContain(`--color-ux-${key}: var(--ux-${key});`);
    }
    expect(light).not.toMatch(/--(?:identity|brand)-|--on-brand:|--background:/);
    expect(styles).toContain(":focus-visible");
    expect(styles).toContain("prefers-reduced-motion: reduce");
    expect(styles).toContain("forced-colors: active");
    for (const state of ["loading", "empty", "error", "success"]) {
      expect(styles).toContain(`.ux-message-${state}`);
    }
  });

  it.each([0, 1])("checks actual text, control, track and mixed fills for theme %i", (mode) => {
    const color = (role: keyof typeof palette) => rgb(palette[role][mode]);
    const surface = color("surface");
    for (const fill of [surface, color("raised"), color("canvas"),
      mix(color("accent"), surface, .12), mix(color("info"), surface, .05)]) {
      for (const role of ["text", "muted", "accent", "danger", "success", "warning", "info", "neutral", "disabled", "pending", "selected"] as const) {
        expect(contrast(color(role), fill), role).toBeGreaterThanOrEqual(4.5);
      }
      for (const role of ["control-edge", "focus"] as const) {
        expect(contrast(color(role), fill), role).toBeGreaterThanOrEqual(3);
      }
    }
    for (const fill of ["accent", "accent-hover"] as const) {
      expect(contrast(color("on-accent"), color(fill))).toBeGreaterThanOrEqual(4.5);
    }
    for (const fill of ["action", "action-hover"] as const) {
      expect(contrast(color("on-action"), color(fill))).toBeGreaterThanOrEqual(4.5);
    }
    for (const fill of ["canvas", "surface", "raised"] as const) {
      expect(contrast(color("action"), color(fill))).toBeGreaterThanOrEqual(3);
    }
    expect(contrast(color("accent"), color("rule"))).toBeGreaterThanOrEqual(3);
    expect(styles).toContain("var(--badge-ink) 7%, var(--ux-surface)");
    for (const role of ["muted", "success", "warning", "danger", "info"] as const) {
      const ink = color(role);
      expect(contrast(ink, mix(ink, surface, .07)), role).toBeGreaterThanOrEqual(4.5);
    }
    for (const role of ["danger", "accent"] as const) {
      const ink = color(role);
      expect(contrast(ink, mix(ink, surface, .1))).toBeGreaterThanOrEqual(4.5);
    }
    for (const role of ["info", "danger", "success"] as const) {
      const ink = color(role);
      expect(contrast(color("text"), mix(ink, surface, .05))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("UXV2 minimal composition", () => {
  it("uses compact shared spacing and surfaces", () => {
    expect(globals).toContain("--ux-section-gap: clamp(1rem, 2.5vw, 1.5rem);");
    expect(globals).toContain("--ux-padding: clamp(.875rem, 2vw, 1.25rem);");
    expect(globals).toContain("--ux-radius-card: .875rem;");
    expect(styles).toContain("font-size: clamp(1.5rem, 1.25rem + 1.5vw, 2rem);");
    expect(styles).toContain("background-image: none;");
  });
  it("keeps controls at least 44px and supports wrapping and system focus", () => {
    expect(globals).toContain("--tap-min: 44px;");
    expect(styles).toContain(".ux-icon-button { padding: .5rem; min-width: max(2.75rem, var(--tap-min)); min-height: max(2.75rem, var(--tap-min)); }");
    expect(styles).toContain(".ux-row-content { flex: 1 1 0%; min-width: 0; overflow-wrap: anywhere; }");
    expect(styles).toContain("outline-color: Highlight");
    expect(styles).toContain("prefers-reduced-motion: reduce");
  });
});

describe("black-first appearance", () => {
  it("defaults new visits to dark while preserving explicit system and light choices", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    const theme = readFileSync("src/app/app/theme-control.tsx", "utf8");
    const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
    expect(layout).toContain('localStorage.getItem("acadyra-theme")||"dark"');
    expect(theme).toContain('value==="system"?value:"dark"');
    expect(globals).toContain(':root[data-theme="dark"], :root:not([data-theme])');
    expect(manifest.background_color).toBe("#000000");
    expect(manifest.theme_color).toBe("#000000");
  });
  it("keeps brand roles neutral/violet, distinguishes semantic status hues and aliases legacy tokens", () => {
    for (const [role, colors] of Object.entries(palette)) {
      if (["success", "warning", "danger", "info", "pending"].includes(role)) continue;
      for (const hex of colors) {
        const [r,g,b] = rgb(hex);
        expect((r===g && g===b) || (b>r && r>g), hex).toBe(true);
      }
    }
    for (const mode of [0, 1]) {
      const [sr, sg, sb] = rgb(palette.success[mode]);
      const [wr, wg, wb] = rgb(palette.warning[mode]);
      const [dr, dg, db] = rgb(palette.danger[mode]);
      expect(sg > sr && sg > sb).toBe(true);
      expect(wr > wg && wg > wb).toBe(true);
      expect(dr > dg && dr > db).toBe(true);
      expect(new Set([palette.success[mode], palette.warning[mode], palette.danger[mode], palette.info[mode]]).size).toBe(4);
    }
    expect(globals).toContain("--font-sans: var(--ux-font-sans);");
    expect(styles).toContain("--action-fill: var(--ux-action);");
    expect(styles).toContain("--action-ink: var(--ux-on-action);");
    const workspace = readFileSync("src/app/app/workspace.css", "utf8");
    expect(workspace).toMatch(/\.foundation-workspace button\{[^}]*border-color:var\(--ux-control-edge\)/);
    expect(workspace).toContain("border:1px solid var(--ux-control-edge);border-radius:8px");
    expect(workspace).toContain("color: var(--ux-selected);");
    expect(globals).toContain("--background: var(--ux-canvas);");
    expect(globals).toContain("--foreground: var(--ux-text);");
    expect(globals).toContain("--brand-blue: var(--ux-accent);");
    expect(globals).toContain("--success: var(--ux-success);");
  });
});

describe("UXV3-11 shared workspace feedback", () => {
  it("keeps loading, empty, error and success treatments explicit and workspace scoped", () => {
    const refinement = styles.split("/* UXV3-11:")[1];
    expect(refinement).toContain(".foundation-workspace .ux-message-loading { border-inline-start-color: var(--ux-pending); }");
    expect(refinement).toContain(".foundation-workspace .ux-message-empty");
    expect(refinement).toContain("border-inline-start-color: var(--ux-neutral)");
    expect(refinement).toContain("border-inline-start-color: var(--ux-danger)");
    expect(refinement).toContain("border-inline-start-color: var(--ux-success)");
    expect(refinement).toContain('button.ux-button[aria-busy="true"]:disabled');
    expect(refinement).toContain("outline-color: Highlight");
    expect(refinement).not.toMatch(/animation:|@keyframes|touch-action|overscroll-behavior/);
  });
});
