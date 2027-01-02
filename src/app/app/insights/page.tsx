import { formatDisplayDate } from "@/components/app/display-date";
import { ktuS2Available } from "@/lib/foundation-preview/ktu-s2-calendar";
import Link from "next/link";
import { connection } from "next/server";
import { WorkspaceNav } from "../workspace-nav";
import { previewClient } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import { readAttendanceSemester } from "@/lib/foundation-preview/attendance-read";
import { attendanceLevel, countsFor } from "@/lib/foundation-preview/attendance";
import { attendanceRiskOverview } from "@/lib/foundation-preview/risk-overview";
import "../attendance/attendance.css";
import "./insights.css";
import AttendanceHealth from "./attendance-health";
import { InsightsTarget } from "../attendance/insights-target";
import HistoricalTrends, { type HistoricalSubject } from "./historical-trends";
import { attendanceTrends } from "@/lib/foundation-preview/attendance-trends";
import { rowsBySubject } from "./presentation-data";
import DateLeavePlanner from "./date-leave-planner";
import { todayIndia } from "@/lib/foundation-preview/timetable";
import { addDays, LEAVE_HORIZON } from "@/lib/foundation-preview/timetable-leave";
import SmartPlanner, { type PlannerSubject } from "./smart-planner";

const path = previewPath + "/insights";

