import Link from "next/link";
import { previewPath } from "@/lib/foundation-preview/config";
import { attendanceLevelLabels, formatAttendancePercentage } from "@/lib/foundation-preview/attendance";
import type { summarizeDashboard } from "@/lib/foundation-preview/dashboard";

// Pure, server-rendered UI. The canonical attendance engine and all DB reads
// remain in student-dashboard.tsx and src/lib/foundation-preview/**.
type DashboardView = ReturnType<typeof summarizeDashboard>;
type SubjectSummary = DashboardView["summaries"][number];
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
      <h3>{title}</h3>
      {action ? <Link className="dashboard-text-link" href={action.href}>{action.label}<DirectionIcon /></Link> : null}
    </div>
  );
}

function StatusPill({ outcome }: { outcome: PlannedEntry["outcome"] }) {
  const variant =
    outcome === "present" || outcome === "late" ? "positive" :
    outcome === "absent" || outcome === "review" ? "attention" :
    outcome === "unrecorded" ? "neutral" : "informational";
  return <span className={"dashboard-status dashboard-status-" + variant}>{outcomeLabels[outcome] ?? "Review outcome"}</span>;
}

function MarkingHero({ view, date }: { view: DashboardView; date: string }) {
  const total = view.planned.length;
  // This is only a representation of the *existing* per-day marking counter,
  // never an academic attendance percentage or an overall subject aggregate.
  const progressPercent = total === 0 ? 0 : Math.min(100, Math.round(view.markedPlanned / total * 100));
  return (
    <section className="dashboard-hero" aria-label="Today's marking progress">
      <div className="dashboard-hero-content">
        <div className="dashboard-hero-copy">
          <p className="dashboard-eyebrow">TODAY&apos;S ATTENDANCE</p>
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
              <p className="dashboard-hero-description">Planned entries marked · {view.recordedToday} recorded sessions</p>
            </>
          )}
        </div>
        {total > 0 && !view.holiday ? (
          <div className="dashboard-progress-ring" aria-hidden="true" style={{background: "conic-gradient(var(--ux-accent) " + progressPercent + "%, var(--ux-raised) 0)"}}>
            <div className="dashboard-progress-ring-inner">
              <span>{view.markedPlanned}/{total}</span>
              <small>marked</small>
            </div>
          </div>
        ) : (
          <div className="dashboard-progress-symbol" aria-hidden="true">
            <svg viewBox="0 0 48 48" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <rect x="7" y="10" width="34" height="31" rx="5" />
              <path d="M15 7v7M33 7v7M7 20h34M16 29h16" />
            </svg>
          </div>
        )}
      </div>
      <Link className="dashboard-primary-action" href={previewPath + "/attendance?date=" + date}>
        <span className="dashboard-primary-action-label">Record today’s attendance<small>Open daily attendance marking</small></span>
        <DirectionIcon />
      </Link>
      {total > 0 && !view.holiday ? (
        <progress className="dashboard-native-progress" aria-label="Today's planned entries marked" value={view.markedPlanned} max={total}>
          {view.markedPlanned} of {total} entries marked
        </progress>
      ) : null}
    </section>
  );
}

function SummaryMetrics({ view }: { view: DashboardView }) {
  return (
    <div className="dashboard-metrics" role="group" aria-label="Attendance summary metrics">
      <div className="dashboard-metric-card">
        <span className="dashboard-metric-icon dashboard-metric-attention" aria-hidden="true">!</span>
        <dl><dt>Below target</dt><dd>{view.below}</dd></dl>
        <p>Subjects needing attention</p>
      </div>
      <div className="dashboard-metric-card">
        <span className="dashboard-metric-icon dashboard-metric-info" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6.5c-2-1.5-4.7-1.7-8-1v13c3.3-.7 6-.5 8 1 2-1.5 4.7-1.7 8-1v-13c-3.3-.7-6-.5-8 1Z"/><path d="M12 6.5v13"/></svg>
        </span>
        <dl><dt>Active subjects</dt><dd>{view.summaries.length}</dd></dl>
        <p>{view.summaries.length === 0 ? "Set up subjects to see attendance here." : `${view.unmeasured} without counted attendance`}</p>
      </div>
    </div>
  );
}

