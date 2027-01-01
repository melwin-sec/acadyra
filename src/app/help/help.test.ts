import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HelpPage from "./page";

const html = renderToStaticMarkup(createElement(HelpPage));
const source = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");

describe("PUB-05 student help center", () => {
  it("preserves the help layout, original anchors and public navigation", () => {
    expect(html).toContain('data-info-page="help"');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    const ids = [...html.matchAll(/<h2 id="([^"]+)" tabindex="-1">/g)].map(match => match[1]);
    expect(ids).toHaveLength(14);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(html).toContain('href="#' + id + '"');
    for (const id of ["sign-in-and-set-up-your-account", "find-your-way-around", "configure-your-timetable", "record-attendance", "understand-subject-statistics", "plan-ahead-with-insights", "starting-partway-through-a-semester", "move-to-another-semester", "frequently-asked-questions", "need-more-help"]) expect(ids).toContain(id);
    for (const href of ["/privacy", "/terms", "/contact"]) expect(html).toContain('href="' + href + '"');
    expect(source.match(/href="\/app(?:\/[a-z]+)?" prefetch=\{false\}/g)).toHaveLength(7);
    expect(source).not.toContain('"use client"');
  });

  it("explains actual academic workflows and their limits", () => {
    for (const text of ["Confirm subjects and start semester", "Save weekly timetable", "Save period timings", "Save attendance", "Correct or void record", "Enter previous attendance baseline", "Revise existing baseline", "Edit preferences", "Correct subject choice", "Nothing is transferred automatically", "90-day horizon", "Simulating leave never records an absence", "Archived semesters and replacement subjects are read only"]) expect(html).toContain(text);
  });

  it("matches current profile and settings workflows and deletion gate", () => {
    for (const text of ["Open Profile, then Settings, then Manage semester", "Save changes", "Save photo", "Cancel preview", "Confirm removal", "Retry photo", "Photo changes and personal details are saved separately", "It applies to new subjects", "when storage is available", "Self-service deletion is currently unavailable", "The deletion control is not shown"]) expect(html).toContain(text);
    expect(html).not.toContain("Settings shows a disabled account deletion control");
    const gate = readFileSync(new URL("../../lib/foundation-preview/account-deletion-intent.ts", import.meta.url), "utf8");
    expect(gate).toContain("export const DELETION_ENABLED = false;");
  });

  it("avoids unsupported offline, installation or privacy guarantees", () => {
    for (const text of ["Exact labels and availability depend on your device and browser", "Offline saving is not promised", "native refresh action when available", "Removing a shortcut does not delete your account", "Automatic export is also unavailable", "Do not send credentials or unredacted private records"]) expect(html).toContain(text);
    expect(html).not.toContain("<form");
  });
});
