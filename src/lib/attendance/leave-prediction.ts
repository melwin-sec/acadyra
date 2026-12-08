import { attendanceIntelligence, type AttendanceTotals } from "./intelligence";
import { attendanceDateValue, isValidAttendanceDate } from "./attendance-date";

export type ScheduleDay = "SUNDAY" | "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY";
export interface PlannedPeriod { id: string; subjectId: string; weekday: ScheduleDay; startTime: string; endTime: string }
export interface ScheduleException { date: string; type: string; subjectId: string | null; startTime: string | null; endTime: string | null }
export interface LeaveSubject { id: string; name: string; totals: AttendanceTotals | null }
export interface LeaveDayResult {
  date: string;
  outcome: "safe" | "shortage" | "unknown" | "no-classes";
  subjects: { id: string; name: string; missed: number; percentage: number | null; meetsTarget: boolean | null }[];
}
const days: ScheduleDay[] = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;

/** Conservative mode credits no future attendance; planned mode assumes attendance on other scheduled days. */
export function predictLeave(input: {
  today: string;
  dates: string[];
  schedule: PlannedPeriod[];
  exceptions: ScheduleException[];
  subjects: LeaveSubject[];
  target: number;
  scheduleComplete: boolean;
  mode?: "conservative" | "planned";
}): LeaveDayResult[] {
  if (!isValidAttendanceDate(input.today) || input.dates.length < 1 || input.dates.length > 31) throw new RangeError("Select up to 31 valid dates.");
  if (!Number.isInteger(input.target) || input.target < 75 || input.target > 100) throw new RangeError("Invalid attendance target.");
  const selected = [...new Set(input.dates)].sort();
  const maxDate = new Date(attendanceDateValue(input.today).getTime() + 90 * 86400000).toISOString().slice(0, 10);
  if (selected.some((date) => !isValidAttendanceDate(date) || date <= input.today || date > maxDate)) throw new RangeError("Choose future dates within the next 90 days.");
  if (input.schedule.some((period) => !days.includes(period.weekday) || !time.test(period.startTime) || !time.test(period.endTime) || period.startTime >= period.endTime)) throw new RangeError("The timetable contains an invalid period.");
  const totals = new Map(input.subjects.map((subject) => [subject.id, subject.totals ? { ...subject.totals } : null]));
  const subjects = new Map(input.subjects.map((subject) => [subject.id, subject]));
  const relevantSubjects = new Set([...input.schedule.map((period) => period.subjectId), ...input.exceptions.filter((item) => item.type === "EXTRA" && item.subjectId !== null && item.date > input.today && item.date <= selected[selected.length - 1]).map((item) => item.subjectId!)]);
  const conflictingSchedule = input.schedule.some((left, index) => input.schedule.slice(index + 1).some((right) => left.weekday === right.weekday && left.startTime < right.endTime && right.startTime < left.endTime));
  let uncertain = !input.scheduleComplete || input.schedule.length === 0 || conflictingSchedule;
  let shortage = [...relevantSubjects].some((id) => attendanceIntelligence(totals.get(id) ?? null, input.target).meetsTarget === false);
  const processingDates = input.mode === "planned"
    ? Array.from({ length: Math.round((attendanceDateValue(selected[selected.length - 1]).getTime() - attendanceDateValue(input.today).getTime()) / 86400000) }, (_, index) => new Date(attendanceDateValue(input.today).getTime() + (index + 1) * 86400000).toISOString().slice(0, 10))
    : selected;
  const results: LeaveDayResult[] = [];
  for (const date of processingDates) {
    const isLeave = selected.includes(date);
    const weekday = days[attendanceDateValue(date).getUTCDay()];
    const exceptions = input.exceptions.filter((item) => item.date === date);
    const unknownException = exceptions.some((item) => !["CANCELLED", "EXTRA"].includes(item.type));
    const cancelledAll = exceptions.some((item) => item.type === "CANCELLED" && item.subjectId === null);
    const periods = input.schedule.filter((period) => period.weekday === weekday && !cancelledAll && !exceptions.some((item) => item.type === "CANCELLED" && item.subjectId === period.subjectId && (item.startTime === null || (item.startTime === period.startTime && item.endTime === period.endTime))));
    const allExtras = exceptions.filter((item) => item.type === "EXTRA");
    const extras = allExtras.filter((extra) => !exceptions.some((item) => item.type === "CANCELLED" && item.subjectId !== null && item.subjectId === extra.subjectId && (item.startTime === null || (item.startTime === extra.startTime && item.endTime === extra.endTime))));
    const invalidExtra = allExtras.some((item) => !item.subjectId || !item.startTime || !item.endTime || !time.test(item.startTime) || !time.test(item.endTime) || item.startTime >= item.endTime);
    const invalidCancellation = exceptions.some((item) => item.type === "CANCELLED" && ((!item.subjectId && (item.startTime !== null || item.endTime !== null)) || ((item.startTime === null) !== (item.endTime === null)) || (item.startTime !== null && (!time.test(item.startTime) || !item.endTime || !time.test(item.endTime) || item.startTime >= item.endTime))));
    const unmatchedCancellation = exceptions.some((item) => item.type === "CANCELLED" && item.subjectId !== null && ![...input.schedule.filter((period) => period.weekday === weekday), ...allExtras].some((period) => period.subjectId === item.subjectId && (item.startTime === null || (period.startTime === item.startTime && period.endTime === item.endTime))));
    const counts = new Map<string, number>();
    for (const period of periods) counts.set(period.subjectId, (counts.get(period.subjectId) ?? 0) + 1);
    for (const extra of extras) if (extra.subjectId) counts.set(extra.subjectId, (counts.get(extra.subjectId) ?? 0) + 1);
    const windows = [...periods.map((period) => ({ start: period.startTime, end: period.endTime })), ...extras.filter((item) => item.startTime && item.endTime).map((item) => ({ start: item.startTime!, end: item.endTime! }))];
    const conflictingDay = windows.some((left, index) => windows.slice(index + 1).some((right) => left.start < right.end && right.start < left.end));
    const affected = [...relevantSubjects].map((id) => {
      const classes = counts.get(id) ?? 0;
      const missed = isLeave ? classes : 0;
      const subject = subjects.get(id);
      const previous = totals.get(id) ?? null;
      const next = previous && previous.conducted > 0 ? { attended: previous.attended + (isLeave ? 0 : classes), conducted: previous.conducted + classes } : null;
      totals.set(id, next);
      const result = attendanceIntelligence(next, input.target);
      return { id, name: subject?.name ?? "Unknown subject", missed, percentage: result.percentage, meetsTarget: result.meetsTarget };
    });
    uncertain ||= unknownException || invalidExtra || invalidCancellation || unmatchedCancellation || (cancelledAll && allExtras.length > 0) || conflictingDay || affected.some((subject) => subject.meetsTarget === null);
    shortage ||= affected.some((subject) => subject.meetsTarget === false);
    const outcome = uncertain ? "unknown" : shortage ? "shortage" : counts.size === 0 ? "no-classes" : "safe";
    if (isLeave) results.push({ date, outcome, subjects: affected });
  }
  return results;
}
