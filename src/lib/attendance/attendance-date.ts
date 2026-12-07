import { ACADYRA_INSTITUTION } from "@/lib/institution";

/**
 * Attendance dates are date-only values in the college's local calendar.
 * They are never shifted by a time zone: the wire format, the stored
 * `@db.Date` value and the calendar day shown to the student all match.
 */
export const ATTENDANCE_TIME_ZONE = ACADYRA_INSTITUTION.timeZone;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;

const calendarDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ATTENDANCE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's calendar date in the college's local time zone (YYYY-MM-DD). */
export function localToday(now: Date = new Date()): string {
  return calendarDateFormatter.format(now);
}

export function isValidAttendanceDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
  );
}

/** Date-only value used for storage and inclusive range comparisons. */
export function attendanceDateValue(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** A class cannot be recorded for a day the student has not lived through. */
export function isFutureAttendanceDate(
  value: string,
  now: Date = new Date(),
): boolean {
  return value > localToday(now);
}

export function formatAttendanceDate(value: string): string {
  return attendanceDateValue(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: ATTENDANCE_TIME_ZONE,
  });
}
