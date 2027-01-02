"use client";
import { formatDisplayDate } from "@/components/app/display-date";


import { useState } from "react";
import Link from "next/link";
import { formatAttendancePercentage } from "@/lib/foundation-preview/attendance";
import { addDays, LEAVE_HORIZON, projectTimetableLeave, type LeaveSubject, type DatedException } from "@/lib/foundation-preview/timetable-leave";
import type { Entry } from "@/lib/foundation-preview/timetable";
import { KTU_S2_2027 } from "@/lib/foundation-preview/ktu-s2-calendar";

export default function DateLeavePlanner({ today, semesterStart, semesterEnd, entries, exceptions, subjects, timetableHref, offerKtuCalendar=false }: {
  today: string; semesterStart: string | null; semesterEnd: string | null;
  entries: Entry[]; exceptions: DatedException[]; subjects: LeaveSubject[]; timetableHref: string; offerKtuCalendar?: boolean;
}) {
  const [useKtuCalendar, setUseKtuCalendar] = useState(false);
  const calendar = offerKtuCalendar && useKtuCalendar;
  const baseMin = semesterStart && semesterStart > today ? semesterStart : addDays(today, 1);
  const horizon = addDays(today, LEAVE_HORIZON);
  const baseMax = semesterEnd && semesterEnd < horizon ? semesterEnd : horizon;
  const calendarMin = baseMin < KTU_S2_2027.coverageStart ? KTU_S2_2027.coverageStart : baseMin;
  const calendarMax = baseMax > KTU_S2_2027.coverageEnd ? KTU_S2_2027.coverageEnd : baseMax;
  const min = calendar ? calendarMin : baseMin;
  const max = calendar ? calendarMax : baseMax;
  const [start, setStart] = useState(baseMin);
  const [end, setEnd] = useState(baseMin);
  function changeCalendar(checked: boolean) {
    setUseKtuCalendar(checked);
    if (!checked || calendarMin > calendarMax) return;
    const first = start < calendarMin || start > calendarMax ? calendarMin : start;
    setStart(first);
    setEnd(end < first || end > calendarMax ? first : end);
  }
  const result = projectTimetableLeave({ today, start, end, semesterStart, semesterEnd, entries, exceptions, subjects, useKtuCalendar: calendar });
  return <section className="attendance-panel insights-leave-projection space-y-3" aria-label="Date-based leave projection">
    <h2 className="attendance-section-title">Plan leave by date</h2>
    <p>Estimate missed classes across all active subjects using your saved weekly timetable and known exceptions. Dates are inclusive, in India time.</p>
    {offerKtuCalendar && <label className="flex items-start gap-2"><input type="checkbox" checked={calendar} onChange={e=>changeCalendar(e.target.checked)}/> <span>Use revised KTU S2 2026–27 instructional days in this estimate (Jan–Jun 2027). Only select if this calendar applies to you.</span></label>}
    {calendar && <p className="attendance-compact-note">Regular sessions on unnumbered days are excluded; saved extra classes and personal holidays are respected. Published holidays may change. Select dates within {formatDisplayDate(KTU_S2_2027.coverageStart)}–{formatDisplayDate(KTU_S2_2027.coverageEnd)} and the existing semester and 90-day limits.</p>}
    {!entries.length ? <p>No weekly timetable saved. <Link className="ux-link" href={timetableHref}>Set up timetable</Link> or use the manual planner below.</p> : min > max ? <p>No future dates within this semester, the selected calendar (if enabled), and the 90-day planning horizon.</p> : <>
      <div className="insights-filter-grid grid gap-3 sm:grid-cols-2">
        <label>First leave date <span className="text-xs font-normal">({formatDisplayDate(start)})</span><input className="attendance-field w-full" type="date" lang="en-GB" min={min} max={max} value={start} onChange={e => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value); }}/></label>
        <label>Last leave date <span className="text-xs font-normal">({formatDisplayDate(end)})</span><input className="attendance-field w-full" type="date" lang="en-GB" min={start || min} max={max} value={end} onChange={e => setEnd(e.target.value)}/></label>
      </div>
      <div aria-live="polite" className="space-y-3">
        {result.kind === "ready" ? <>
          <p><strong>{result.sessions} scheduled sessions missed</strong> · {result.holidays} saved holidays{calendar && <> · {result.calendarExcludedDays} unnumbered calendar dates</>}</p>
          {result.sessions === 0 && <p>No classes scheduled in this range. {calendar ? "This estimate uses the supplied university calendar and saved exceptions, not actual attendance." : "This is based on your saved timetable, not a verified academic calendar."}</p>}
          {result.results.map(({ subject, units, projected }) => <article key={subject.id} className="attendance-panel insights-leave-result space-y-1">
            <h3 className="font-semibold break-words">{subject.name}</h3>
            <p>{formatAttendancePercentage(subject.counts)} recorded → <strong className="insights-projected-value">{formatAttendancePercentage(projected)}</strong> projected</p>
            <p>{units} missed {subject.countingMode === "per_session" ? "sessions" : "periods"} · Target {subject.target}%</p>
            <p>{projected.meets === null ? "Not assessed" : projected.meets ? "Target met" : projected.recovery === null ? "Target cannot be recovered through attendance alone." : "Attend " + projected.recovery + " more counted units without misses to recover."}</p>
          </article>)}
        </> : <p role="alert">{result.kind === "conflict" ? "The saved schedule contains conflicting or inactive subject entries. Review your timetable before projecting." : "Choose a valid future date range within the semester and 90-day horizon."}</p>}
      </div>
    </>}
    <p className="attendance-compact-note">Hypothetical only: adds missed units to recorded totals, assumes no other future attendance, and uses current counting preferences. Unscheduled days and saved holidays contribute no classes. Unknown holidays, future schedule changes and leave exemptions are not predicted. No attendance is saved or changed.</p>
  </section>;
}
