"use client";
import { formatDisplayDate } from "@/components/app/display-date";


import { useState } from "react";
import { newestPage } from "./presentation-data";
import { formatAttendancePercentage, intelligence, type Baseline } from "@/lib/foundation-preview/attendance";
import type { TrendPeriod, TrendPoint } from "@/lib/foundation-preview/attendance-trends";

export type HistoricalSubject = {
  id: string; name: string; code: string | null; target: number; status: string;
  baseline: Baseline | null; trends: Record<TrendPeriod, TrendPoint[]>;
};
const labels: Record<TrendPeriod, string> = { daily: "Date", weekly: "Week starting Monday", monthly: "Month" };

export default function HistoricalTrends({ subjects }: { subjects: HistoricalSubject[] }) {
  const [selectedId, setSelectedId] = useState(subjects[0]?.id ?? "");
  const [period, setPeriod] = useState<TrendPeriod>("weekly");
  const [page, setPage] = useState(0);
  const selected = subjects.find(s => s.id === selectedId) ?? subjects[0];
  const points = selected?.trends[period] ?? [];
  const pageSize = 12;
  const lastPage = Math.max(0, Math.ceil(points.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);
  const visible = newestPage(points, currentPage, pageSize);
  const latest = points.at(-1);
  const previous = points.at(-2);
  const comparison = latest && previous ? latest.attended * previous.total - previous.attended * latest.total : null;

  return <section className="attendance-panel insights-trends space-y-4" aria-label="Historical attendance trends">
    <h2 className="attendance-section-title">Historical attendance trends</h2>
    <p className="attendance-compact-note">Recorded counted units only. Each bar represents attendance within that period, not a cumulative percentage. Missing dates are not assumed absent. Targets use the currently saved subject target.</p>
    {!selected ? <p>No subjects available for historical analytics.</p> : <>
      <div className="insights-filter-grid grid gap-3 sm:grid-cols-2">
        <label className="block">Historical subject
          <select className="attendance-field w-full" value={selected.id} onChange={e => { setSelectedId(e.target.value); setPage(0); }}>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.name}{s.code ? " (" + s.code + ")" : ""}{s.status !== "active" ? " — " + s.status : ""}</option>)}
          </select>
        </label>
        <label className="block">Trend interval
          <select className="attendance-field w-full" value={period} onChange={e => { setPeriod(e.target.value as TrendPeriod); setPage(0); }}>
            <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
          </select>
        </label>
      </div>
      {selected.baseline && <p className="attendance-compact-note">Baseline through {formatDisplayDate(selected.baseline.cutoff_date)}: {selected.baseline.attended_classes}/{selected.baseline.total_classes} counted units. This cumulative snapshot is excluded from dated bars because its individual class dates are unknown. Records through the cutoff are superseded.</p>}
      <div aria-live="polite" className="space-y-3">
        {!points.length ? <p>No counted dated attendance records available{selected.baseline ? " after the baseline cutoff" : ""}.</p> : <>
          <p>Current target: <strong>{selected.target}%</strong>. {comparison === null ? "At least two recorded periods are needed for comparison." : "Latest recorded period compared with the preceding recorded period: " + (comparison > 0 ? "higher attendance." : comparison < 0 ? "lower attendance." : "unchanged attendance.")}</p>
          <p className="attendance-compact-note">Periods may be incomplete; comparison is descriptive, not a prediction.</p>
          <p className="insights-chart-legend">Recorded attendance bar · Vertical marker: saved subject target.</p>
          <div role="group" className="space-y-3" aria-label="Attendance percentage chart">
            {visible.map(point => <div key={point.date} className="insights-trend-row space-y-1">
              <div className="flex flex-wrap justify-between gap-2 text-sm"><span>{formatDisplayDate(point.date)}</span><strong>{formatAttendancePercentage(point)}</strong></div>
              <div className="insights-trend-track relative h-3 overflow-hidden rounded border" aria-hidden="true">
                <div className="insights-trend-fill h-full" style={{ width: (point.attended / point.total * 100) + "%" }} />
                <div className="insights-trend-target absolute inset-y-0 border-l-2" style={{ left: "calc(" + selected.target + "% - 1px)" }} />
              </div>
              <p className="text-xs">{point.attended}/{point.total} counted units · {intelligence(point, selected.target).meets ? "Target met" : "Below target"}</p>
            </div>)}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="ux-link insights-page-control" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>Older periods</button>
            <span className="text-sm">Page {currentPage + 1} of {lastPage + 1}</span>
            <button type="button" className="ux-link insights-page-control" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Newer periods</button>
          </div>
          <details className="space-y-2"><summary className="insights-data-summary cursor-pointer font-semibold">View chart data</summary>
            <div className="insights-table-scroll overflow-x-auto" role="region" aria-label="Recorded attendance table" tabIndex={0}><table className="w-full text-left text-sm">
              <caption className="text-left">Displayed recorded periods for {selected.name}</caption>
              <thead><tr><th scope="col">{labels[period]}</th><th scope="col">Attended</th><th scope="col">Total</th><th scope="col">Attendance</th></tr></thead>
              <tbody>{visible.map(p => <tr key={p.date}><th scope="row">{formatDisplayDate(p.date)}</th><td>{p.attended}</td><td>{p.total}</td><td>{formatAttendancePercentage(p)}</td></tr>)}</tbody>
            </table></div>
          </details>
        </>}
      </div>
    </>}
  </section>;
}
