import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8")) as {
  id: string; start_url: string; scope: string; display: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
};

describe("official digital identity", () => {
  it("uses a same-origin public entry and standalone display", () => {
    expect(manifest.id).toBe("/");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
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
    expect(readFileSync("src/app/favicon.ico")).toEqual(readFileSync("public/icons/favicon.ico"));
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
