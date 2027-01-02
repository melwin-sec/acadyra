import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("shared workspace transition boundary", () => {
  it("places the fallback in the persistent layout rather than each page", () => {
    const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
    expect(layout).toContain('<Suspense fallback={<WorkspaceLoading');
    expect(layout).toMatch(/<Suspense[^\n]*>\s*<WorkspaceProfileProvider>\s*<div className="foundation-workspace">[\s\S]*\{children\}[\s\S]*<\/div>\s*<\/WorkspaceProfileProvider>\s*<\/Suspense>/);
    const dashboard = readFileSync(new URL("./student-dashboard.tsx", import.meta.url), "utf8");
    expect(dashboard).not.toMatch(/<Suspense|dashboard-overview-placeholder|workspace-placeholder/);
    for (const page of ["page.tsx","attendance/page.tsx","subjects/page.tsx","timetable/page.tsx","settings/page.tsx","profile/page.tsx","insights/page.tsx"]) {
      const source = readFileSync(new URL("./" + page, import.meta.url), "utf8");
      expect(source).not.toContain("<Suspense fallback={<WorkspaceLoading");
      expect(source).not.toContain("import { WorkspaceLoading }");
    }
  });
});
