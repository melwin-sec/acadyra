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
