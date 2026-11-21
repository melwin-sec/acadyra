"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import type { AcademicContext } from "@/lib/academic/model";
import type { DemoSubject } from "@/lib/demo/dashboard-data";
import { useAppPreferences } from "@/components/app/app-preferences";
import {
  dashboardDemoData,
  getDashboardAttendanceSummary,
} from "@/lib/demo/dashboard-data";

export function AcademicProgress({
  subjects,
  context,
}: {
  subjects: readonly DemoSubject[];
  context: AcademicContext;
}) {
  const { preferences, attendanceSessions } = useAppPreferences();
  const liveSummary = getDashboardAttendanceSummary({
    ...dashboardDemoData,
    attendanceSessions,
  });
  const summary = liveSummary;
  const subjectMap = new Map(
    subjects.map((subject) => [subject.id, subject]),
  );
  const selectedContext: AcademicContext = {
    ...context,
    scheme: { ...context.scheme, value: preferences.scheme },
    programme: { ...context.programme, value: preferences.programme },
    branch: { ...context.branch, value: preferences.branch },
    semester: { ...context.semester, value: preferences.semester },
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Academic progress"
        description="Attendance progress and available academic context."
        actions={
          <Badge variant="neutral">Demonstration data</Badge>
        }
      />
      <aside
        aria-label="Progress data notice"
        className="rounded-[var(--radius-card)] border border-brand-indigo/20 bg-brand-indigo/5 p-4"
      >
        <p className="text-sm leading-6 text-muted">
          Attendance progress is derived from illustrative records. CGPA,
          marks, grades, credits, syllabus completion, and examination
          eligibility are unavailable.
        </p>
      </aside>

      <section aria-labelledby="attendance-progress-title">
        <Card>
          <CardHeader className="p-4 sm:p-5">
            <h2
              id="attendance-progress-title"
              className="text-lg font-semibold text-brand-navy"
            >
              Overall attendance progress
            </h2>
          </CardHeader>
          <CardContent className="grid gap-5 p-4 sm:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] sm:items-center sm:p-5">
            <div>
              <p className="text-4xl font-semibold tracking-tight text-brand-navy sm:text-5xl">
                {summary.attendancePercentage === null
                  ? "—"
                  : `${summary.attendancePercentage.toFixed(1)}%`}
              </p>
              <p className="mt-1 text-sm text-muted">Recorded attendance</p>
            </div>
            <div>
              <progress
                aria-label="Overall demonstration attendance progress"
                className="h-3 w-full accent-brand-indigo"
                value={summary.attendancePercentage ?? 0}
                max={100}
              >
                {summary.attendancePercentage ?? 0}%
              </progress>
              <dl className="mt-4 grid grid-cols-3 gap-2">
                {[
                  ["Conducted", summary.recordedSessions],
                  ["Present", summary.presentSessions],
                  ["Absent", summary.absentSessions],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-[var(--radius-button)] bg-surface-muted p-3"
                  >
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="mt-1 text-xl font-semibold tabular-nums text-brand-navy">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="subject-progress-title">
        <div className="mb-4">
          <h2
            id="subject-progress-title"
            className="text-xl font-semibold text-brand-navy"
          >
            Semester subject overview
          </h2>
        </div>
        {summary.subjects.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            {summary.subjects.map((subject) => (
              <li key={subject.id}>
                <Card className="h-full">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="break-words font-semibold text-brand-navy">
                          {subjectMap.get(subject.id)?.name ?? subject.name}
                        </h3>
                        <p className="mt-1 break-all font-mono text-xs text-muted">
                          {subject.identifier} · sample
                        </p>
                      </div>
                      <p className="shrink-0 text-xl font-semibold tabular-nums text-brand-navy">
                        {subject.attendancePercentage === null
                          ? "—"
                          : `${subject.attendancePercentage.toFixed(1)}%`}
                      </p>
                    </div>
                    <progress
                      aria-label={`${subject.name} attendance progress`}
                      className="mt-4 h-2 w-full accent-brand-indigo"
                      value={subject.attendancePercentage ?? 0}
                      max={100}
                    >
                      {subject.attendancePercentage ?? 0}%
                    </progress>
                    <p className="mt-3 text-sm text-muted">
                      {subject.presentSessions} present ·{" "}
                      {subject.absentSessions} absent ·{" "}
                      {subject.recordedSessions} conducted
                    </p>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-muted">
                No subject attendance data is available.
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      <section aria-labelledby="academic-context-title">
        <Card>
          <CardHeader className="p-4 sm:p-5">
            <h2
              id="academic-context-title"
              className="text-lg font-semibold text-brand-navy"
            >
              Available academic context
            </h2>
          </CardHeader>
          <CardContent className="p-4 sm:p-5">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                ["Programme", selectedContext.programme.value],
                ["Branch", selectedContext.branch.value],
                ["Scheme", selectedContext.scheme.value],
                ["Semester", selectedContext.semester.value],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs font-medium text-muted">{label}</dt>
                  <dd className="mt-1 break-words text-sm font-medium text-brand-navy">
                    {value ?? "Unavailable"}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="academic-data-status-title">
        <Card>
          <CardHeader className="p-4 sm:p-5">
            <h2
              id="academic-data-status-title"
              className="text-lg font-semibold text-brand-navy"
            >
              Academic performance
            </h2>
          </CardHeader>
          <CardContent className="p-4 sm:p-5">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {["CGPA", "Grades", "Credits", "Syllabus"].map((label) => (
                <div
                  key={label}
                  className="rounded-[var(--radius-button)] border border-border bg-surface-muted p-3"
                >
                  <dt className="text-xs font-medium text-muted">{label}</dt>
                  <dd className="mt-1 text-sm font-semibold text-brand-navy">
                    Unavailable
                  </dd>
                </div>
              ))}
            </dl>
            <Link
              href="/app/attendance"
              className="mt-4 inline-flex min-h-11 items-center rounded-[var(--radius-button)] border border-border bg-surface px-4 text-sm font-medium text-brand-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              Review attendance
            </Link>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
