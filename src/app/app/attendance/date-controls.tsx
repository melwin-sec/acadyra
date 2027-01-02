"use client";
import { formatDisplayDate } from "@/components/app/display-date";

import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAttendanceDraft } from "./draft-guard";

const ISO_DATE = /^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function shiftIsoDate(value: string, deltaDays: number): string | null {
  if (!isValidIsoDate(value)) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + deltaDays);
  const next = parsed.toISOString().slice(0, 10);
  return isValidIsoDate(next) ? next : null;
}

export function isDateAllowed(candidate: string, minDate: string | null, maxDate: string): boolean {
  if (!isValidIsoDate(candidate)) return false;
  if (minDate && candidate < minDate) return false;
  if (candidate > maxDate) return false;
  return true;
}

export function buildAttendanceHref(path: string, date: string, historyId?: string): string {
  const params = new URLSearchParams();
  if (historyId) params.set("history", historyId);
  params.set("date", date);
  return `${path}?${params.toString()}`;
}

export function formatDayHeading(value: string): string {
  if (!isValidIsoDate(value)) return value;
  const parsed = new Date(`${value}T00:00:00Z`);
  const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(parsed);
  return weekday + ", " + formatDisplayDate(value);
}

type DateControlsProps = {
  path: string;
  date: string;
  today: string;
  minDate: string | null;
  maxDate: string;
  historyId?: string;
  dateState: "today" | "historical" | "future" | "archived";
  dateLabel: string;
  contextNote: string;
};

