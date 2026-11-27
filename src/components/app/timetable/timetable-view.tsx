"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getApiList } from "@/lib/api/client";
import type {
  TimetableEntryView,
  TimetableExceptionView,
  TimetableView as TimetableData,
} from "@/lib/timetable/api-contract";

const weekdayIndex: Record<TimetableEntryView["weekday"], number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function exceptionLabel(exception: TimetableExceptionView): string {
  const type = exception.type.replace("_", " ");
  return `${type[0]?.toUpperCase()}${type.slice(1)}${
    exception.reason ? `: ${exception.reason}` : ""
  }`;
}

export function TimetableView() {
  const [timetables, setTimetables] = useState<TimetableData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => new Date());

  const load = useCallback(
    (signal?: AbortSignal) => getApiList<TimetableData>("/api/v1/timetable", signal),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal)
      .then((data) => {
        setTimetables(data);
        setError("");
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : "Timetable could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  const selectedKey = localDateKey(selectedDate);
  const exceptions = timetables.flatMap((timetable) =>
    timetable.exceptions.filter(({ exceptionDate }) => exceptionDate === selectedKey),
  );
  const cancelled = exceptions.some(({ type }) => type === "cancelled");
  const entries = cancelled
    ? []
    : timetables
        .flatMap((timetable) =>
          timetable.entries.map((entry) => ({ ...entry, timetableName: timetable.name })),
        )
        .filter((entry) => weekdayIndex[entry.weekday] === selectedDate.getDay())
        .sort((first, second) => first.startTime.localeCompare(second.startTime));

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader title="Timetable" description="Your saved recurring class schedule." />
      {error ? (
        <div role="alert" className="rounded-[var(--radius-card)] border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
          <p>{error}</p>
          <Button type="button" variant="outline" className="mt-3" onClick={() => void load().then((data) => { setTimetables(data); setError(""); }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Timetable could not be loaded."))}>
            Retry
          </Button>
        </div>
      ) : null}
      {loading ? (
        <p role="status" className="text-sm text-muted">Loading your timetable…</p>
      ) : (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
            <div>
              <h2 className="text-lg font-semibold text-brand-navy">Schedule</h2>
              <p className="mt-1 text-sm text-muted">Entries are shown only for your registered academic context.</p>
            </div>
            <input
              aria-label="Select timetable date"
              type="date"
              value={selectedKey}
              onChange={(event) => {
                const value = event.target.value;
                if (value) setSelectedDate(new Date(`${value}T00:00:00`));
              }}
              className="min-h-11 rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground"
            />
          </CardHeader>
          <CardContent className="space-y-4 p-4 pt-0 sm:p-5 sm:pt-0">
            {exceptions.map((exception) => (
              <p key={exception.id} role="status" className="rounded-[var(--radius-button)] bg-surface-muted p-3 text-sm text-muted">
                {exceptionLabel(exception)}
              </p>
            ))}
            {timetables.length === 0 ? (
              <p role="status" className="text-sm leading-6 text-muted">No saved timetable is available for your current academic context.</p>
            ) : entries.length === 0 ? (
              <p role="status" className="text-sm leading-6 text-muted">No classes are scheduled for this date.</p>
            ) : (
              <ol className="divide-y divide-border">
                {entries.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-brand-navy">{entry.subjectName}</p>
                      <p className="mt-1 break-all font-mono text-xs text-muted">{entry.subjectCode}{entry.section ? ` · Section ${entry.section}` : ""}</p>
                      <p className="mt-1 text-xs text-muted">{entry.timetableName}{entry.location ? ` · ${entry.location}` : ""}</p>
                    </div>
                    <Badge variant="neutral">{entry.startTime}–{entry.endTime}</Badge>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