function TodaySchedule({ view, date }: { view: DashboardView; date: string }) {
  return (
    <section className="dashboard-panel" aria-label="Today's schedule">
      <SectionHeading title="Today’s schedule" action={{href: previewPath + "/timetable",label:"Timetable"}} />
      <p className="dashboard-panel-caption"><time dateTime={date}>{date}</time></p>
      {view.holiday ? (
        <div className="dashboard-empty"><p>Timetable holiday.</p><span>Any manually recorded attendance remains available in Attendance.</span></div>
      ) : view.planned.length === 0 ? (
        <div className="dashboard-empty"><p>No effective classes planned today.</p><span>Manual attendance remains available.</span></div>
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

function AttendancePriorities({ view }: { view: DashboardView }) {
  // Presentation sorting only. Calculated percentages and recovery values come
  // verbatim from summarizeDashboard(), not from this component.
  const priorities = view.summaries.filter(s => s.meets === false).sort((a,b) => (a.percentage ?? 0) - (b.percentage ?? 0));
  return (
    <section className="dashboard-panel" aria-label="Attendance priorities">
      <SectionHeading title="Attendance priorities" action={{href:previewPath + "/attendance",label:"View details"}} />
      {priorities.length === 0 ? (
        <div className="dashboard-empty">
          <p>
            {view.summaries.length === 0
              ? "No active subjects to assess yet."
              : view.unmeasured === view.summaries.length
                ? "No counted attendance yet. Enter a baseline or record classes to assess targets."
                : "No measured subject is below its target."}
          </p>
        </div>
      ) : (
        <ul className="dashboard-priority-list">
          {priorities.map(s => (
            <li className="dashboard-priority-item" key={s.id}>
              <div className="dashboard-item-top">
                <span className="dashboard-item-name">{s.name}</span>
                <span className="dashboard-priority-percent">{formatAttendancePercentage(s)}</span>
              </div>
              <div className="dashboard-priority-meta">
                <span className="dashboard-priority-status">Below target</span>
                <span className="dashboard-item-meta">Target {s.attendance_target}%</span>
              </div>
              <p className="dashboard-recovery">Recovery: {s.recovery === null ? "Unattainable" : s.recovery + " attended units"}</p>
            </li>
          ))}
        </ul>
      )}
      <Link className="dashboard-secondary-action" href={previewPath + "/attendance"}>Review subject intelligence <DirectionIcon /></Link>
    </section>
  );
}

function SubjectCard({ subject }: { subject: SubjectSummary }) {
  const hasAttendance = subject.percentage !== null;
  return (
    <li className="dashboard-subject-card">
      <div className="dashboard-item-top">
        <span className="dashboard-item-name">{subject.name}</span>
        <span className={"dashboard-subject-value " + (subject.meets === false ? "dashboard-subject-low" : "")}>
          {hasAttendance ? formatAttendancePercentage(subject) : "Not started"}
        </span>
      </div>
      {subject.code ? <p className="dashboard-item-code">{subject.code}</p> : null}
      {hasAttendance ? (
        <progress className={"dashboard-subject-progress " + (subject.meets === false ? "dashboard-progress-low" : "")} value={subject.percentage ?? 0} max={100} aria-label={subject.name + " attendance percentage"}>
          {formatAttendancePercentage(subject)}
        </progress>
      ) : (
        <div className="dashboard-placeholder-track" aria-hidden="true" />
      )}
      <div className="dashboard-subject-footer">
        <span>
          {hasAttendance ? (
            <>
              {subject.meets === false ? <span className="dashboard-subject-status">Below target · </span> : null}
              {formatAttendancePercentage(subject)} · {attendanceLevelLabels[subject.level]}
            </>
          ) : "Not started — no attendance recorded"}
        </span>
        <span>Target {subject.attendance_target}%</span>
      </div>
    </li>
  );
}

function SubjectOverview({ view }: { view: DashboardView }) {
  return (
    <section className="dashboard-panel dashboard-subjects-panel" aria-label="Active academic subjects">
      <SectionHeading title="Your subjects" action={{href:previewPath + "/subjects",label:"Manage subjects"}} />
      {view.summaries.length === 0 ? (
        <div className="dashboard-empty"><p>No active subjects configured.</p><span>Open Subjects to review your semester.</span></div>
      ) : (
        <ul className="dashboard-subject-list">{view.summaries.map(s => <SubjectCard key={s.id} subject={s} />)}</ul>
      )}
    </section>
  );
}

function AcademicHistory({ semesters }: { semesters: HistorySemester[] }) {
  if (semesters.length === 0) return null;
  return (
    <section className="dashboard-panel dashboard-history" aria-label="Academic history">
      <SectionHeading title="Academic history" />
      <p className="dashboard-panel-caption">Archived semesters are read only.</p>
      <ul>
        {semesters.map(s => (
          <li key={s.id}>
            <Link className="dashboard-history-link" href={previewPath + "/attendance?history=" + s.id}>
              <span>View archived S{s.semester} attendance ({s.created_at.slice(0,10)})</span>
              <DirectionIcon />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DashboardOverview({view, date, archives}: {view:DashboardView;date:string;archives:HistorySemester[]}) {
  return (
    <div className="dashboard-overview">
      <section className="dashboard-overview-top" aria-label="Attendance dashboard">
        <h3 className="dashboard-overview-title">Attendance today</h3>
        <MarkingHero view={view} date={date}/>
        <SummaryMetrics view={view}/>
        {view.overlap && <p role="alert" className="dashboard-data-warning">Some historical records overlap a baseline. Review attendance before relying on totals.</p>}
      </section>
      <div className="dashboard-content-grid">
        <TodaySchedule view={view} date={date}/>
        <AttendancePriorities view={view}/>
      </div>
      <SubjectOverview view={view}/>
      <AcademicHistory semesters={archives}/>
    </div>
  );
}

export function DashboardWelcome({fullName,semester}:{fullName:string;semester:number}) {
  return (
    <header className="dashboard-welcome">
      <p className="dashboard-eyebrow">YOUR ACADEMIC WORKSPACE</p>
      <h2>Welcome, <span className="dashboard-welcome-name">{fullName}</span></h2>
      <p>Semester {semester} is active. Your profile and subject list are saved.</p>
    </header>
  );
}
