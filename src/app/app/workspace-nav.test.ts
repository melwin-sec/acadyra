import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { WorkspaceNav } from "./workspace-nav";

function markup(current: "dashboard" | "attendance" | "timetable" | "subjects" | "settings", history?: string) {
  return renderToStaticMarkup(createElement(WorkspaceNav, { current, history }));
}

describe("protected workspace navigation", () => {
  it("keeps exactly the approved five primary destinations", () => {
    const html = markup("dashboard");
    const labels = [...html.matchAll(/class="foundation-nav-label">([^<]+)<\/span>/g)]
      .map((match) => match[1]);

    expect(labels).toEqual(["Home", "Attendance", "Timetable", "Subjects", "Insights"]);
    expect(html).toContain('<nav aria-label="Student workspace"');
    expect(html).toContain('aria-label="Dashboard"');
    expect(html).not.toContain('href="/app/settings"');
    expect(html).toContain('href="/app/attendance#insights"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it.each([
    ["dashboard", "Home"],
    ["attendance", "Attendance"],
    ["timetable", "Timetable"],
    ["subjects", "Subjects"],
  ] as const)("marks only %s as the current page", (current, label) => {
    const html = markup(current);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    const currentLabel = html.match(
      /<span[^>]*aria-current="page"[^>]*>[\s\S]*?<span class="foundation-nav-label">([^<]+)<\/span>/,
    )?.[1];
    expect(currentLabel).toBe(label);
    if (current === "dashboard") expect(html).toContain('aria-label="Dashboard"');
  });

  it("uses a same-document Insights fragment from Attendance", () => {
    const html = markup("attendance");
    expect(html).toContain('href="#insights"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("encodes validated archive context before the Insights fragment", () => {
    const html = markup("timetable", "archived semester/one");
    expect(html).toContain('href="/app/attendance?history=archived%20semester%2Fone#insights"');
    expect(html).toContain('href="/app/subjects?history=archived%20semester%2Fone"');
    expect(html).not.toContain('href="/app?history=');
    expect(html).not.toContain('href="/app/settings?history=');
  });

  it("keeps account controls out of primary navigation, including Settings", () => {
    for (const current of ["attendance", "dashboard", "settings"] as const) {
      expect(markup(current)).not.toContain("Sign out");
      expect(markup(current)).not.toContain('href="/app/settings"');
    }
    expect(markup("settings")).not.toContain('aria-current="page"');
    expect(markup("settings")).toContain('href="/app/attendance#insights"');
  });
});
