import { formatDisplayDate } from "@/components/app/display-date";
import Link from "next/link";
import { previewPath } from "@/lib/foundation-preview/config";

import type { summarizeDashboard } from "@/lib/foundation-preview/dashboard";

// Pure, server-rendered UI. The canonical attendance engine and all DB reads
// remain in student-dashboard.tsx and src/lib/foundation-preview/**.
type DashboardView = ReturnType<typeof summarizeDashboard>;

type PlannedEntry = DashboardView["planned"][number];
type HistorySemester = { id: string; semester: number; created_at: string };

const outcomeLabels: Record<string, string> = {
  present: "Present",
  absent: "Absent",
  cancelled: "Cancelled outcome",
  late: "Late",
  excused: "Excused",
  baseline: "Included in baseline",
  review: "Review recorded periods",
  unrecorded: "Not recorded",
};

function DirectionIcon() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function SectionHeading({ title, action }: { title: string; action?: { href: string; label: string } }) {
  return (
    <div className="dashboard-section-heading">
      <h2>{title}</h2>
      {action ? <Link className="dashboard-text-link" href={action.href}>{action.label}<DirectionIcon /></Link> : null}
    </div>
  );
}

function StatusPill({ outcome }: { outcome: PlannedEntry["outcome"] }) {
  const variant =
    outcome === "present" || outcome === "late" ? "positive" :
    outcome === "absent" ? "danger" :
    outcome === "review" ? "attention" :
    outcome === "unrecorded" ? "neutral" : "informational";
  return <span className={"dashboard-status dashboard-status-" + variant}>{outcomeLabels[outcome] ?? "Review outcome"}</span>;
}

function MarkingHero({ view, date }: { view: DashboardView; date: string }) {
  const total = view.planned.length;
  // This is only a representation of the *existing* per-day marking counter,
  // never an academic attendance percentage or an overall subject aggregate.
  return (
    <section className="dashboard-hero" aria-label="Today's marking progress">
      <div className="dashboard-hero-content">
        <div className="dashboard-hero-copy">

          {view.holiday ? (
            <>
              <p className="dashboard-hero-number dashboard-hero-empty">Timetable holiday</p>
              <p className="dashboard-hero-description">No planned classes to mark today.</p>
            </>
          ) : total === 0 ? (
            <>
              <p className="dashboard-hero-number dashboard-hero-empty">No classes planned</p>
              <p className="dashboard-hero-description">Manual attendance remains available.</p>
            </>
          ) : (
            <>
              <p className="dashboard-hero-number">{view.markedPlanned}<span> / {total}</span></p>
              <p className="dashboard-hero-description">Scheduled entries marked</p>
            </>
          )}
        </div>
      </div>
      {total > 0 && !view.holiday ? (
        <progress className="dashboard-marking-progress" aria-label="Today's planned entries marked" value={view.markedPlanned} max={total}>
          {view.markedPlanned} of {total} entries marked
        </progress>
      ) : null}
      <p className="dashboard-recorded-count">{view.recordedToday} recorded sessions today, including manual records.</p>
      <Link className="dashboard-primary-action" href={previewPath + "/attendance?date=" + date}>
        <span className="dashboard-primary-action-label">Mark attendance</span>
        <DirectionIcon />
      </Link>
    </section>
  );
}

function TodaySchedule({ view, date, emptyWeek }: { view: DashboardView; date: string; emptyWeek:boolean }) {
  return (
    <section className="dashboard-panel" aria-label="Today's schedule" data-home-overview="timetable">
      <SectionHeading title="Timetable" action={{href: previewPath + "/timetable",label:emptyWeek ? "Set up your timetable" : "Open Timetable"}} />
      <p className="dashboard-panel-caption"><time dateTime={date}>{formatDisplayDate(date)}</time></p>
      {view.holiday ? (
        <div className="dashboard-empty"><p>Timetable holiday.</p><span>Any manually recorded attendance remains available in Attendance.</span></div>
      ) : view.planned.length === 0 ? (
        <div className="dashboard-empty"><p>{emptyWeek ? "No weekly timetable saved. Setup is optional." : "No effective classes planned today."}</p><span>Manual attendance remains available.</span></div>
      ) : (
        <ol className="dashboard-schedule-list">
          {view.planned.map((entry) => (
            <li className="dashboard-schedule-item" key={entry.subject_id + "-" + entry.start_period + "-" + entry.end_period}>
              <span className="dashboard-period">P{entry.start_period}–P{entry.end_period}</span>
              <span className="dashboard-schedule-content">
                <span className="dashboard-schedule-name">{view.summaries.find(s => s.id === entry.subject_id)?.name ?? "Unavailable subject"}</span>
                <StatusPill outcome={entry.outcome} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function SubjectOverview({view,semester,archives}:{view:DashboardView;semester:number;archives:HistorySemester[]}) {
return (
  <section className="dashboard-panel" aria-label="Active academic subjects" data-home-overview="subjects">
    <SectionHeading title="Subjects" action={{href: previewPath + "/subjects", label: "Open Subjects"}} />
    <p className="dashboard-subject-summary">{view.summaries.length} active subjects · Semester {semester}</p>
    {!view.summaries.length ? <p className="dashboard-advisory">No active subjects configured.</p> : view.unmeasured===view.summaries.length && <p className="dashboard-advisory">Not started: no attendance recorded</p>}
    <AcademicHistory semesters={archives}/>
  </section>
);
}

function AcademicHistory({ semesters }: { semesters: HistorySemester[] }) {
  if (semesters.length === 0) return null;
  return (
    <details className="dashboard-history"><summary>Archived semesters</summary>

      <p className="dashboard-panel-caption">Archived semesters are read only.</p>
      <ul>
        {semesters.map(s => (
          <li key={s.id}>
            <Link className="dashboard-history-link" href={previewPath + "/attendance?history=" + s.id}>
              <span>View archived S{s.semester} attendance ({formatDisplayDate(s.created_at.slice(0,10))})</span>
              <DirectionIcon />
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function DashboardOverview({view,date,archives,semester=1,emptyWeek=false}:{view:DashboardView;date:string;archives:HistorySemester[];semester?:number;emptyWeek?:boolean}) {
return <div className="dashboard-overview">
<section className="dashboard-panel" aria-label="Attendance dashboard" data-home-overview="attendance">
<h2>Attendance</h2><MarkingHero view={view} date={date}/>
{view.below>0 && <p className="dashboard-advisory dashboard-advisory-warning">{view.below} subjects below their configured targets. <Link href={previewPath+"/attendance#insights"}>Review attendance insights</Link></p>}
{view.unmeasured>0 && <p className="dashboard-advisory">{view.unmeasured} without counted attendance. No counted attendance yet for these subjects. <Link href={previewPath+"/attendance#mid-semester-entry"}>Join mid-semester</Link> to enter your existing attendance.</p>}
{view.overlap && <p className="dashboard-advisory dashboard-advisory-error" role="alert">Some historical records overlap a baseline. Review attendance before relying on totals.</p>}
</section>
<TodaySchedule view={view} date={date} emptyWeek={emptyWeek}/>
<SubjectOverview view={view} semester={semester} archives={archives}/>
</div>;
}
export function DashboardWelcome({fullName,semester,date}:{fullName:string;semester:number;date?:string}) {
return <header className="dashboard-welcome"><h1>Welcome, <span className="dashboard-welcome-name">{fullName}</span></h1><p>Semester {semester} is active.{date && <> · <time dateTime={date}>{formatDisplayDate(date)}</time> (India)</>}</p></header>;
}
