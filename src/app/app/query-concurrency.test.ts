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
  it("reveals the verified dashboard and its independent overview together without an intermediate skeleton", () => {
    const source = readFileSync(new URL("./student-dashboard.tsx", import.meta.url), "utf8");
    const navigation = source.indexOf('<WorkspaceNav current="dashboard" profileOwnerId={userId}/>');
    const overview = source.indexOf("<StudentDashboardOverview client={client}");
    expect(navigation).toBeGreaterThanOrEqual(0);
    expect(overview).toBeGreaterThan(navigation);
    expect(source).toContain("async function StudentDashboardOverview");
    expect(source).not.toMatch(/<Suspense|dashboard-overview-placeholder|workspace-placeholder/);

    const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
    expect(layout).toMatch(/<Suspense fallback=\{<WorkspaceLoading[^\n]*\}>\s*<WorkspaceProfileProvider>\s*<div className="foundation-workspace">[\s\S]*\{children\}[\s\S]*<\/div>\s*<\/WorkspaceProfileProvider>\s*<\/Suspense>/);
    const loading = readFileSync(new URL("./workspace-loading.tsx", import.meta.url), "utf8");
    expect(loading).toContain('<p role="status" className="sr-only">{message}</p>');
    expect(loading).not.toMatch(/<main|workspace-placeholder|ux-state-shell|<progress/);

    const entry = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    const verifiedUser = entry.indexOf("const user = await verifiedPreviewUser(client)");
    const activeSemester = entry.indexOf("else if (active.data)");
    const dashboard = entry.indexOf("content = <StudentDashboard");
    expect(verifiedUser).toBeGreaterThanOrEqual(0);
    expect(activeSemester).toBeGreaterThan(verifiedUser);
    expect(dashboard).toBeGreaterThan(activeSemester);
    expect(entry).toContain("userId={user.id} semesterId={active.data.id}");
  });
  it("starts attendance rows and subjects together and fails closed", () => {
    const source = readFileSync(new URL("../../lib/foundation-preview/attendance-read.ts", import.meta.url), "utf8");
    expect(source).toContain("const [subjects, rows] = await Promise.all([");
    expect(source).toContain("if (rows === null || subjects.error");
    expect(source).toContain("page.count > 20000");
    expect(source).toContain("baselines:attendance_baselines!attendance_baselines_student_subject_id_user_id_fkey(id,student_subject_id,cutoff_date,total_classes,attended_classes)");
    expect(source).toContain('.eq("baselines.user_id", user.id)');
    expect(source).toContain("collectAttendanceBaselines(subjects.data)");
    expect(source).toContain('if (baselines === null) return { kind: "unavailable" }');
    expect(source).not.toContain('from("attendance_baselines")');
  });
});
