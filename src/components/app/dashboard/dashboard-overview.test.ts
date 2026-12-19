import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { summarizeDashboard, type DashboardRow, type DashboardSubject, type DashboardBaseline } from "@/lib/foundation-preview/dashboard";
import type { Entry, ScheduleException } from "@/lib/foundation-preview/timetable";
import { DashboardOverview, DashboardWelcome } from "./dashboard-overview";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { href, ...props }, children),
}));

const date = "2026-12-07";
const subjects: DashboardSubject[] = [
  { id: "math", name: "Mathematics", code: "MATH1", attendance_target: 75, counting_mode: "per_period" },
  { id: "lab", name: "Laboratory", code: "LAB1", attendance_target: 85, counting_mode: "per_session" },
  { id: "new", name: "New subject", code: null, attendance_target: 75, counting_mode: "per_period" },
];
const week: Entry[] = [
  { subject_id: "math", day: 1, start_period: 1, end_period: 1 },
  { subject_id: "lab", day: 1, start_period: 2, end_period: 4 },
];
const present: DashboardRow = {
  student_subject_id: "math", attendance_date: date, start_period: 1, end_period: 1,
  status: "present", units: 1, voided_at: null,
};
function markup(rows: DashboardRow[] = [], planned = week, baselines: DashboardBaseline[] = [], exceptions: ScheduleException[] = [], archives: {id:string;semester:number;created_at:string}[] = []) {
  const view = summarizeDashboard(subjects, rows, baselines, planned, exceptions, date);
  return renderToStaticMarkup(createElement(DashboardOverview, { view, date, archives }));
}

describe("UI-03 dashboard presentation", () => {
  it("renders the existing daily marking count, not an overall attendance percentage", () => {
    const html = markup();
    expect(html).toContain('value="0" max="2"');
    expect(html).toContain("3 without counted attendance");
    expect(html).toContain("Not started — no attendance recorded");
    expect(html).toContain("No counted attendance yet");
    expect(html).not.toContain("Overall attendance");
    expect(html).not.toContain("NaN");
    expect(html).toContain('href="/app/attendance?date=' + date + '"');
  });
  it("uses real subject figures, target and recovery from the existing engine", () => {
    const absent: DashboardRow = { ...present, student_subject_id:"lab", status:"absent", start_period:2, end_period:4 };
    const html = markup([present, absent]);
    expect(html).toContain('value="2" max="2"');
    expect(html).toContain("1 without counted attendance");
    expect(html).toContain("Mathematics");
    expect(html).toContain("100.00%");
    expect(html).toContain("Laboratory");
    expect(html).toContain("0.00%");
    expect(html).toContain("Recovery: 6 attended units");
    expect(html).toContain("Target 85%");
    expect(html).toContain("Present");
    expect(html).toContain("Absent");
    expect(html).not.toContain("Overall attendance");
  });
  it("distinguishes a holiday from missed attendance", () => {
    const holiday: ScheduleException = { id:"holiday", type:"holiday", student_subject_id:null, start_period:null, end_period:null, reason:null };
    const html = markup([present], week, [], [holiday]);
    expect(html).toContain("Timetable holiday");
    expect(html).toContain("No planned classes to mark today");
    expect(html).not.toContain("0 / 0");
  });
  it("uses a no-classes state rather than a fictitious completion percentage", () => {
    const html = markup([], []);
    expect(html).toContain("No classes planned");
    expect(html).toContain("No effective classes planned today");
    expect(html).not.toContain("0 / 0");
    expect(html).toContain('href="/app/attendance?date=' + date + '"');
  });
  it("preserves the baseline overlap warning and read-only archive links", () => {
    const baseline: DashboardBaseline = { student_subject_id:"math", cutoff_date:date, attended_classes:2, total_classes:3 };
    const html = markup([present], week, [baseline], [], [{ id:"archived-semester", semester:1, created_at:"2026-11-01T00:00:00Z" }]);
    expect(html).toContain("Some historical records overlap a baseline");
    expect(html).toContain("Archived semesters are read only.");
    expect(html).toContain('href="/app/attendance?history=archived-semester"');
    expect(html).toContain("View archived S1 attendance");
  });
  it("preserves an accessible personalized heading", () => {
    const html = renderToStaticMarkup(createElement(DashboardWelcome, {fullName:"Synthetic Student",semester:2}));
    expect(html).toContain("Welcome, Synthetic Student");
    expect(html).toContain("Semester 2 is active.");
  });
});
