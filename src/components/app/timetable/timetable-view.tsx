"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import type { DemoSubject } from "@/lib/demo/dashboard-data";
import type { TimetableEntry, TimetableView } from "@/lib/timetable/model";
import { useAppPreferences } from "@/components/app/app-preferences";

const weekdayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

function startOfWeek(date: Date, weekStartDay: "sunday" | "monday") {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  const firstDay = weekStartDay === "monday" ? 1 : 0;
  const offset = (copy.getDay() - firstDay + 7) % 7;
  copy.setDate(copy.getDate() - offset);
  return copy;
}

function addDays(date: Date, amount: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + amount);
  return copy;
}

function sameDay(first: Date, second: Date) {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

function formatDate(date: Date) {
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function timeLabel(entry: TimetableEntry) {
  return entry.endTime
    ? `${entry.startTime} - ${entry.endTime}`
    : entry.startTime;
}

let clientTimestamp: number | null = null;
const dateStoreListeners = new Set<() => void>();

function subscribeToDateStore(listener: () => void) {
  if (clientTimestamp === null) clientTimestamp = Date.now();
  dateStoreListeners.add(listener);
  return () => dateStoreListeners.delete(listener);
}

function getClientTimestamp() {
  if (clientTimestamp === null) clientTimestamp = Date.now();
  return clientTimestamp;
}

function getServerTimestamp() {
  return 0;
}

export function TimetableView({
  entries,
  subjects,
}: {
  entries: readonly TimetableEntry[];
  subjects: readonly DemoSubject[];
}) {
  const { preferences } = useAppPreferences();
  const [view, setView] = useState<TimetableView>(
    preferences.timetableView,
  );
  const currentTimestamp = useSyncExternalStore(
    subscribeToDateStore,
    getClientTimestamp,
    getServerTimestamp,
  );
  const today = new Date(currentTimestamp);
  const [anchorTimestamp, setAnchorTimestamp] = useState<number | null>(null);
  const [selectedTimestamp, setSelectedTimestamp] = useState<number | null>(
    null,
  );
  const anchorDate =
    anchorTimestamp === null ? today : new Date(anchorTimestamp);
  const selectedDate =
    selectedTimestamp === null ? today : new Date(selectedTimestamp);
  const [selectedEntry, setSelectedEntry] = useState<TimetableEntry | null>(null);
  const closeDetailsRef = useRef<HTMLButtonElement>(null);
  const detailTriggerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!selectedEntry) return;

    closeDetailsRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelectedEntry(null);
        detailTriggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [selectedEntry]);

  function openClassDetails(
    entry: TimetableEntry,
    trigger: HTMLElement,
  ) {
    detailTriggerRef.current = trigger;
    setSelectedEntry(entry);
  }

  function closeClassDetails() {
    setSelectedEntry(null);
    detailTriggerRef.current?.focus();
  }

  const subjectById = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject])),
    [subjects],
  );
  const weekStart = startOfWeek(anchorDate, preferences.weekStartDay);
  const weekDays = Array.from({ length: 7 }, (_, index) =>
    addDays(weekStart, index),
  );
  const visibleDays =
    view === "day"
      ? [selectedDate]
      : weekDays;
  const entriesForDay = (date: Date) =>
    entries
      .filter((entry) => entry.weekday === date.getDay())
      .sort((first, second) =>
        first.startTime.localeCompare(second.startTime),
      );

  function moveWeek(amount: number) {
    setAnchorTimestamp(addDays(anchorDate, amount * 7).getTime());
    setSelectedTimestamp(addDays(selectedDate, amount * 7).getTime());
  }

  function returnToToday() {
    setAnchorTimestamp(today.getTime());
    setSelectedTimestamp(today.getTime());
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Timetable"
        description="A weekly view of the illustrative demonstration schedule."
        actions={
          <Badge variant="neutral">Illustrative timetable</Badge>
        }
      />
      <aside
        aria-label="Timetable data notice"
        className="rounded-[var(--radius-card)] border border-brand-indigo/20 bg-brand-indigo/5 p-4"
      >
        <p className="text-sm leading-6 text-muted">
          These recurring class entries are demonstration data. They are not
          an official KTU timetable or a saved schedule.
        </p>
      </aside>
      <Card>
        <CardHeader className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div
            aria-label="Timetable view"
            className="grid grid-cols-2 rounded-[var(--radius-button)] bg-surface-muted p-1"
          >
            {(["week", "day"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
                className={`min-h-11 rounded-[var(--radius-button)] px-4 text-sm font-medium capitalize focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                  view === option
                    ? "bg-surface text-brand-navy shadow-sm"
                    : "text-muted"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              aria-label="Previous week"
              onClick={() => moveWeek(-1)}
              className="size-11 px-0"
            >
              <span aria-hidden="true">&larr;</span>
            </Button>
            <Button
              variant="outline"
              onClick={returnToToday}
              className="min-h-11"
            >
              Today
            </Button>
            <Button
              variant="outline"
              aria-label="Next week"
              onClick={() => moveWeek(1)}
              className="size-11 px-0"
            >
              <span aria-hidden="true">&rarr;</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          <nav aria-label="Choose timetable day" className="mb-5 overflow-x-auto">
            <ul className="grid min-w-[36rem] grid-cols-7 gap-2 sm:min-w-0">
              {weekDays.map((date) => {
                const isSelected = sameDay(date, selectedDate);
                const isToday = sameDay(date, today);
                return (
                  <li key={date.toISOString()}>
                    <button
                      type="button"
                      aria-current={isToday ? "date" : undefined}
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedTimestamp(date.getTime());
                        setView("day");
                      }}
                      className={`flex min-h-16 w-full flex-col items-center justify-center rounded-[var(--radius-button)] border px-2 py-2 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                        isSelected
                          ? "border-brand-indigo bg-brand-indigo/10 text-brand-navy"
                          : "border-border bg-surface text-muted"
                      }`}
                    >
                      <span className="font-medium">
                        {weekdayNames[date.getDay()].slice(0, 3)}
                      </span>
                      <span className="mt-1 text-base font-semibold tabular-nums">
                        {date.getDate()}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
          {visibleDays.length === 1 ? (
            <p className="mb-4 text-sm font-medium text-brand-navy">
              {formatDate(visibleDays[0])}
            </p>
          ) : null}
          {view === "week" ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleDays.map((date) => {
                const dayEntries = entriesForDay(date);
                return (
                  <section
                    key={date.toISOString()}
                    aria-label={formatDate(date)}
                    className="min-w-0"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-brand-navy">
                        {weekdayNames[date.getDay()]}
                      </h2>
                      {sameDay(date, today) ? (
                        <Badge variant="info">Today</Badge>
                      ) : null}
                    </div>
                    {dayEntries.length > 0 ? (
                      <ul className="space-y-2">
                        {dayEntries.map((entry) => {
                          const subject = subjectById.get(entry.subjectId);
                          return (
                            <li key={`${date.toISOString()}-${entry.id}`}>
                              <button
                                type="button"
                                onClick={(event) =>
                                  openClassDetails(entry, event.currentTarget)
                                }
                                className="min-h-20 w-full rounded-[var(--radius-card)] border border-border bg-surface p-3 text-left transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
                              >
                                <time className="text-xs font-medium text-brand-indigo">
                                  {timeLabel(entry)}
                                </time>
                                <p className="mt-1 break-words text-sm font-semibold text-brand-navy">
                                  {subject?.name ?? "Subject unavailable"}
                                </p>
                                {subject?.identifier ? (
                                  <p className="mt-1 break-all font-mono text-xs text-muted">
                                    {subject.identifier}
                                  </p>
                                ) : null}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="rounded-[var(--radius-card)] border border-border bg-surface-muted p-3 text-sm text-muted">
                        No classes
                      </p>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <section aria-label={formatDate(selectedDate)}>
              {entriesForDay(selectedDate).length > 0 ? (
                <ol className="space-y-3">
                  {entriesForDay(selectedDate).map((entry) => {
                    const subject = subjectById.get(entry.subjectId);
                    return (
                      <li key={entry.id}>
                        <button
                          type="button"
                          onClick={(event) =>
                            openClassDetails(entry, event.currentTarget)
                          }
                          className="flex min-h-20 w-full items-start gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-4 text-left transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
                        >
                          <time className="w-24 shrink-0 text-sm font-semibold text-brand-indigo">
                            {timeLabel(entry)}
                          </time>
                          <div className="min-w-0">
                            <p className="break-words font-semibold text-brand-navy">
                              {subject?.name ?? "Subject unavailable"}
                            </p>
                            {subject?.identifier ? (
                              <p className="mt-1 font-mono text-xs text-muted">
                                {subject.identifier}
                              </p>
                            ) : null}
                            {entry.location ? (
                              <p className="mt-1 text-sm text-muted">
                                {entry.location}
                              </p>
                            ) : null}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <Card>
                  <CardContent className="p-5">
                    <p className="font-semibold text-brand-navy">
                      No classes scheduled
                    </p>
                    <p className="mt-2 text-sm leading-6 text-muted">
                      This demonstration schedule has no entry for the selected
                      day.
                    </p>
                  </CardContent>
                </Card>
              )}
            </section>
          )}
        </CardContent>
      </Card>
      {selectedEntry ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="class-details-title"
          className="fixed inset-0 z-50 flex items-end bg-black/40 p-0 sm:items-center sm:justify-center sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeClassDetails();
          }}
        >
          <Card
            role="document"
            className="max-h-[85dvh] w-full overflow-y-auto rounded-b-none sm:max-w-lg sm:rounded-[var(--radius-card)]"
          >
            <CardHeader className="flex items-start justify-between gap-4 p-4 sm:p-5">
              <div>
                <p className="text-xs font-medium text-brand-indigo">Class details</p>
                <h2
                  id="class-details-title"
                  className="mt-1 text-lg font-semibold text-brand-navy"
                >
                  {subjectById.get(selectedEntry.subjectId)?.name ??
                    "Subject unavailable"}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close class details"
                onClick={closeClassDetails}
                ref={closeDetailsRef}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-button)] border border-border text-brand-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <span aria-hidden="true">&times;</span>
              </button>
            </CardHeader>
            <CardContent className="p-4 sm:p-5">
              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs font-medium text-muted">Subject code</dt>
                  <dd className="mt-1 break-all text-sm font-medium text-brand-navy">
                    {subjectById.get(selectedEntry.subjectId)?.identifier ??
                      "Unavailable"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Time</dt>
                  <dd className="mt-1 text-sm font-medium text-brand-navy">
                    {timeLabel(selectedEntry)}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs font-medium text-muted">Location</dt>
                  <dd className="mt-1 text-sm font-medium text-brand-navy">
                    {selectedEntry.location ?? "Location unavailable"}
                  </dd>
                </div>
              </dl>
              <p className="mt-5 text-sm leading-6 text-muted">
                Illustrative demonstration entry; not a verified schedule.
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
