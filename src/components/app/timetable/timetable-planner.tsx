"use client";

import { formatDisplayDate } from "@/components/app/display-date";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { predictLeave, type LeaveDayResult, type PlannedPeriod, type ScheduleDay, type ScheduleException } from "@/lib/attendance/leave-prediction";
import type { AttendanceDataResponse, AttendanceSummary } from "@/lib/attendance/api-contract";

type Subject = { id: string; code: string; name: string };
type Entry = PlannedPeriod & { scheduleKey: string };
type Exception = ScheduleException & { id: string; scheduleKey: string };
type Data = { subjects: Subject[]; entries: Entry[]; exceptions: Exception[] };
const days: ScheduleDay[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const control = "min-h-11 w-full rounded border border-border bg-background px-3 text-sm";
const button = "min-h-11 rounded bg-brand-navy px-4 text-sm font-medium text-on-brand disabled:opacity-50";
async function fetchTimetable(signal?: AbortSignal): Promise<Data> {
  const response = await fetch("/api/v1/timetable", { cache: "no-store", signal });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Could not load your timetable.");
  return result.data as Data;
}
const initialSchedule = (current: string, next: Data) => current === "current" && next.entries.length > 0 && !next.entries.some((item) => item.scheduleKey === "current") ? next.entries[0].scheduleKey : current;

export function TimetablePlanner({ today, target }: { today: string; target: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [scheduleKey, setScheduleKey] = useState("current");
  const [weekday, setWeekday] = useState<ScheduleDay>("MONDAY");
  const [subjectId, setSubjectId] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [exceptionDate, setExceptionDate] = useState("");
  const [exceptionType, setExceptionType] = useState<"CANCELLED" | "EXTRA">("CANCELLED");
  const [exceptionSubject, setExceptionSubject] = useState("");
  const [exceptionStart, setExceptionStart] = useState("");
  const [exceptionEnd, setExceptionEnd] = useState("");
  const [date, setDate] = useState("");
  const [dates, setDates] = useState<string[]>([]);
  const [complete, setComplete] = useState(false);
  const [mode, setMode] = useState<"conservative" | "planned">("conservative");
  const [forecast, setForecast] = useState<LeaveDayResult[] | null>(null);

  const load = useCallback(async () => {
    const next = await fetchTimetable();
    setData(next);
    setScheduleKey((current) => initialSchedule(current, next));
  }, []);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetchTimetable(controller.signal).then((next) => {
      if (active) { setData(next); setScheduleKey((current) => initialSchedule(current, next)); }
    }).catch(() => { if (active) setError("Could not load your timetable. Refresh to try again."); });
    return () => { active = false; controller.abort(); };
  }, []);

  async function change(method: "POST" | "DELETE", payload: object) {
    setBusy(true); setError(""); setNotice(""); setForecast(null); setComplete(false);
    try {
      const response = await fetch("/api/v1/timetable", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update your timetable.");
      setNotice("Timetable saved.");
      try { await load(); }
      catch { setError("The timetable was saved, but could not be refreshed. Reload the page to see it."); }
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not update your timetable."); }
    finally { setBusy(false); }
  }
  async function addPeriod(event: FormEvent) {
    event.preventDefault();
    await change("POST", { kind: "period", subjectId, scheduleKey, weekday, startTime: start, endTime: end });
  }
  async function addException(event: FormEvent) {
    event.preventDefault();
    await change("POST", { kind: "exception", scheduleKey, date: exceptionDate, type: exceptionType, subjectId: exceptionSubject || null, startTime: exceptionStart || null, endTime: exceptionEnd || null });
  }
  async function forecastLeave() {
    setBusy(true); setError(""); setForecast(null);
    try {
      const response = await fetch("/api/v1/attendance/summary", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? "Could not load attendance totals.");
      const summary = (body as AttendanceDataResponse<AttendanceSummary>).data;
      const entries = data?.entries.filter((item) => item.scheduleKey === scheduleKey) ?? [];
      const exceptions = data?.exceptions.filter((item) => item.scheduleKey === scheduleKey) ?? [];
      setForecast(predictLeave({ today, dates, schedule: entries, exceptions, target, scheduleComplete: complete, mode,
        subjects: summary.subjects.map((item) => ({ id: item.subjectEnrollmentId, name: item.subjectName, totals: item.counts.totalRecordedClasses > 0 ? { attended: item.counts.attendedClasses, conducted: item.counts.totalRecordedClasses } : null })) }));
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not calculate leave."); }
    finally { setBusy(false); }
  }

  if (!data) return <p role={error ? "alert" : "status"}>{error || "Loading timetable…"}</p>;
  const keys = [...new Set(["current", ...data.entries.map((item) => item.scheduleKey)])];
  const entries = data.entries.filter((item) => item.scheduleKey === scheduleKey);
  const exceptions = data.exceptions.filter((item) => item.scheduleKey === scheduleKey);
  const subjectName = (id: string | null) => id === null ? "All subjects" : data.subjects.find((item) => item.id === id)?.name ?? "Subject unavailable";

  return <div className="space-y-8">
    <header><h1 className="text-2xl font-semibold">Timetable and leave</h1><p className="mt-2 text-sm text-muted">Enter your own weekly periods. Each period is one attendance unit; use the same convention as Ezygo.</p></header>
    {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
    {notice ? <p role="status" className="text-sm">{notice}</p> : null}
    {keys.length > 1 ? <label className="block text-sm">Schedule <select className={control} value={scheduleKey} onChange={(event) => { setScheduleKey(event.target.value); setForecast(null); setComplete(false); }}>{keys.map((key, index) => <option key={key} value={key}>{key === "current" ? "Current schedule" : `Previous schedule ${index}`}</option>)}</select></label> : null}
    <section className="space-y-3"><h2 className="text-lg font-semibold">Weekly periods</h2>
      {entries.length === 0 ? <p className="text-sm text-muted">No periods added yet.</p> : <ul className="divide-y divide-border">{entries.map((entry) => <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span>{entry.weekday.toLowerCase()} · {entry.startTime}–{entry.endTime} · {subjectName(entry.subjectId)}</span><button type="button" disabled={busy} onClick={() => change("DELETE", { kind: "period", id: entry.id })} className="min-h-11 text-brand-indigo underline">Remove</button></li>)}</ul>}
      <form onSubmit={addPeriod} className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Subject <select required className={control} value={subjectId} onChange={(event) => setSubjectId(event.target.value)}><option value="">Select subject</option>{data.subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.code} · {subject.name}</option>)}</select></label>
        <label className="text-sm">Weekday <select className={control} value={weekday} onChange={(event) => setWeekday(event.target.value as ScheduleDay)}>{days.map((item) => <option key={item} value={item}>{item.toLowerCase()}</option>)}</select></label>
        <label className="text-sm">Start <input required type="time" className={control} value={start} onChange={(event) => setStart(event.target.value)} /></label>
        <label className="text-sm">End <input required type="time" className={control} value={end} onChange={(event) => setEnd(event.target.value)} /></label>
        <button className={button} disabled={busy || !data.subjects.length}>Add period</button>
      </form>
    </section>
    <section className="space-y-3"><h2 className="text-lg font-semibold">Schedule exceptions</h2><p className="text-sm text-muted">Cancel a day or subject, or add an extra period. These do not record attendance.</p>
      {exceptions.length ? <ul className="divide-y divide-border">{exceptions.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span>{formatDisplayDate(item.date)} · {item.type.toLowerCase()} · {subjectName(item.subjectId)} {item.startTime ? `· ${item.startTime}–${item.endTime}` : ""}</span><button type="button" disabled={busy} onClick={() => change("DELETE", { kind: "exception", id: item.id })} className="min-h-11 text-brand-indigo underline">Remove</button></li>)}</ul> : <p className="text-sm text-muted">No exceptions added.</p>}
      <form onSubmit={addException} className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Date <input required type="date" lang="en-GB" min={today} className={control} value={exceptionDate} onChange={(event) => setExceptionDate(event.target.value)} /></label>
        <label className="text-sm">Change <select className={control} value={exceptionType} onChange={(event) => setExceptionType(event.target.value as "CANCELLED" | "EXTRA")}><option value="CANCELLED">Cancel</option><option value="EXTRA">Extra period</option></select></label>
        <label className="text-sm">Subject <select className={control} value={exceptionSubject} onChange={(event) => setExceptionSubject(event.target.value)}><option value="">All subjects (cancel only)</option>{data.subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.code} · {subject.name}</option>)}</select></label>
        <p className="text-xs text-muted">For a whole day or subject, leave both times empty. Extra periods need a subject and both times.</p>
        <label className="text-sm">Start <input type="time" className={control} value={exceptionStart} onChange={(event) => setExceptionStart(event.target.value)} /></label>
        <label className="text-sm">End <input type="time" className={control} value={exceptionEnd} onChange={(event) => setExceptionEnd(event.target.value)} /></label>
        <button className={button} disabled={busy}>Save exception</button>
      </form>
    </section>
    <section className="space-y-3"><h2 className="text-lg font-semibold">Predict leave</h2><p className="text-sm text-muted">Uses your {target}% target. Predictions are personal estimates and do not record attendance.</p>
      <label className="block text-sm">Forecast method <select className={control} value={mode} onChange={(event) => { setMode(event.target.value as "conservative" | "planned"); setForecast(null); }}><option value="conservative">Conservative</option><option value="planned">Planned attendance</option></select></label>
      <p className="text-sm text-muted">{mode === "conservative" ? "Only selected absences are added; future attendance is not assumed." : "Assumes you attend every other scheduled period until the selected dates. This is not recorded attendance."}</p>
      <label className="block text-sm">Future date <input type="date" lang="en-GB" min={today} value={date} className={control} onChange={(event) => setDate(event.target.value)} /></label>
      <button type="button" className={button} onClick={() => { if (date) setDates((current) => [...new Set([...current, date])].sort()); setForecast(null); }}>Add date</button>
      {dates.length ? <ul>{dates.map((item) => <li key={item} className="flex items-center justify-between text-sm">{formatDisplayDate(item)}<button type="button" className="min-h-11 text-brand-indigo underline" onClick={() => { setDates((current) => current.filter((value) => value !== item)); setForecast(null); }}>Remove</button></li>)}</ul> : <p className="text-sm text-muted">No dates selected.</p>}
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={complete} onChange={(event) => { setComplete(event.target.checked); setForecast(null); }} />My timetable includes all of my weekly class periods.</label>
      <button type="button" className={button} disabled={busy || dates.length === 0} onClick={forecastLeave}>Calculate</button>
      {forecast ? <ul aria-live="polite" className="space-y-2">{forecast.map((day) => <li key={day.date} className="rounded border border-border p-3 text-sm"><strong>{formatDisplayDate(day.date)}: {day.outcome === "safe" ? "Within target" : day.outcome === "shortage" ? "Below target at some point" : day.outcome === "no-classes" ? "No classes scheduled" : "Not enough information"}</strong>{day.subjects.map((subject) => <p key={subject.id}>{subject.name}: {subject.missed} missed · {subject.percentage === null ? "attendance unknown" : `${subject.percentage.toFixed(1)}%`}</p>)}</li>)}</ul> : null}
    </section>
  </div>;
}
