"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getApiList } from "@/lib/api/client";
import type { AttendanceCounts } from "@/lib/attendance/api-contract";
import type { AcademicProgressView } from "@/lib/progress/api-contract";

function percentage(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(1)}%`;
}

function Counts({ counts }: { counts: AttendanceCounts }) {
  return (
    <dl className="mt-4 grid grid-cols-3 gap-2">
      {[
        ["Recorded", counts.totalRecordedClasses],
        ["Present", counts.attendedClasses],
        ["Absent", counts.absentClasses],
      ].map(([label, value]) => (
        <div key={label} className="rounded-[var(--radius-button)] bg-surface-muted p-3">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums text-brand-navy">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function AcademicProgress() {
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
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Academic progress could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader title="Academic progress" description="Attendance progress from your saved class records." />
      {error ? (
        <div role="alert" className="rounded-[var(--radius-card)] border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
          <p>{error}</p>
          <Button type="button" variant="outline" className="mt-3" onClick={() => void load().then((data) => { setProgress(data); setError(""); }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Academic progress could not be loaded."))}>Retry</Button>
        </div>
      ) : null}
      {loading ? <p role="status" className="text-sm text-muted">Loading academic progress…</p> : null}
      {!loading && !error && progress.length === 0 ? (
        <Card><CardContent className="p-4 sm:p-5"><p role="status" className="text-sm leading-6 text-muted">No registered academic context is available yet.</p></CardContent></Card>
      ) : null}
      {progress.map((context) => (
        <section key={`${context.studentEnrollmentId}:${context.academicTermId}`} className="space-y-4" aria-labelledby={`progress-${context.academicTermId}`}>
          <Card>
            <CardHeader className="p-4 sm:p-5">
              <h2 id={`progress-${context.academicTermId}`} className="text-lg font-semibold text-brand-navy">{context.academicTermName}</h2>
              <p className="mt-1 text-sm text-muted">Overall attendance uses saved records only.</p>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
              <p className="text-4xl font-semibold tracking-tight text-brand-navy">{percentage(context.attendance.overall.attendancePercentage)}</p>
              <Counts counts={context.attendance.overall} />
            </CardContent>
          </Card>
          <div>
            <h3 className="mb-3 text-xl font-semibold text-brand-navy">Subject attendance</h3>
            {context.attendance.subjects.length === 0 ? (
              <Card><CardContent className="p-4 sm:p-5"><p role="status" className="text-sm text-muted">No enrolled subjects are available for this term.</p></CardContent></Card>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                {context.attendance.subjects.map((subject) => (
                  <li key={subject.subjectEnrollmentId}>
                    <Card className="h-full"><CardContent className="p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h4 className="break-words font-semibold text-brand-navy">{subject.subjectName}</h4><p className="mt-1 break-all font-mono text-xs text-muted">{subject.subjectCode}</p></div><p className="shrink-0 text-2xl font-semibold tabular-nums text-brand-navy">{percentage(subject.counts.attendancePercentage)}</p></div>
                      <Counts counts={subject.counts} />
                      {subject.counts.totalRecordedClasses === 0 ? <p className="mt-3 text-sm text-muted">No attendance has been recorded for this subject.</p> : null}
                    </CardContent></Card>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
