import { WorkspaceLoading } from "../workspace-loading";
import "./attendance.css";
import { WorkspaceNav } from "../workspace-nav";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import { todayIndia, validDate, effectiveSchedule } from "@/lib/foundation-preview/timetable";
import {
  countsFor,
  subjectIntelligence,
  attendanceLevelLabels,
  formatAttendancePercentage,
} from "@/lib/foundation-preview/attendance";
import type { Database, Json } from "@/lib/foundation-preview/database.types";
import { AttendanceDraftProvider } from "./draft-guard";
import { AttendanceDateControls } from "./date-controls";
import MarkEditor from "./mark-editor";
import Prediction from "./prediction";
import LeavePlanner from "./leave-planner";
import RecoveryPlanner from "./recovery-planner";
import RiskOverview from "./risk-overview";
import AttendanceInsights from "./attendance-insights";
import AttendanceProvenance from "./attendance-provenance";
import GoalSimulator from "./goal-simulator";
import { InsightsTarget } from "./insights-target";
import { saveBaseline, correctMark, voidMark } from "./actions";

const path = previewPath + "/attendance";
const field = "attendance-field";
const button = "attendance-button";
const panel = "attendance-panel space-y-3";
const notices: Record<string, string> = {
  marked: "Attendance batch saved.",
  baseline: "Attendance baseline saved.",
  corrected: "Attendance corrected.",
  voided: "Attendance record voided.",
};
const errors: Record<string, string> = {
  invalid: "Check dates, numbers, outcomes and confirmations.",
  overlap: "One or more periods overlap existing attendance. The batch was rejected.",
  conflict:
    "The change conflicts with a baseline, existing record, effective schedule or semester dates. Review your records before retrying.",
  stale: "The record changed. Reload and review before editing.",
  save:
    "The save could not be confirmed. Reload and verify recorded attendance before retrying — your draft outcomes are kept below so nothing is lost.",
};
type Params = Promise<{ date?: string; history?: string; notice?: string; error?: string }>;
type Row = Database["public"]["Tables"]["attendance"]["Row"];
type Audit = Database["public"]["Tables"]["attendance_changes"]["Row"];

function auditValues(value: Json) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return "Unavailable";
  if (typeof value.status === "string") {
    return value.voided_at ? "Voided" : value.status + " · " + String(value.units) + " units";
  }
  if (typeof value.attended_classes === "number" && typeof value.total_classes === "number") {
    return value.attended_classes + "/" + value.total_classes + " through " + String(value.cutoff_date);
  }
  return "Recorded change";
}

function periodIntersects(
  a: { start_period: number; end_period: number },
  b: { start_period: number | null; end_period: number | null },
) {
  return (
    b.start_period === null ||
    b.end_period === null ||
    (a.start_period <= b.end_period && b.start_period <= a.end_period)
  );
}

