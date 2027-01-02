import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8")) as {
  id: string; start_url: string; scope: string; display: string; name: string; short_name: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
};

describe("official digital identity", () => {
  it("launches the authenticated entry without changing installed identity or scope", () => {
    expect(manifest.id).toBe("/");
    expect(manifest.start_url).toBe("/app");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
  });
  it("uses Acadyra as the exact tab and installed-app name without changing icon identity", () => {
    expect(manifest.name).toBe("Acadyra");
    expect(manifest.short_name).toBe("Acadyra");
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toContain('title: "Acadyra"');
    expect(layout).toContain('applicationName: "Acadyra"');
    expect(layout).toContain('appleWebApp: { title: "Acadyra" }');
    expect(layout).not.toContain("CSE Attendance Tracker");
    for (const route of ["contact", "help", "privacy", "terms"]) {
      const source = readFileSync("src/app/" + route + "/page.tsx", "utf8");
      expect(source).not.toMatch(/export const metadata[^\n]*\btitle\s*:/);
    }
  });
  it("declares separate standard and maskable icons with matching PNG dimensions", () => {
    expect(manifest.icons.map(icon => icon.purpose)).toEqual(["any", "any", "maskable"]);
    for (const icon of manifest.icons) {
      expect(icon.src).toMatch(/^\/icons\/[a-z0-9-]+\.png$/);
      const bytes = readFileSync("public" + icon.src);
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(icon.sizes).toBe(bytes.readUInt32BE(16) + "x" + bytes.readUInt32BE(20));
    }
  });
  it("preserves the approved favicon and sharing image sizes", () => {
    expect(existsSync("src/app/favicon.ico")).toBe(false);
    expect(readFileSync("public/icons/favicon.ico").subarray(0, 4).toString("hex")).toBe("00000100");
    expect(readFileSync("public/icons/favicon.svg", "utf8")).toContain("<svg");
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toContain('url: "/icons/favicon.ico"');
    expect(layout).toContain('url: "/icons/favicon.svg"');
    for (const [path, width, height] of [
      ["public/icons/apple-touch-icon.png", 180, 180],
      ["public/brand/social-preview.png", 1200, 630],
    ] as const) {
      const bytes = readFileSync(path);
      expect(bytes.readUInt32BE(16)).toBe(width);
      expect(bytes.readUInt32BE(20)).toBe(height);
    }
  });
});
