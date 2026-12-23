import { countsFor, type AttendanceRow, type Baseline, type Counts } from "./attendance";
import { validDate } from "./timetable";

export type TrendPeriod = "daily" | "weekly" | "monthly";
export type TrendPoint = Counts & { date: string };
function bucket(date: string, period: TrendPeriod) {
  if (period === "daily") return date;
  if (period === "monthly") return date.slice(0, 7);
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

// Baselines are cumulative snapshots, not dated class records. Never distribute
// their units across historical buckets or count superseded records twice.
export function attendanceTrends(rows: AttendanceRow[], baseline: Baseline | null, period: TrendPeriod): TrendPoint[] {
  const groups = new Map<string, Counts>();
  for (const row of rows) {
    if (!validDate(row.attendance_date)) continue;
    const counts = countsFor([row], null);
    if (!counts.total || (baseline && row.attendance_date <= baseline.cutoff_date)) continue;
    const date = bucket(row.attendance_date, period);
    const previous = groups.get(date) ?? { attended: 0, total: 0 };
    groups.set(date, { attended: previous.attended + counts.attended, total: previous.total + counts.total });
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([date, counts]) => ({ date, ...counts }));
}