async function AttendanceContent({ searchParams }: { searchParams: Params }) {
  await connection();
  const client = await previewClient();
  const user = await verifiedPreviewUser(client);
  if (!user) redirect(previewPath);
  const q = await searchParams;
  const today = todayIndia();
  const date = validDate(q.date) ? q.date : today;
  const semesters = await client
    .from("student_semesters")
    .select("id,semester,status,start_date,end_date,created_at", { count: "exact" })
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  const unavailable = (
    <main id="foundation-main" tabIndex={-1} className="attendance-workspace p-6">
      <p role="alert" className="attendance-notice attendance-notice-error">
        Unable to load complete attendance data. Reload before making changes.
      </p>
      <Link className="ux-link" href={previewPath}>
        Back to preview
      </Link>
    </main>
  );
  if (semesters.error || semesters.count !== semesters.data.length) return unavailable;
  const active = semesters.data.find((s) => s.status === "active");
  if (!active) redirect(previewPath);
  const archives = semesters.data.filter((s) => s.status === "archived");
  const viewing = q.history ? archives.find((s) => s.id === q.history) : active;
  if (!viewing) {
    return (
      <main id="foundation-main" tabIndex={-1} className="attendance-workspace p-6">
        <p role="alert" className="attendance-notice attendance-notice-error">
          Archived semester unavailable.
        </p>
        <Link className="ux-link" href={path}>
          Back to attendance
        </Link>
      </main>
    );
  }
  const readonly = viewing.status === "archived";
  const inBounds = (!viewing.start_date || date >= viewing.start_date) && (!viewing.end_date || date <= viewing.end_date);
  const [subjects, week, exceptions] = await Promise.all([
    client
      .from("student_subjects")
      .select("id,name,code,status,attendance_target,counting_mode", { count: "exact" })
      .eq("user_id", user.id)
      .eq("student_semester_id", viewing.id)
      .order("name"),
    client
      .from("timetable")
      .select("student_subject_id,day_of_week,start_period,end_period")
      .eq("user_id", user.id)
      .eq("student_semester_id", viewing.id),
    client
      .from("timetable_exceptions")
      .select("id,type,student_subject_id,start_period,end_period,reason")
      .eq("user_id", user.id)
      .eq("student_semester_id", viewing.id)
      .eq("exception_date", date),
  ]);
  if (subjects.error || subjects.count !== subjects.data.length || week.error || exceptions.error) {
    return unavailable;
  }
  // PostgREST may cap results at 1000. Fetch deterministic pages, never calculate
  // from a silently truncated result. Count and page limits fail closed.
  const rows: Row[] = [];
  let expectedCount: number | null = null;
  for (let offset = 0; ; offset += 500) {
    const page = await client
      .from("attendance")
      .select("*", { count: "exact" })
      .eq("user_id", user.id)
      .eq("student_semester_id", viewing.id)
      .order("id")
      .range(offset, offset + 499);
    if (page.error || page.count === null || page.count > 20000) return unavailable;
    if (expectedCount !== null && page.count !== expectedCount) return unavailable;
    expectedCount = page.count;
    rows.push(...page.data);
    if (rows.length >= page.count) {
      if (rows.length !== page.count) return unavailable;
      break;
    }
    if (page.data.length !== 500) return unavailable;
  }
  if (new Set(rows.map((e) => e.id)).size !== rows.length) return unavailable;
  const ids = subjects.data.map((s) => s.id);
  const baselines: Pick<
    Database["public"]["Tables"]["attendance_baselines"]["Row"],
    "id" | "student_subject_id" | "cutoff_date" | "total_classes" | "attended_classes"
  >[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const result = await client
      .from("attendance_baselines")
      .select("id,student_subject_id,cutoff_date,total_classes,attended_classes", { count: "exact" })
      .eq("user_id", user.id)
      .in("student_subject_id", ids.slice(i, i + 100));
    if (result.error || result.count !== result.data.length) return unavailable;
    baselines.push(...result.data);
  }
  const baselinesBySubject = new Map(baselines.map((b) => [b.student_subject_id, b]));
  const cutoffs = Object.fromEntries(baselines.map((b) => [b.student_subject_id, b.cutoff_date]));
  const eligible = subjects.data.filter((s) => s.status === "active");
  const dayRows = rows
    .filter((e) => e.attendance_date === date)
    .sort((a, b) => (a.start_period ?? 0) - (b.start_period ?? 0));
  const occupied = dayRows.filter((e) => !e.voided_at);
  const plan = effectiveSchedule(
    week.data.map((e) => ({
      subject_id: e.student_subject_id,
      day: e.day_of_week,
      start_period: e.start_period,
      end_period: e.end_period,
    })),
    exceptions.data,
    date,
  );
  const name = (id: string) => subjects.data.find((s) => s.id === id)?.name ?? "Unavailable subject";
  // Only audit rows belonging to this selected semester. Partition ID filters
  // into short requests and page each response; don't expose raw snapshots.
  const audit: Audit[] = [];
  for (const [column, values] of [
    ["attendance_id", rows.map((e) => e.id)],
    ["baseline_id", baselines.map((e) => e.id)],
  ] as const) {
    for (let i = 0; i < values.length; i += 100) {
      for (let offset = 0; ; offset += 500) {
        const result = await client
          .from("attendance_changes")
          .select("*", { count: "exact" })
          .eq("user_id", user.id)
          .in(column, values.slice(i, i + 100))
          .order("id")
          .range(offset, offset + 499);
        if (result.error || result.count === null || audit.length + result.data.length > 20000) {
          return unavailable;
        }
        audit.push(...result.data);
        if (offset + result.data.length >= result.count) break;
        if (result.data.length !== 500) return unavailable;
      }
    }
  }
  audit.sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));

  const notice = typeof q.notice === "string" && Object.hasOwn(notices, q.notice) ? notices[q.notice] : null;
  const error = typeof q.error === "string" && Object.hasOwn(errors, q.error) ? errors[q.error] : null;
  const context = (
    <>
      <input type="hidden" name="semester_id" value={viewing.id} />
      <input type="hidden" name="view_date" value={date} />
    </>
  );
  const markingAllowed = !readonly && inBounds && date <= today;
  const dateState = readonly ? "archived" : date === today ? "today" : date < today ? "historical" : "future";
  const dateLabel = readonly
    ? "Archived record"
    : dateState === "today"
      ? "Today"
      : dateState === "historical"
        ? "Historical date"
        : "Future date";
  const maxDate = viewing.end_date && viewing.end_date < today ? viewing.end_date : today;
  const contextNote =
    date > today
      ? "Future recording is unavailable."
      : !inBounds
        ? "Outside semester dates."
        : plan.holiday
          ? "Timetable holiday; manual recording remains available."
          : "";

  // Session counts for the selected day only — strictly distinct from counted attendance units
  // and never aggregated into an overall attendance percentage.
  const scheduledCount = plan.holiday ? 0 : plan.planned.length;
  const markedScheduledCount = plan.holiday
    ? 0
    : plan.planned.filter((p) =>
        occupied.some(
          (o) =>
            o.student_subject_id === p.subject_id &&
            o.start_period === p.start_period &&
            o.end_period === p.end_period,
        ),
      ).length;
  const unmarkedScheduledCount = plan.holiday
    ? 0
    : plan.planned.filter(
        (p) =>
          !(cutoffs[p.subject_id] && date <= cutoffs[p.subject_id]) &&
          !occupied.some((o) => periodIntersects(p, o)),
      ).length;
  const presentSessions = occupied.filter((o) => o.status === "present").length;
  const absentSessions = occupied.filter((o) => o.status === "absent").length;
  const cancelledSessions = occupied.filter((o) => o.status === "cancelled").length;
  const lateSessions = occupied.filter((o) => o.status === "late").length;
  const excusedSessions = occupied.filter((o) => o.status === "excused").length;

  const editorKey =
    viewing.id +
    ":" +
    date +
    ":" +
    occupied.map((e) => e.id + ":" + e.updated_at).join(",") +
    ":" +
    JSON.stringify(cutoffs);

  return (
    <main id="foundation-main" tabIndex={-1} className="attendance-workspace mx-auto max-w-6xl space-y-6 px-4 py-8">
      <WorkspaceNav current="attendance" history={readonly ? viewing.id : undefined} />
      <header className="attendance-page-header">
        <p className="attendance-eyebrow">Daily attendance and records</p>
        <h1 className="attendance-heading">My attendance — S{viewing.semester}</h1>
        <p className="attendance-page-description">
          {readonly
            ? "Archived semester — read only."
            : "Recorded outcomes only. Planned classes are not attendance."}
        </p>
      </header>

      {notice && (
        <p className="attendance-notice attendance-notice-success" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="attendance-notice attendance-notice-error" role="alert">
          {error}
        </p>
      )}

      {archives.length > 0 && (
        <nav className="flex flex-wrap gap-2" aria-label="Attendance history">
          <Link href={path} className="attendance-history-link" aria-current={!readonly ? "page" : undefined}>
            Active attendance
          </Link>
          {archives.map((s) => (
            <Link
              key={s.id}
              href={path + "?history=" + s.id}
              className="attendance-history-link"
              aria-current={readonly && s.id === viewing.id ? "page" : undefined}
            >
              Archived S{s.semester} ({s.created_at.slice(0, 10)})
            </Link>
          ))}
        </nav>
      )}

      <AttendanceDraftProvider key={editorKey}>
        <AttendanceDateControls
          path={path}
          date={date}
          today={today}
          minDate={viewing.start_date}
          maxDate={maxDate}
          historyId={readonly ? viewing.id : undefined}
          dateState={dateState}
          dateLabel={dateLabel}
          contextNote={contextNote}
        />

        <section className="attendance-day-summary" aria-label="Selected date session summary">
          <dl className="attendance-day-stats">
            <div className="attendance-stat-tile">
              <dt>Scheduled</dt>
              <dd>{scheduledCount}</dd>
            </div>
            <div className="attendance-stat-tile">
              <dt>Marked</dt>
              <dd>{markedScheduledCount}</dd>
            </div>
            <div className="attendance-stat-tile">
              <dt>Unmarked</dt>
              <dd>{unmarkedScheduledCount}</dd>
            </div>
            <div className="attendance-stat-tile">
              <dt>Recorded</dt>
              <dd>{occupied.length}</dd>
            </div>
          </dl>
          <div className="attendance-day-outcomes">
            <span className="attendance-outcome-chip" data-chip="present">
              {presentSessions} present
            </span>
            <span className="attendance-outcome-chip" data-chip="absent">
              {absentSessions} absent
            </span>
            <span className="attendance-outcome-chip" data-chip="cancelled">
              {cancelledSessions} cancelled
            </span>
            {lateSessions > 0 && (
              <span className="attendance-outcome-chip" data-chip="late">
                {lateSessions} late
              </span>
            )}
            {excusedSessions > 0 && (
              <span className="attendance-outcome-chip" data-chip="excused">
                {excusedSessions} excused
              </span>
            )}
          </div>
          <p className="attendance-compact-note">
            Session counts for {date}. Attendance totals and targets below use counted units per subject.
          </p>
        </section>

        <div className="attendance-current-layout">
          <div className="attendance-current-work">
            {markingAllowed && (
              <p className="attendance-timetable-note">
                Class replaced or a special working day?{" "}
                <Link className="underline" href={previewPath + "/timetable?date=" + date}>
                  Adjust this date’s timetable
                </Link>{" "}
                before marking. If the original class was already recorded, correct or void it first.
              </p>
            )}
            {markingAllowed && (
              <MarkEditor
                key={editorKey}
                semesterId={viewing.id}
                date={date}
                subjects={eligible}
                planned={plan.planned.map((e) => ({
                  subject_id: e.subject_id,
                  start_period: e.start_period,
                  end_period: e.end_period,
                }))}
                occupied={occupied.map((e) => ({
                  start_period: e.start_period,
                  end_period: e.end_period,
                }))}
                cutoffs={cutoffs}
              />
            )}
          </div>

          <section className={panel + " attendance-saved-records"}>
            <div className="attendance-section-heading">
              <div>
                <p className="attendance-eyebrow">Saved on server</p>
                <h2 className="attendance-section-title">Recorded attendance for {date}</h2>
              </div>
              <span className="attendance-count-pill">
                {occupied.length} active
              </span>
            </div>
            {dayRows.length === 0 ? (
              <p className="ux-message ux-message-empty">No attendance recorded for this date.</p>
            ) : (
              <div className="attendance-saved-list">
                {dayRows.map((e) => {
                  const mutable = markingAllowed && !e.voided_at && eligible.some((s) => s.id === e.student_subject_id);
                  return (
                    <article
                      key={e.id}
                      aria-label={name(e.student_subject_id) + " P" + (e.start_period ?? "unknown")}
                      className="attendance-record attendance-saved-item space-y-2"
                    >
                      <h3 className="font-semibold">
                        {name(e.student_subject_id)} ·{" "}
                        {e.start_period === null ? "Unknown historical periods" : "P" + e.start_period + "–P" + e.end_period}
                      </h3>
                      <p className="attendance-record-details">
                        <span
                          className="attendance-record-outcome"
                          data-attendance-status={e.voided_at ? "voided" : e.status}
                        >
                          {e.voided_at ? "Voided" : e.status}
                        </span>
                        {" · "}
                        {e.units} stored units
                        {" · "}
                        {e.source}
                      </p>
                      {e.void_reason && <p className="attendance-compact-note">Void reason: {e.void_reason}</p>}
                      {mutable && (
                        <details className="attendance-disclosure">
                          <summary className="cursor-pointer font-medium">Correct or void record</summary>
                          {e.source !== "legacy" && (
                            <form action={correctMark} className="attendance-inline-form space-y-2 py-2">
                              {context}
                              <input type="hidden" name="subject_id" value={e.student_subject_id} />
                              <input type="hidden" name="attendance_id" value={e.id} />
                              <label className="block">
                                Corrected outcome
                                <select
                                  aria-label="Corrected outcome"
                                  name="status"
                                  defaultValue={e.status}
                                  className={field}
                                >
                                  <option value="present">Present</option>
                                  <option value="absent">Absent</option>
                                  <option value="cancelled">Cancelled</option>
                                </select>
                              </label>
                              <label className="block">
                                Correction reason
                                <input className={field} name="reason" required maxLength={300} />
                              </label>
                              <label className="attendance-confirmation flex gap-2">
                                <input name="confirm_correction" type="checkbox" value="yes" required />
                                Confirm correction.
                              </label>
                              <button className={button}>Save correction</button>
                            </form>
                          )}
                          <form action={voidMark} className="attendance-inline-form space-y-2 py-2">
                            {context}
                            <input type="hidden" name="subject_id" value={e.student_subject_id} />
                            <input type="hidden" name="attendance_id" value={e.id} />
                            <label className="block">
                              Void reason
                              <input className={field} name="reason" required maxLength={300} />
                            </label>
                            <label className="attendance-confirmation flex gap-2">
                              <input name="confirm_correction" type="checkbox" value="yes" required />
                              Confirm voiding; the audit record remains.
                            </label>
                            <button className={button}>Void attendance record</button>
                          </form>
                        </details>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </AttendanceDraftProvider>

      <InsightsTarget>
        {eligible.length === 0 ? (
          <p className="ux-message ux-message-empty">No active subjects are available for attendance insights.</p>
        ) : (
          <>
            <RiskOverview
              subjects={eligible.map((s) => ({
                id: s.id,
                name: s.name,
                counts: countsFor(
                  rows.filter((e) => e.student_subject_id === s.id),
                  baselinesBySubject.get(s.id) ?? null,
                ),
                target: s.attendance_target,
              }))}
            />
            <AttendanceInsights
              subjects={eligible.map((s) => ({
                id: s.id,
                name: s.name,
                counts: countsFor(
                  rows.filter((e) => e.student_subject_id === s.id),
                  baselinesBySubject.get(s.id) ?? null,
                ),
                target: s.attendance_target,
                countingMode: s.counting_mode === "per_session" ? ("per_session" as const) : ("per_period" as const),
              }))}
            />
          </>
        )}
      </InsightsTarget>

      <section className="space-y-3" aria-label="Subject attendance summaries">
        <div className="attendance-section-heading">
          <div>
            <p className="attendance-eyebrow">Per-subject totals</p>
            <h2 className="attendance-section-title">Subject attendance</h2>
          </div>
          <span className="attendance-count-pill">
            {subjects.data.length} {subjects.data.length === 1 ? "subject" : "subjects"}
          </span>
        </div>
        <div className="attendance-subject-grid">
          {subjects.data.map((s) => {
            const baseline = baselinesBySubject.get(s.id) ?? null;
            const own = rows.filter((e) => e.student_subject_id === s.id);
            const c = countsFor(own, baseline);
            const info = subjectIntelligence(c, s.attendance_target);
            const canEdit = !readonly && s.status === "active";
            return (
              <article key={s.id} aria-label={s.name + " attendance summary"} className={panel + " attendance-subject-card"}>
                <div className="attendance-subject-header">
                  <div>
                    <h3 className="font-semibold">
                      {s.name} {s.code && <small className="attendance-subject-code">({s.code})</small>}
                    </h3>
                    {s.status === "archived" && (
                      <p className="attendance-compact-note">Archived replacement subject — read only</p>
                    )}
                    <p className="attendance-subject-meta">
                      {c.attended} attended / {c.total} counted units · {info.missed} missed
                    </p>
                  </div>
                  <div className="attendance-subject-score">
                    <p className="attendance-percentage">
                      {info.percentage === null ? "Not started" : formatAttendancePercentage(c)}
                    </p>
                    <p className="attendance-level-label" data-level={info.level}>
                      {info.percentage === null ? "No attendance recorded." : attendanceLevelLabels[info.level]}
                    </p>
                  </div>
                </div>

                {info.percentage !== null && (
                  <progress
                    className="attendance-progress"
                    value={info.percentage}
                    max={100}
                    aria-label={s.name + " attendance percentage"}
                  />
                )}

                <div className="attendance-target-grid" aria-label="Attendance targets">
                  {info.targets.map((t) => (
                    <div key={t.target} className="attendance-target">
                      <p className="font-medium">
                        {t.target}% {t.target === 75 || t.target === 85 ? "reference target" : "configured target"}
                        {t.target === s.attendance_target && (t.target === 75 || t.target === 85)
                          ? " (configured)"
                          : ""}
                      </p>
                      {t.meets === null ? (
                        <p className="text-sm">Not assessed — no counted attendance.</p>
                      ) : (
                        <p className="text-sm">{t.meets ? "Target met" : "Below target"}</p>
                      )}
                      {t.meets !== null && (
                        <div className="attendance-target-values">
                          <span>
                            Allowable absences: <strong>{t.safe}</strong>
                          </span>
                          <span>
                            Recovery units: <strong>{t.recovery === null ? "Unattainable" : t.recovery}</strong>
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <p className="attendance-compact-note">
                  Targets are assessed before rounding. Attendance status is not an examination eligibility decision.
                </p>
                <p className="attendance-compact-note">
                  Current counting: {s.counting_mode === "per_session" ? "Per session" : "Per period"}. Past units are not recalculated.
                </p>
                <p className="attendance-baseline-line">
                  {baseline
                    ? `Baseline ${baseline.attended_classes}/${baseline.total_classes} through ${baseline.cutoff_date} (inclusive).`
                    : "No baseline recorded."}
                </p>
                {baseline && own.some((e) => !e.voided_at && e.attendance_date <= baseline.cutoff_date) && (
                  <p role="alert" className="attendance-inline-alert">
                    Historical rows overlap the baseline. They are excluded from this total to avoid double counting. Review imported data before relying on this summary.
                  </p>
                )}

                {canEdit && (
                  <details className="attendance-disclosure">
                    <summary className="cursor-pointer font-medium">
                      {baseline ? "Revise existing baseline" : "Enter previous attendance baseline"}
                    </summary>
                    <form action={saveBaseline} className="attendance-inline-form space-y-2 py-2">
                      {context}
                      <input type="hidden" name="subject_id" value={s.id} />
                      <p className="text-sm">
                        Use verified historical totals in counted units. The cutoff includes the entire date. Recorded non-voided rows on or before it must be reconciled first; no records are silently deleted.
                      </p>
                      <label className="block">
                        Baseline cutoff date
                        <input
                          type="date"
                          name="cutoff_date"
                          className={field}
                          defaultValue={baseline?.cutoff_date ?? date}
                          max={today}
                          required
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label>
                          Total counted units
                          <input
                            className={field}
                            name="total"
                            type="number"
                            min="0"
                            max="1000000"
                            step="1"
                            required
                            defaultValue={baseline?.total_classes ?? ""}
                          />
                        </label>
                        <label>
                          Attended units
                          <input
                            className={field}
                            name="attended"
                            type="number"
                            min="0"
                            max="1000000"
                            step="1"
                            required
                            defaultValue={baseline?.attended_classes ?? ""}
                          />
                        </label>
                      </div>
                      <label className="block">
                        Baseline reason{baseline ? " (required)" : " (optional)"}
                        <input className={field} name="reason" required={!!baseline} maxLength={300} />
                      </label>
                      <label className="attendance-confirmation flex gap-2">
                        <input name="confirm_baseline" type="checkbox" value="yes" required />
                        Confirm totals and inclusive cutoff.
                      </label>
                      <button className={button}>Save baseline</button>
                    </form>
                  </details>
                )}

                <AttendanceProvenance
                  rows={own}
                  baseline={baseline}
                  unit={s.counting_mode === "per_session" ? "sessions" : "periods"}
                />

                {canEdit && (
                  <div className="attendance-planners">
                    <p className="attendance-compact-note">
                      Planning tools: simulate a future result, estimate leave impact, calculate recovery, or compare goal scenarios. Expand each planner for its inputs. All estimates are read-only.
                    </p>
                    <Prediction
                      counts={c}
                      target={s.attendance_target}
                      countingMode={s.counting_mode === "per_session" ? "per_session" : "per_period"}
                    />
                    <LeavePlanner
                      counts={c}
                      target={s.attendance_target}
                      countingMode={s.counting_mode === "per_session" ? "per_session" : "per_period"}
                    />
                    <RecoveryPlanner
                      counts={c}
                      target={s.attendance_target}
                      countingMode={s.counting_mode === "per_session" ? "per_session" : "per_period"}
                    />
                    <GoalSimulator
                      counts={c}
                      target={s.attendance_target}
                      countingMode={s.counting_mode === "per_session" ? "per_session" : "per_period"}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className={panel}>
        <div className="attendance-section-heading">
          <div>
            <p className="attendance-eyebrow">Audit trail</p>
            <h2 className="attendance-section-title">Correction and baseline audit history</h2>
          </div>
          {audit.length > 0 && <span className="attendance-count-pill">{audit.length} entries</span>}
        </div>
        {audit.length === 0 ? (
          <p className="ux-message ux-message-empty">No corrections or baseline revisions.</p>
        ) : (
          <ul className="attendance-audit-list">
            {audit.map((a) => (
              <li key={a.id} className="attendance-audit-item">
                <div className="attendance-audit-meta">
                  <strong>
                    {a.change_type === "baseline_revision"
                      ? "Baseline revision"
                      : a.change_type === "invalidation"
                        ? "Invalidation"
                        : "Correction"}
                  </strong>
                  <small>{a.created_at.slice(0, 10)}</small>
                </div>
                <p className="attendance-audit-subject">
                  {name(
                    rows.find((e) => e.id === a.attendance_id)?.student_subject_id ??
                      baselines.find((b) => b.id === a.baseline_id)?.student_subject_id ??
                      "",
                  )}
                </p>
                <p className="attendance-audit-diff">
                  {auditValues(a.previous_values)} → {auditValues(a.new_values)}
                </p>
                <p className="attendance-compact-note">{a.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default function AttendancePage({ searchParams }: { searchParams: Params }) {
  return (
    <Suspense fallback={<WorkspaceLoading message="Loading attendance…" />}>
      <AttendanceContent searchParams={searchParams} />
    </Suspense>
  );
}
