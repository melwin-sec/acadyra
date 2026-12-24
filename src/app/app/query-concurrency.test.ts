import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("workspace query concurrency", () => {
  it("starts independent profile and semester reads together", () => {
    const source = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    expect(source).toContain("const [profile, active] = await Promise.all([");
    expect(source).toContain('eq("user_id",user.id).eq("status","active")');
  });
  it("starts dashboard attendance pagination alongside independent reads", () => {
    const source = readFileSync(new URL("./student-dashboard.tsx", import.meta.url), "utf8");
    expect(source).toContain("const [subjects,week,exceptions,archives,rows]=await Promise.all([");
    expect(source).toContain("if(rows!==null&&!subjects.error");
    const reads = readFileSync(new URL("./dashboard-reads.ts", import.meta.url), "utf8");
    expect(reads).toContain("count > MAX_ROWS");
    expect(source).toContain("baselines:attendance_baselines!attendance_baselines_student_subject_id_user_id_fkey");
    expect(source).toContain('eq("baselines.user_id",userId)');
    expect(source).not.toContain('from("attendance_baselines")');
  });
  it("streams the verified dashboard shell ahead of its independent overview", () => {
    const source = readFileSync(new URL("./student-dashboard.tsx", import.meta.url), "utf8");
    expect(source.indexOf('<WorkspaceNav current="dashboard"/>')).toBeLessThan(source.indexOf("<Suspense fallback="));
    expect(source).toContain("<StudentDashboardOverview client={client}");
    expect(source).toContain("async function StudentDashboardOverview");
    const entry = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    expect(entry.indexOf("const user = await verifiedPreviewUser(client)")).toBeLessThan(entry.indexOf("content = <StudentDashboard"));
    expect(entry).toContain("else if (active.data)");
  });
  it("starts attendance rows and subjects together and fails closed", () => {
    const source = readFileSync(new URL("../../lib/foundation-preview/attendance-read.ts", import.meta.url), "utf8");
    expect(source).toContain("const [subjects, rows] = await Promise.all([");
    expect(source).toContain("if (rows === null || subjects.error");
    expect(source).toContain("page.count > 20000");
  });
});
