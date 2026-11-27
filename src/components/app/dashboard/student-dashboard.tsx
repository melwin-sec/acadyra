"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getApiList } from "@/lib/api/client";
import type { AcademicProgressView } from "@/lib/progress/api-contract";
import { useAppPreferences } from "@/components/app/app-preferences";

function percentage(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(1)}%`;
}

export function StudentDashboard() {
  const { preferences } = useAppPreferences();
  const [progress, setProgress] = useState<AcademicProgressView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(
    (signal?: AbortSignal) => getApiList<AcademicProgressView>("/api/v1/progress", signal),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal)
      .then((data) => {
        setProgress(data);
        setError("");
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Attendance overview could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  const current = progress[0];
  const spacing = preferences.dashboardDensity === "compact" ? "space-y-5 sm:space-y-6" : "space-y-8 sm:space-y-10";

  return (
    <div className={spacing} data-density={preferences.dashboardDensity}>
      <PageHeader title="Academic overview" description="Your persisted attendance and academic context." />
      {error ? <div role="alert" className="rounded-[var(--radius-card)] border border-danger/30 bg-danger/5 p-4 text-sm text-danger"><p>{error}</p><Button type="button" variant="outline" className="mt-3" onClick={() => void load().then((data) => { setProgress(data); setError(""); }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Attendance overview could not be loaded."))}>Retry</Button></div> : null}
      {preferences.dashboardSections.attendance ? (
        <Card>
          <CardHeader className="p-4 sm:p-5"><h2 className="text-lg font-semibold text-brand-navy">Attendance overview</h2><p className="mt-1 text-sm text-muted">Saved class records only.</p></CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            {loading ? <p role="status" className="text-sm text-muted">Loading attendance…</p> : current ? <div className="grid gap-4 sm:grid-cols-2"><div><p className="text-4xl font-semibold text-brand-navy">{percentage(current.attendance.overall.attendancePercentage)}</p><p className="mt-1 text-sm text-muted">{current.academicTermName}</p></div><dl className="grid grid-cols-3 gap-2">{[["Recorded", current.attendance.overall.totalRecordedClasses], ["Present", current.attendance.overall.attendedClasses], ["Absent", current.attendance.overall.absentClasses]].map(([label, value]) => <div key={label} className="rounded-[var(--radius-button)] bg-surface-muted p-3"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-brand-navy">{value}</dd></div>)}</dl></div> : <p role="status" className="text-sm text-muted">No registered academic context is available yet.</p>}
          </CardContent>
        </Card>
      ) : null}
      {preferences.dashboardSections.subjects && current ? <section aria-labelledby="dashboard-subject-attendance"><div className="mb-4 flex items-center justify-between gap-3"><h2 id="dashboard-subject-attendance" className="text-xl font-semibold text-brand-navy">Subject attendance</h2><Link href="/app/progress" className="text-sm font-medium text-brand-indigo">View progress</Link></div><ul className="grid gap-3 sm:grid-cols-2">{current.attendance.subjects.map((subject) => <li key={subject.subjectEnrollmentId}><Card><CardContent className="p-4"><p className="font-semibold text-brand-navy">{subject.subjectName}</p><p className="mt-1 font-mono text-xs text-muted">{subject.subjectCode}</p><p className="mt-3 text-2xl font-semibold text-brand-navy">{percentage(subject.counts.attendancePercentage)}</p><p className="mt-1 text-sm text-muted">{subject.counts.totalRecordedClasses === 0 ? "No recorded attendance" : `${subject.counts.attendedClasses} present · ${subject.counts.absentClasses} absent`}</p></CardContent></Card></li>)}</ul></section> : null}
      <nav aria-label="Dashboard quick actions"><h2 className="text-lg font-semibold text-brand-navy">Quick actions</h2><div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{[["/app/attendance", "Attendance"], ["/app/subjects", "Subjects"], ["/app/timetable", "Timetable"], ["/app/progress", "Academic progress"]].map(([href, label]) => <Link key={href} href={href} className="flex min-h-12 items-center justify-center rounded-[var(--radius-button)] border border-border bg-surface px-3 text-center text-sm font-medium text-brand-navy hover:bg-surface-muted">{label}</Link>)}</div></nav>
    </div>
  );
}
