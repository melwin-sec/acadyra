import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WorkspaceSubmitButton } from "./workspace-submit-button";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("workspace responsiveness", () => {
  it("runs independent schedule and audit reads together after the verified semester", () => {
    const source = read("./attendance/page.tsx");
    const verified = source.indexOf("const { user, viewing, archives, readonly, rows, baselines, baselinesBySubject } = data");
    const parallel = source.indexOf("const [week, exceptions, audit] = await Promise.all([");
    const audit = source.indexOf("readAuditBatches<Audit>(", parallel);
    const end = source.indexOf("]);", audit);
    expect(verified).toBeGreaterThanOrEqual(0);
    expect(parallel).toBeGreaterThan(verified);
    expect(audit).toBeGreaterThan(parallel);
    expect(end).toBeGreaterThan(audit);
    expect(source.slice(parallel, end)).toContain('.eq("user_id", user.id)');
    expect(source).toContain("if (audit === null) return unavailable;");
  });
  it("uses partial prefetch for primary navigation only and leaves archive prefetch disabled", () => {
    expect(read("./workspace-nav.tsx")).toContain('prefetch={history ? false : "auto"}');
    expect(read("./layout.tsx")).toContain('href="/app/profile" prefetch="auto"');
    expect(read("./profile-settings-shortcut.tsx")).toContain('href="/app/settings" prefetch="auto"');
    expect(read("./workspace-nav.tsx")).not.toContain("prefetch={true}");
  });
  it("uses client routing for timetable date selection and retains its native GET fallback", () => {
    const page = read("./timetable/page.tsx");
    expect(page).toContain('import Form from "next/form"');
    expect(page).toContain('<Form action={path} prefetch={false} className="tt-date">');
    expect(page).toContain('name="date"');
    expect(page).toContain('name="history"');
    expect(read("./timetable/timetable-shell.tsx")).toContain('behavior: "instant"');
  });
  it("keeps submit labels truthful and disables a button only while its form is pending", () => {
    const html = renderToStaticMarkup(createElement(WorkspaceSubmitButton, { pendingLabel: "Saving baseline…", className: "attendance-button" }, "Save baseline"));
    expect(html).toContain("Save baseline");
    expect(html).not.toContain("Saving baseline");
    expect(html).not.toContain("disabled");
    expect(html).toContain('type="submit"');
    const source = read("./workspace-submit-button.tsx");
    expect(source).toContain("useFormStatus()");
    expect(source).toContain("disabled={pending}");
    expect(source).toContain("aria-busy={pending || undefined}");
    expect(source).toContain("pending ? pendingLabel : children");
    expect(source).not.toMatch(/setTimeout|setInterval|router\.refresh/);
  });
});