async function InsightsContent({ searchParams }: { searchParams: Promise<{ history?: string }> }) {
  await connection();
  const q = await searchParams;
  const client = await previewClient();
  const data = await readAttendanceSemester(client, q.history);
  if (data.kind !== "ready") {
    return (
      <main id="foundation-main" tabIndex={-1} className="attendance-workspace insights-workspace p-6">
        <p role="alert" className="attendance-notice attendance-notice-error">
          Unable to load complete attendance insights.
        </p>
        <Link className="ux-link" href={path}>
          Back to active insights
        </Link>
      </main>
    );
  }
  const { viewing, readonly, archives, subjects, rows, baselinesBySubject } = data;
  const eligible = subjects.filter((s) => s.status === "active");
  const groupedRows = rowsBySubject(rows);

  const riskInputs = eligible.map((s) => ({
    id: s.id,
    name: s.name,
    counts: countsFor(
      groupedRows.get(s.id) ?? [],
      baselinesBySubject.get(s.id) ?? null,
    ),
    target: s.attendance_target,
  }));

  const ordered = attendanceRiskOverview(riskInputs);

  const countByPriority = {
    unreachable: ordered.filter((s) => s.priority === "unreachable").length,
    needs_recovery: ordered.filter((s) => s.priority === "needs_recovery").length,
    on_target: ordered.filter((s) => s.priority === "on_target").length,
    not_started: ordered.filter((s) => s.priority === "not_started").length,
  };

  const plannerSubjects: PlannerSubject[] = ordered.map((item) => {
    const source = eligible.find((s) => s.id === item.id)!;
    return {
      id: item.id,
      name: item.name,
      code: source.code,
      counts: item.counts,
      target: item.target,
      countingMode: source.counting_mode === "per_session" ? "per_session" : "per_period",
      level: attendanceLevel(item.counts),
      priority: item.priority,
      meets: item.meets,
      safe: item.safe,
      recovery: item.recovery,
    };
  });

  const historicalSubjects: HistoricalSubject[] = subjects.map(s => {
    const records = groupedRows.get(s.id) ?? [];
    const baseline = baselinesBySubject.get(s.id) ?? null;
    return {
      id: s.id, name: s.name, code: s.code, status: s.status, target: s.attendance_target,
      baseline: baseline ? { cutoff_date: baseline.cutoff_date, attended_classes: baseline.attended_classes, total_classes: baseline.total_classes } : null,
      trends: {
        daily: attendanceTrends(records, baseline, "daily"),
        weekly: attendanceTrends(records, baseline, "weekly"),
        monthly: attendanceTrends(records, baseline, "monthly"),
      },
    };
  });
  const today = todayIndia();
  const schedule = readonly || !eligible.length ? null : await Promise.all([
    client.from("timetable").select("student_subject_id,day_of_week,start_period,end_period", { count: "exact" })
      .eq("user_id", data.user.id).eq("student_semester_id", viewing.id),
    client.from("timetable_exceptions").select("id,type,student_subject_id,start_period,end_period,reason,exception_date", { count: "exact" })
      .eq("user_id", data.user.id).eq("student_semester_id", viewing.id)
      .gte("exception_date", addDays(today, 1)).lte("exception_date", addDays(today, LEAVE_HORIZON)),
  ]);
  const leaveData = schedule && !schedule[0].error && !schedule[1].error &&
    schedule[0].count === schedule[0].data.length && schedule[1].count === schedule[1].data.length
    ? { entries: schedule[0].data.map(e => ({ subject_id: e.student_subject_id, day: e.day_of_week, start_period: e.start_period, end_period: e.end_period })),
        exceptions: schedule[1].data.map(e => ({ ...e, reason: null })) }
    : null;

  return (
    <main id="foundation-main" tabIndex={-1} className="attendance-workspace insights-workspace mx-auto max-w-6xl space-y-5 px-4 py-6">
      <WorkspaceNav current="insights" history={readonly ? viewing.id : undefined} profileOwnerId={data.user.id} />
      <header className="attendance-page-header">
        <h1 className="attendance-heading" aria-label={`My insights — S${viewing.semester}`}>Insights</h1>
        <p className="attendance-page-description">
          {readonly
            ? "Archived semester — read only."
            : `Semester ${viewing.semester} · Check your attendance and plan ahead.`}
        </p>
      </header>

      {archives.length > 0 && (
        <nav aria-label="Insights history" className="flex flex-wrap gap-2">
          <Link className="attendance-history-link" href={path} aria-current={!readonly ? "page" : undefined}>
            Active insights
          </Link>
          {archives.map((s) => (
            <Link
              key={s.id}
              className="attendance-history-link"
              href={path + "?history=" + s.id}
              aria-current={readonly && s.id === viewing.id ? "page" : undefined}
            >
              Archived S{s.semester} ({formatDisplayDate(s.created_at.slice(0, 10))})
            </Link>
          ))}
        </nav>
      )}

      {eligible.length > 0 && (
        <dl className="insights-stats" aria-label="Subject target status summary">
          <div className="insights-stat-tile" data-tone="danger">
            <dt>Unattainable</dt>
            <dd>{countByPriority.unreachable}</dd>
          </div>
          <div className="insights-stat-tile" data-tone="warning">
            <dt>Below target</dt>
            <dd>{countByPriority.needs_recovery}</dd>
          </div>
          <div className="insights-stat-tile" data-tone="success">
            <dt>On target</dt>
            <dd>{countByPriority.on_target}</dd>
          </div>
          <div className="insights-stat-tile">
            <dt>Not started</dt>
            <dd>{countByPriority.not_started}</dd>
          </div>
        </dl>
      )}

      {!readonly && eligible.length > 0 && <nav className="insights-quick-tools" aria-label="Planning shortcuts">
        <a href="#leave-by-date"><strong>Plan leave by date</strong><span>Check the impact of taking a day off</span></a>
        <a href="#subject-planner"><strong>Plan by subject</strong><span>Missed classes, recovery and goals</span></a>
        <a href="#attendance-trends"><strong>Attendance trends</strong><span>See how your recorded attendance changes</span></a>
      </nav>}

      <InsightsTarget>
        <AttendanceHealth subjects={plannerSubjects} readonly={readonly}
          attendanceHref={previewPath + "/attendance" + (readonly ? "?history=" + viewing.id : "")} />
      </InsightsTarget>

      {readonly ? (
        <p className="insights-archive-note">
          Archived semesters are read only. Interactive future planning tools are available only for your active semester.
        </p>
      ) : (
        <>
          {eligible.length > 0 && <div id="leave-by-date" className="insights-section-anchor">{leaveData ? <DateLeavePlanner key={viewing.id} today={today} semesterStart={viewing.start_date} semesterEnd={viewing.end_date}
            offerKtuCalendar={ktuS2Available(viewing.semester,today,viewing.start_date,viewing.end_date)}
            entries={leaveData.entries} exceptions={leaveData.exceptions} subjects={plannerSubjects} timetableHref={previewPath + "/timetable"} />
            : <p role="alert">Unable to load complete timetable data for date-based leave planning. Manual planners remain available.</p>}</div>}
          {eligible.length > 0 && <div id="subject-planner" className="insights-section-anchor"><SmartPlanner key={viewing.id} subjects={plannerSubjects} /></div>}
        </>
      )}

      <div id="attendance-trends" className="insights-section-anchor"><HistoricalTrends key={viewing.id} subjects={historicalSubjects} /></div>

      <Link className="ux-link" href={previewPath + "/attendance" + (readonly ? "?history=" + viewing.id : "")}>
        Back to attendance records
      </Link>
    </main>
  );
}

export default function InsightsPage({ searchParams }: { searchParams: Promise<{ history?: string }> }) {
  return (
    <InsightsContent searchParams={searchParams} />
  );
}
