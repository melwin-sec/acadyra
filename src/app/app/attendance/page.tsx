import { formatDisplayDate } from "@/components/app/display-date";
import { AcademicCalendarDay } from "@/components/app/academic-calendar";
import { ktuS2Available } from "@/lib/foundation-preview/ktu-s2-calendar";
import "./attendance.css";
import { WorkspaceNav } from "../workspace-nav";
import { WorkspaceSubmitButton } from "../workspace-submit-button";
import { readAuditBatches } from "./audit-batches";
import { rowsBySubject } from "../insights/presentation-data";
import Link from "next/link";
import { connection } from "next/server";
import { previewClient } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import { todayIndia, validDate, effectiveSchedule } from "@/lib/foundation-preview/timetable";
import {
  countsFor,
  subjectIntelligence,
  attendanceLevelLabels,
  formatAttendancePercentage,
} from "@/lib/foundation-preview/attendance";
import type { Database, Json } from "@/lib/foundation-preview/database.types";
import { readAttendanceSemester } from "@/lib/foundation-preview/attendance-read";
import { AttendanceDraftProvider } from "./draft-guard";
import { AttendanceDateControls } from "./date-controls";
import MarkEditor from "./mark-editor";
import AttendanceProvenance from "./attendance-provenance";
import { InsightsTarget } from "./insights-target";
import { saveBaseline, correctMark, voidMark } from "./actions";
import { BaselineEntryFields } from "./baseline-entry-fields";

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
type Audit = Database["public"]["Tables"]["attendance_changes"]["Row"];

