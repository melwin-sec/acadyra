import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import type {
  DashboardAttendanceSummary,
  DemoSubject,
  DemoTimetableEntry,
} from "@/lib/demo/dashboard-data";
import type { AcademicContext } from "@/lib/academic/model";

export function DashboardHeader() {
  return (
    <PageHeader
      title="Academic overview"
      description="A quick look at attendance information, upcoming classes, and academic context."
    />
  );
}

export function DemoDataNotice() {
  return (
    <aside
      aria-label="Demonstration data notice"
      className="rounded-[var(--radius-card)] border border-brand-indigo/20 bg-brand-indigo/5 p-4 sm:p-5"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
        <Badge variant="info">Demonstration data</Badge>
        <p className="max-w-3xl text-sm leading-6 text-muted">
          All attendance, subject, timetable, and academic details on this
          dashboard are illustrative examples. They do not represent a real
          student record and are not provided or verified by KTU.
        </p>
      </div>
    </aside>
  );
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="min-w-0 rounded-[var(--radius-button)] bg-surface-muted p-3">
      <p className="text-xl font-semibold tabular-nums text-brand-navy">
        {value}
      </p>
      <p className="mt-1 break-words text-xs leading-5 text-muted">{label}</p>
    </div>
  );
}

export function AttendanceOverview({
  summary,
}: {
  summary: DashboardAttendanceSummary;
}) {
  const percentage = summary.attendancePercentage;

  return (
    <section aria-labelledby="attendance-overview-title">
      <div className="mb-4">
        <h2
          id="attendance-overview-title"
          className="text-xl font-semibold text-brand-navy sm:text-2xl"
        >
          Attendance overview
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          A summary of the illustrative sessions recorded in this preview.
        </p>
      </div>
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="grid gap-6 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:items-center">
            <div>
              <p className="text-sm font-medium text-muted">
                Overall attendance
              </p>
              <p className="mt-2 text-4xl font-semibold tracking-tight text-brand-navy sm:text-5xl">
                {percentage === null ? "—" : `${percentage}%`}
              </p>
              <p className="mt-1 text-sm text-muted">of recorded sessions</p>
            </div>
            <div>
              <progress
                aria-label="Overall demonstration attendance percentage"
                className="h-3 w-full accent-brand-indigo"
                value={percentage ?? 0}
                max={100}
              >
                {percentage ?? 0}%
              </progress>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Metric
                  label="Recorded sessions"
                  value={summary.recordedSessions}
                />
                <Metric label="Present" value={summary.presentSessions} />
                <Metric label="Absent" value={summary.absentSessions} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

export function AttendanceAttention() {
  return (
    <section aria-labelledby="attendance-attention-title">
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="attendance-attention-title"
                className="text-lg font-semibold text-brand-navy"
              >
                Attendance attention
              </h2>
              <Badge variant="neutral">Rule configuration pending</Badge>
            </div>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
              No verified attendance target is configured. Review the session
              counts below; this preview does not classify subjects or assess
              eligibility.
            </p>
          </div>
          <Link
            href="/app/attendance"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-[var(--radius-button)] border border-border bg-surface px-4 py-2 text-sm font-medium text-brand-navy transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
          >
            Review records
          </Link>
        </CardContent>
      </Card>
    </section>
  );
}

export function SubjectAttendanceList({
  subjects,
}: {
  subjects: DashboardAttendanceSummary["subjects"];
}) {
  return (
    <section aria-labelledby="subject-attendance-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="subject-attendance-title"
            className="text-xl font-semibold text-brand-navy sm:text-2xl"
          >
            Subject-wise attendance
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Session counts and percentages derived from the demonstration
            records.
          </p>
        </div>
        <Link
          href="/app/subjects"
          className="inline-flex min-h-11 items-center rounded-[var(--radius-button)] px-3 text-sm font-medium text-brand-indigo hover:bg-brand-indigo/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
        >
          View subjects
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        {subjects.map((subject) => (
          <li key={subject.id}>
            <Card className="h-full">
              <CardContent className="p-4 sm:p-5">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold text-brand-navy">
                      {subject.name}
                    </h3>
                    <p className="mt-1 break-all font-mono text-xs text-muted">
                      {subject.identifier}
                    </p>
                  </div>
                  <p className="shrink-0 text-2xl font-semibold tabular-nums text-brand-navy">
                    {subject.attendancePercentage === null
                      ? "—"
                      : `${subject.attendancePercentage}%`}
                  </p>
                </div>
                <progress
                  aria-label={`${subject.name} demonstration attendance percentage`}
                  className="mt-4 h-2 w-full accent-brand-indigo"
                  value={subject.attendancePercentage ?? 0}
                  max={100}
                >
                  {subject.attendancePercentage ?? 0}%
                </progress>
                <p className="mt-2 text-sm leading-6 text-muted">
                  {subject.presentSessions} present · {subject.absentSessions}{" "}
                  absent · {subject.recordedSessions} recorded
                </p>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function UpcomingClasses({
  entries,
  subjects,
}: {
  entries: readonly DemoTimetableEntry[];
  subjects: readonly DemoSubject[];
}) {
  const subjectNames = new Map(
    subjects.map((subject) => [subject.id, subject.name]),
  );

  return (
    <section aria-labelledby="upcoming-classes-title">
      <Card className="h-full">
        <CardHeader className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div>
            <h2
              id="upcoming-classes-title"
              className="text-lg font-semibold text-brand-navy"
            >
              Upcoming classes
            </h2>
            <Link
              href="/app/timetable"
              className="mt-1 inline-flex min-h-11 items-center rounded-[var(--radius-button)] text-sm font-medium text-brand-indigo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              Open timetable
            </Link>
          </div>
          <Badge variant="neutral">Illustrative timetable</Badge>
        </CardHeader>
        <ul className="divide-y divide-border px-4 sm:px-5">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="flex min-w-0 items-start gap-3 py-4"
            >
              <div className="w-20 shrink-0">
                <p className="text-sm font-medium text-brand-navy">
                  {entry.day}
                </p>
                <time
                  dateTime={entry.time}
                  className="mt-1 block text-xs text-muted"
                >
                  {entry.time}
                </time>
              </div>
              <div className="min-w-0">
                <p className="break-words text-sm font-medium text-brand-navy">
                  {subjectNames.get(entry.subjectId) ?? "Subject details pending"}
                </p>
                {entry.location ? (
                  <p className="mt-1 break-words text-xs text-muted">
                    {entry.location}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

export function AcademicOverview({
  context,
}: {
  context: AcademicContext;
}) {
  const details = [
    { label: "Programme", value: context.programme.value },
    { label: "Branch", value: context.branch.value },
    { label: "Scheme", value: context.scheme.value },
    { label: "Semester", value: context.semester.value },
  ];

  return (
    <section aria-labelledby="academic-overview-title">
      <Card className="h-full">
        <CardHeader className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
          <div>
            <h2
              id="academic-overview-title"
              className="text-lg font-semibold text-brand-navy"
            >
              Academic overview
            </h2>
            <p className="mt-1 text-sm text-muted">Illustrative context</p>
          </div>
          <Link
            href="/app/progress"
            className="inline-flex min-h-11 items-center rounded-[var(--radius-button)] px-2 text-sm font-medium text-brand-indigo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          >
            View progress
          </Link>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
            {details.map(({ label, value }) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs font-medium text-muted">{label}</dt>
                <dd className="mt-1 break-words text-sm font-medium text-brand-navy">
                  {value ?? "Not provided"}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </section>
  );
}

const quickActions = [
  { href: "/app/attendance", label: "Attendance" },
  { href: "/app/subjects", label: "Subjects" },
  { href: "/app/timetable", label: "Timetable" },
  { href: "/app/progress", label: "Academic progress" },
];

export function DashboardQuickActions() {
  return (
    <nav aria-label="Dashboard quick actions">
      <h2 className="text-lg font-semibold text-brand-navy">Quick actions</h2>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {quickActions.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-12 items-center justify-center rounded-[var(--radius-button)] border border-border bg-surface px-3 py-2 text-center text-sm font-medium text-brand-navy transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
