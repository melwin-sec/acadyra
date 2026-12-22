import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const globals = readFileSync("src/app/globals.css", "utf8");
const styles = readFileSync("src/app/premium.css", "utf8");
const palette = {
  "canvas": ["F7F9FE", "0B1225"],
  "surface": ["FFFFFF", "151F32"],
  "raised": ["EEF2FB", "202D44"],
  "text": ["111B30", "F6F8FF"],
  "muted": ["52617A", "BDC9DB"],
  "rule": ["DCE4F1", "33445F"],
  "control-edge": ["655C80", "958CAE"],
  "accent": ["5832C1", "B6A1FF"],
  "accent-hover": ["4724A5", "C9BAFF"],
  "on-accent": ["FFFFFF", "0B1225"],
  "focus": ["4724A5", "C9BAFF"],
  "success": ["166534", "86EFAC"],
  "warning": ["854D0E", "FCD34D"],
  "danger": ["B91C1C", "FDA4AF"],
  "info": ["1D4ED8", "93C5FD"],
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
  it("exposes both approved themes and Tailwind aliases without reassigning identity", () => {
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
      for (const role of ["text", "muted", "accent", "danger"] as const) {
        expect(contrast(color(role), fill), role).toBeGreaterThanOrEqual(4.5);
      }
      for (const role of ["control-edge", "focus"] as const) {
        expect(contrast(color(role), fill), role).toBeGreaterThanOrEqual(3);
      }
    }
    for (const fill of ["accent", "accent-hover"] as const) {
      expect(contrast(color("on-accent"), color(fill))).toBeGreaterThanOrEqual(4.5);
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
  it("uses compact shared spacing and surfaces without changing the approved palette", () => {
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
