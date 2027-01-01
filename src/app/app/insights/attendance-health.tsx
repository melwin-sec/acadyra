import Link from "next/link";
import { attendanceInsights, type InsightKind, type InsightInput } from "@/lib/foundation-preview/attendance-insights";
import { formatAttendancePercentage } from "@/lib/foundation-preview/attendance";

const labels: Record<InsightKind, string> = {
  unreachable: "Cannot reach target",
  recover: "Below target",
  caution: "No absence buffer",
  stable: "On target",
  unassessed: "Not started",
};

export default function AttendanceHealth({ subjects, readonly, attendanceHref }: {
  subjects: InsightInput[];
  readonly: boolean;
  attendanceHref: string;
}) {
  const insights = attendanceInsights(subjects);
  const assessed = insights.filter(s => s.kind !== "unassessed");
  const unassessed = insights.filter(s => s.kind === "unassessed");

  if (!insights.length) return <p className="ux-message ux-message-empty">No active subjects are available for attendance insights.</p>;

  return <section className="attendance-panel insights-health" aria-label="Attendance health and recommendations">
    {assessed.length === 0 ? <div className="insights-health-empty">
      <h3>No recorded attendance yet</h3>
      <p>{unassessed.length} {unassessed.length === 1 ? "subject has" : "subjects have"} no counted attendance. {readonly ? "There is no recorded attendance to assess in this semester." : "Record attendance to see which subjects need attention and calculate your absence buffer."}</p>
      <Link href={attendanceHref} className="insights-health-link">{readonly ? "View attendance records" : "Go to Attendance"}</Link>
    </div> : <>
      <h3 className="attendance-section-title">Subject priorities</h3>
      <p className="attendance-compact-note">Based on recorded attendance and each saved subject target. Highest-priority subjects first.</p>
      <ul className="insights-health-list">
        {assessed.map(s => <li key={s.id} className="insights-health-row" data-kind={s.kind}>
          <div className="insights-health-row-head">
            <strong className="insights-health-name">{s.name}</strong>
            <span className="advisory-risk-pill" data-kind={s.kind}>{labels[s.kind]}</span>
          </div>
          <p className="insights-health-evidence"><strong>{formatAttendancePercentage(s.counts)}</strong> · Target {s.target}% · {s.counts.attended}/{s.counts.total} counted {s.countingMode === "per_session" ? "sessions" : "periods"}</p>
          <p className="insights-health-action">{s.message}</p>
        </li>)}
      </ul>
      {unassessed.length > 0 && <details className="insights-unassessed">
        <summary>{unassessed.length} {unassessed.length === 1 ? "subject" : "subjects"} not started</summary>
        <p className="attendance-compact-note">No counted attendance is available for these subjects.</p>
        <ul>{unassessed.map(s => <li key={s.id}>{s.name} · Target {s.target}%</li>)}</ul>
      </details>}
    </>}
    <p className="attendance-compact-note">Advisory only. Estimates do not determine official examination eligibility or account for future timetable changes or exemptions.</p>
  </section>;
}
