import { KTU_S2_2027, KTU_S2_CLASS_DATES } from "./ktu-s2-calendar";
import { effectiveSchedule, validDate, overlaps, type Entry, type ScheduleException } from "./timetable";
import { periodUnits, simulate, type Counts } from "./attendance";

export type LeaveSubject = { id: string; name: string; counts: Counts; target: number; countingMode: "per_period" | "per_session" };
export type DatedException = ScheduleException & { exception_date: string };
export const LEAVE_HORIZON = 90;
export function addDays(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function projectTimetableLeave(input: {
  today: string; start: string; end: string; semesterStart: string | null; semesterEnd: string | null;
  entries: Entry[]; exceptions: DatedException[]; subjects: LeaveSubject[]; useKtuCalendar?: boolean;
}) {
  const { today, start, end, semesterStart, semesterEnd, entries, exceptions, subjects, useKtuCalendar=false } = input;
  if (![today, start, end].every(validDate) || start <= today || end < start ||
      end > addDays(today, LEAVE_HORIZON) || (semesterStart && start < semesterStart) ||
      (semesterEnd && end > semesterEnd) ||
      (useKtuCalendar && (start < KTU_S2_2027.coverageStart || end > KTU_S2_2027.coverageEnd))) return { kind: "invalid" } as const;
  if (!entries.length) return { kind: "missing" } as const;
  const missed = new Map<string, number>();
  let sessions = 0;
  let holidays = 0;
  let calendarExcludedDays = 0;
  for (let date = start; date <= end; date = addDays(date, 1)) {
    const excluded = useKtuCalendar && !KTU_S2_CLASS_DATES.includes(date);
    if (excluded) calendarExcludedDays++;
    const schedule = effectiveSchedule(excluded ? [] : entries, exceptions.filter(e => e.exception_date === date), date);
    if (schedule.holiday) holidays++;
    for (const [i, entry] of schedule.planned.entries()) {
      const subject = subjects.find(s => s.id === entry.subject_id);
      if (!subject || schedule.planned.slice(0, i).some(other => overlaps(entry, other))) return { kind: "conflict" } as const;
      missed.set(subject.id, (missed.get(subject.id) ?? 0) + periodUnits(entry, subject.countingMode));
      sessions++;
    }
  }
  const results = subjects.map(subject => {
    const units = missed.get(subject.id) ?? 0;
    return { subject, units, projected: simulate(subject.counts, 0, units, subject.target)! };
  });
  return { kind: "ready", sessions, holidays, calendarExcludedDays, results } as const;
}
