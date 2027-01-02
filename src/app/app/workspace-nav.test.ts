import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { WorkspaceNav } from "./workspace-nav";

function markup(current: "dashboard" | "attendance" | "timetable" | "subjects" | "insights" | "settings" | "profile", history?: string) {
  return renderToStaticMarkup(createElement(WorkspaceNav, { current, history }));
}

describe("protected workspace navigation", () => {
  it("keeps exactly the approved five primary destinations", () => {
    const html = markup("dashboard");
    const labels = [...html.matchAll(/class="foundation-nav-label">([^<]+)<\/span>/g)]
      .map((match) => match[1]);

    expect(labels).toEqual(["Home", "Attendance", "Timetable", "Subjects", "Insights"]);
    expect(html).toContain('<nav aria-label="Student workspace"');
    expect(html).toContain('aria-label="Home"');
    expect(html).not.toContain('href="/app/settings"');
    expect(html).toContain('href="/app/insights"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it.each([
    ["dashboard", "Home"],
    ["attendance", "Attendance"],
    ["timetable", "Timetable"],
    ["subjects", "Subjects"],
    ["insights", "Insights"],
  ] as const)("marks only %s as the current page", (current, label) => {
    const html = markup(current);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    const currentLabel = html.match(
      /<span[^>]*aria-current="page"[^>]*>[\s\S]*?<span class="foundation-nav-label">([^<]+)<\/span>/,
    )?.[1];
    expect(currentLabel).toBe(label);
    expect(html).toContain('aria-label="' + label + '"');
  });

  it("links to dedicated Insights from Attendance", () => {
    const html = markup("attendance");
    expect(html).toContain('href="/app/insights"');
    expect(html).not.toContain('href="#insights"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("encodes validated archive context on the Insights route", () => {
    const html = markup("timetable", "archived semester/one");
    expect(html).toContain('href="/app/insights?history=archived%20semester%2Fone"');
    expect(html).toContain('href="/app/attendance?history=archived%20semester%2Fone"');
    expect(html).toContain('href="/app/subjects?history=archived%20semester%2Fone"');
    expect(html).not.toContain('href="/app?history=');
    expect(html).not.toContain('href="/app/settings?history=');
  });

  it("keeps account controls out of primary navigation, including Settings", () => {
    for (const current of ["attendance", "dashboard", "settings", "profile"] as const) {
      expect(markup(current)).not.toContain("Sign out");
      expect(markup(current)).not.toContain('href="/app/settings"');
    }
    expect(markup("profile")).not.toContain('aria-current="page"');
    expect(markup("profile")).not.toContain('href="/app/profile"');
    expect(markup("settings")).not.toContain('aria-current="page"');
    expect(markup("settings")).toContain('href="/app/insights"');
  });
});

describe("route pending feedback", () => {
  it("prefetches only the normal static shell, never forces full private or archive prefetch", () => {
    const source = readFileSync(new URL("./workspace-nav.tsx", import.meta.url), "utf8");
    expect(source).toContain('<Link key={section.id} {...props} prefetch={history ? false : "auto"}>');
    expect(source).not.toContain("prefetch={true}");
  });
  it("starts idle on each navigable item and does not mark the current route pending", () => {
    const html = markup("attendance");
    expect(html.match(/class="foundation-link-status"/g)).toHaveLength(4);
    expect(html.match(/data-pending="false"/g)).toHaveLength(4);
    expect(html).not.toContain('data-pending="true"');
    expect(html).not.toContain("Opening page");
    expect(html).not.toContain('role="status"');
  });
});

describe("UXV2-18 stable link names", () => {
  it("keeps explicit destination names independent of loading status text", () => {
    const html = markup("profile");
    for (const label of ["Home", "Attendance", "Timetable", "Subjects", "Insights"]) {
      expect(html).toMatch(new RegExp('<a[^>]*aria-label="' + label + '"'));
    }
  });
});