function auditValues(value: Json) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return "Unavailable";
  if (typeof value.status === "string") {
    return value.voided_at ? "Voided" : value.status + " · " + String(value.units) + " units";
  }
  if (typeof value.attended_classes === "number" && typeof value.total_classes === "number") {
    return value.attended_classes + "/" + value.total_classes + " through " + formatDisplayDate(String(value.cutoff_date));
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
  const q = await searchParams;
  const today = todayIndia();
  const date = validDate(q.date) ? q.date : today;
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
  const data = await readAttendanceSemester(client, q.history);
  if (data.kind === "unavailable") return unavailable;
  if (data.kind === "missing") {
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
  const { user, viewing, archives, readonly, rows, baselines, baselinesBySubject } = data;
  const subjects = { data: data.subjects };
  const inBounds = (!viewing.start_date || date >= viewing.start_date) && (!viewing.end_date || date <= viewing.end_date);
  // Once ownership and semester are verified, these three independent reads overlap.
  const [week, exceptions, audit] = await Promise.all([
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
    readAuditBatches<Audit>(rows.map((e) => e.id), baselines.map((e) => e.id),
      async (column, values, offset) => {
        const result = await client
          .from("attendance_changes")
          .select("*", { count: "exact" })
          .eq("user_id", user.id)
          .in(column, values)
          .order("id")
          .range(offset, offset + 499);
        return result.error ? null : { data: result.data, count: result.count };
      }),
  ]);
  if (week.error || exceptions.error) {
    return unavailable;
  }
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
  // Index only the already-verified, request-local records.
  const subjectNames = new Map(subjects.data.map(s => [s.id, s.name]));
  const groupedRows = rowsBySubject(rows);
  const rowSubjects = new Map(rows.map(e => [e.id, e.student_subject_id]));
  const baselineSubjects = new Map(baselines.map(b => [b.id, b.student_subject_id]));
  const name = (id: string) => subjectNames.get(id) ?? "Unavailable subject";
  if (audit === null) return unavailable;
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
      <WorkspaceNav current="attendance" history={readonly ? viewing.id : undefined} profileOwnerId={user.id} />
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
              Archived S{s.semester} ({formatDisplayDate(s.created_at.slice(0, 10))})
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

        {!readonly && ktuS2Available(viewing.semester,today,viewing.start_date,viewing.end_date) && <AcademicCalendarDay date={date} link/>}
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
            Session counts for {formatDisplayDate(date)}. Attendance totals and targets below use counted units per subject.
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
                <h2 className="attendance-section-title">Recorded attendance for {formatDisplayDate(date)}</h2>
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
                              <WorkspaceSubmitButton className={button} pendingLabel="Saving correction…">Save correction</WorkspaceSubmitButton>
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
                            <WorkspaceSubmitButton className={button} pendingLabel="Voiding record…">Void attendance record</WorkspaceSubmitButton>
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

      <InsightsTarget><Link className="ux-link" href={previewPath+"/insights"+(readonly?"?history="+viewing.id:"")}>Open dedicated Insights</Link></InsightsTarget>

      <section id="mid-semester-entry" className="space-y-3" aria-label="Subject attendance summaries">
        <div className="attendance-section-heading">
          <div>
            <p className="attendance-eyebrow">Per-subject totals</p>
            <h2 className="attendance-section-title">Subject attendance</h2>
          </div>
          <span className="attendance-count-pill">
            {subjects.data.length} {subjects.data.length === 1 ? "subject" : "subjects"}
          </span>
        </div>
        {!readonly && eligible.length > 0 && <div className={panel}>
          <h3 className="font-semibold">Joining mid-semester?</h3>
          <p className="attendance-compact-note">Start from your existing Ezygo attendance instead of recording past classes one by one. For each active subject, open Enter previous attendance baseline below, enter the official percentage and conducted count (or both verified counts), and select the last date fully covered by the report. Then record only later classes. Existing baselines can be revised with a reason.</p>
          <p className="attendance-compact-note">Use the same counting units as your subject (periods or sessions). Acadyra does not connect to Ezygo or ask for its login. Subjects without confirmed totals remain unassessed; leave predictions use only saved counts.</p>
        </div>}
        <div className="attendance-subject-grid">
          {subjects.data.map((s) => {
            const baseline = baselinesBySubject.get(s.id) ?? null;
            const own = groupedRows.get(s.id) ?? [];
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
                    <div key={t.target} className="attendance-target" data-target-state={t.meets === null ? "unassessed" : t.meets ? "met" : "below"}>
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
                    ? `Baseline ${baseline.attended_classes}/${baseline.total_classes} through ${formatDisplayDate(baseline.cutoff_date)} (inclusive).`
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
                        Use verified historical totals from Ezygo or your college. The cutoff includes the entire date, so choose the last fully covered day, not an unfinished day. Recorded non-voided rows on or before it must be reconciled first; no records are silently deleted.
                      </p>
                      <label className="block">
                        Baseline cutoff date
                        <input
                          type="date" lang="en-GB"
                          name="cutoff_date"
                          className={field}
                          defaultValue={baseline?.cutoff_date ?? date}
                          max={today}
                          required
                        />
                      </label>
                      <BaselineEntryFields
                        key={baseline ? baseline.id + ":" + baseline.cutoff_date + ":" + baseline.total_classes + ":" + baseline.attended_classes : s.id}
                        initialTotal={baseline?.total_classes}
                        initialAttended={baseline?.attended_classes}
                        unit={s.counting_mode === "per_session" ? "sessions" : "periods"}
                      />
                      <label className="block">
                        Baseline reason{baseline ? " (required)" : " (optional)"}
                        <input className={field} name="reason" required={!!baseline} maxLength={300} />
                      </label>
                      <label className="attendance-confirmation flex gap-2">
                        <input name="confirm_baseline" type="checkbox" value="yes" required />
                        Confirm the actual attended and conducted counts, counting units and inclusive cutoff.
                      </label>
                      <WorkspaceSubmitButton className={button} pendingLabel="Saving baseline…">Save baseline</WorkspaceSubmitButton>
                    </form>
                  </details>
                )}

                <AttendanceProvenance
                  rows={own}
                  baseline={baseline}
                  unit={s.counting_mode === "per_session" ? "sessions" : "periods"}
                />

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
                  <small>{formatDisplayDate(a.created_at.slice(0, 10))}</small>
                </div>
                <p className="attendance-audit-subject">
                  {name(
                    (a.attendance_id ? rowSubjects.get(a.attendance_id) : undefined) ??
                      (a.baseline_id ? baselineSubjects.get(a.baseline_id) : undefined) ??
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
    <AttendanceContent searchParams={searchParams} />
  );
}