export function AttendanceDateControls({
  path,
  date,
  today,
  minDate,
  maxDate,
  historyId,
  dateState,
  dateLabel,
  contextNote,
}: DateControlsProps) {
  const router = useRouter();
  const { dirtyCount, hasUnsavedDraft, setDirtyCount } = useAttendanceDraft();
  const [isPending, startTransition] = useTransition();
  const [draftDate, setDraftDate] = useState(date);
  const [confirmTarget, setConfirmTarget] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [pendingTarget, setPendingTarget] = useState<string | null>(null);
  const confirmTitleId = useId();
  const confirmDescId = useId();
  const requestSeqRef = useRef(0);
  const lastRequestedRef = useRef<string | null>(null);
  const lastRequestedAtRef = useRef<number>(0);

  useEffect(() => {
    if (!isPending && lastRequestedRef.current !== null && lastRequestedRef.current !== date) {
      const elapsed = performance.now() - lastRequestedAtRef.current;
      if (elapsed > 250) {
        lastRequestedRef.current = null;
        lastRequestedAtRef.current = 0;
      }
    }
  }, [isPending, date]);

  const previousDate = shiftIsoDate(date, -1);
  const nextDate = shiftIsoDate(date, 1);
  const canGoPrevious = previousDate !== null && isDateAllowed(previousDate, minDate, maxDate);
  const canGoNext = nextDate !== null && isDateAllowed(nextDate, minDate, maxDate);
  const todayAllowed = isDateAllowed(today, minDate, maxDate);
  const showTodayButton = todayAllowed && date !== today;

  function performNavigation(targetDate: string, now: number, bypassDraft = false) {
    if (!isValidIsoDate(targetDate)) {
      setValidationError("Enter a valid calendar date.");
      return;
    }
    if (!isDateAllowed(targetDate, minDate, maxDate)) {
      setValidationError(
        targetDate > today
          ? "Future attendance dates cannot be marked."
          : "Selected date is outside this semester's date range.",
      );
      return;
    }
    setValidationError(null);

    if (targetDate === date) {
      setConfirmTarget(null);
      return;
    }

    if (hasUnsavedDraft && !bypassDraft) {
      setDraftDate(targetDate);
      setConfirmTarget(targetDate);
      return;
    }

    // Ignore duplicate navigation requests to the same in-flight date (including rapid submit after change).
    // The caller supplies the native event timestamp; no clock reads during render.
    if (lastRequestedRef.current === targetDate && (isPending || now - lastRequestedAtRef.current < 250)) {
      return;
    }

    const seq = ++requestSeqRef.current;
    lastRequestedRef.current = targetDate;
    lastRequestedAtRef.current = now;
    setDraftDate(targetDate);
    setPendingTarget(targetDate);
    setConfirmTarget(null);
    if (bypassDraft) {
      setDirtyCount(0);
    }

    const href = buildAttendanceHref(path, targetDate, historyId);
    startTransition(() => {
      if (requestSeqRef.current !== seq) return;
      router.push(href, { scroll: false });
    });
  }

  function handleDateChange(nextValue: string, now: number) {
    setDraftDate(nextValue);
    if (!nextValue || !isValidIsoDate(nextValue)) {
      return;
    }
    performNavigation(nextValue, now);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    performNavigation(draftDate, event.timeStamp);
  }

  function handleKeepEditing() {
    setConfirmTarget(null);
    setDraftDate(date);
    setValidationError(null);
  }

  const activeStatus = isPending && pendingTarget
    ? `Loading attendance for ${formatDisplayDate(pendingTarget)}…`
    : null;

  return (
    <section
      className="attendance-panel attendance-date-panel"
      aria-label="Attendance date selection"
      aria-busy={isPending}
    >
      <div className="attendance-date-heading">
        <div>
          <p className="attendance-eyebrow">Selected academic day</p>
          <h2 className="attendance-date-title">{formatDayHeading(date)}</h2>
        </div>
        <span className="attendance-date-state" data-date-state={dateState}>
          {dateLabel}
        </span>
      </div>

      <div className="attendance-day-nav" role="group" aria-label="Quick date navigation">
        <button
          type="button"
          className="attendance-day-step"
          disabled={!canGoPrevious}
          onClick={(event) => previousDate && performNavigation(previousDate, event.timeStamp)}
          aria-label={canGoPrevious ? `Previous day (${formatDisplayDate(previousDate ?? "")})` : "Previous day unavailable"}
        >
          <span aria-hidden="true">←</span> Prev
        </button>
        {showTodayButton ? (
          <button
            type="button"
            className="attendance-day-step attendance-day-today"
            onClick={(event) => performNavigation(today, event.timeStamp)}
          >
            Today
          </button>
        ) : (
          <span className="attendance-day-current" aria-live="polite">
            {date === today ? "India today" : formatDisplayDate(date)}
          </span>
        )}
        <button
          type="button"
          className="attendance-day-step"
          disabled={!canGoNext}
          onClick={(event) => nextDate && performNavigation(nextDate, event.timeStamp)}
          aria-label={canGoNext ? `Next day (${formatDisplayDate(nextDate ?? "")})` : "Next day unavailable"}
        >
          Next <span aria-hidden="true">→</span>
        </button>
      </div>

      <form action={path} method="get" className="attendance-date-form" onSubmit={handleSubmit}>
        {historyId && <input name="history" type="hidden" value={historyId} />}
        <label className="attendance-date-label">
          <span>Attendance date</span>
          <input
            className="attendance-field"
            aria-label="Attendance date"
            name="date"
            type="date" lang="en-GB"
            value={draftDate}
            min={minDate ?? undefined}
            max={maxDate}
            required
            onChange={(event) => handleDateChange(event.target.value, event.timeStamp)}
          />
        </label>
        <button type="submit" className="attendance-button attendance-date-submit" aria-busy={isPending}>
          View attendance date
        </button>
      </form>

      <p className="attendance-date-context">
        <span>{formatDisplayDate(date)}</span>
        {contextNote ? ` — ${contextNote}` : " — Saved records load automatically when you pick a date."}
      </p>

      {validationError && (
        <p className="attendance-inline-alert" role="alert">
          {validationError}
        </p>
      )}

      {activeStatus && (
        <p className="attendance-loading-status" role="status" aria-live="polite">
          {activeStatus}
        </p>
      )}

      {confirmTarget && (
        <div
          className="attendance-draft-confirm"
          role="alertdialog"
          aria-labelledby={confirmTitleId}
          aria-describedby={confirmDescId}
        >
          <p id={confirmTitleId} className="attendance-draft-confirm-title">
            Unsaved attendance draft ({dirtyCount} {dirtyCount === 1 ? "class" : "classes"})
          </p>
          <p id={confirmDescId} className="attendance-draft-confirm-copy">
            Switching to {formatDisplayDate(confirmTarget)} will discard your unsaved draft selections for {formatDisplayDate(date)}.
          </p>
          <div className="attendance-draft-confirm-actions">
            <button
              type="button"
              className="attendance-button attendance-primary-compact"
              onClick={handleKeepEditing}
            >
              Keep editing
            </button>
            <button
              type="button"
              className="attendance-button attendance-danger-outline"
              onClick={(event) => performNavigation(confirmTarget, event.timeStamp, true)}
            >
              Discard draft &amp; switch date
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
