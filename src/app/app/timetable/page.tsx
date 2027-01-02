import { formatDisplayDate } from "@/components/app/display-date";
import { AcademicCalendar } from "@/components/app/academic-calendar";
import { ktuS2Available } from "@/lib/foundation-preview/ktu-s2-calendar";
import "./timetable.css";
import { WorkspaceNav } from "../workspace-nav";
import Link from "next/link";
import Form from "next/form";
import { WorkspaceSubmitButton } from "../workspace-submit-button";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import {
  DAYS,
  PERIODS,
  todayIndia,
  validDate,
  dayOfWeek,
  sortedEntries,
  parseTimings,
  effectiveSchedule,
  type Entry,
} from "@/lib/foundation-preview/timetable";
import WeeklyEditor from "./weekly-editor";
import {
  TimetableSlot,
  TimetableTimingsForm,
  TimetableToolbar,
  TimetableViewProvider,
} from "./timetable-shell";
import { saveTimings, addException, removeException } from "./actions";

const path = previewPath + "/timetable";
const field = "tt-field";
const button = "tt-button";
const panel = "tt-panel space-y-3";
const notices: Record<string, string> = {
  week: "Weekly timetable saved.",
  timings: "Period timings saved.",
  exception: "Schedule exception saved.",
  removed: "Schedule exception removed.",
};
const errors: Record<string, string> = {
  invalid: "Check the fields and confirmations.",
  stale: "The saved schedule changed in another tab. Review the latest version and try again.",
  overlap: "Classes overlap. The schedule was not replaced.",
  conflict:
    "The change conflicts with the schedule, another exception or semester dates. Review the selected date and existing exceptions before retrying.",
  save: "The save could not be confirmed. Reload before retrying.",
};
type Params = Promise<{ date?: string; history?: string; notice?: string; error?: string }>;

function shiftIsoDate(value: string, delta: number) {
  const parsed = new Date(`${value}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + delta);
  const next = parsed.toISOString().slice(0, 10);
  return validDate(next) ? next : value;
}

function dateHref(date: string, historyId?: string) {
  const params = new URLSearchParams();
  if (historyId) params.set("history", historyId);
  params.set("date", date);
  return `${path}?${params.toString()}`;
}

async function TimetableContent({ searchParams }: { searchParams: Params }) {
  await connection();
  const client = await previewClient();
  const user = await verifiedPreviewUser(client);
  if (!user) redirect(previewPath);
  const q = await searchParams;
  const today = todayIndia();
  const date = validDate(q.date) ? q.date : today;
  const semesters = await client
    .from("student_semesters")
    .select("id,semester,status,period_timings,start_date,end_date,created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (semesters.error) {
    return (
      <main id="foundation-main" tabIndex={-1} className="timetable-workspace p-6">
        <p role="alert" className="tt-notice tt-notice-error">
          Unable to load your semesters.
        </p>
        <Link className="ux-link" href={previewPath}>
          Back to preview
        </Link>
      </main>
    );
  }
  const active = semesters.data.find((s) => s.status === "active");
  if (!active) redirect(previewPath);
  const archives = semesters.data.filter((s) => s.status === "archived");
  const viewing = q.history ? archives.find((s) => s.id === q.history) : active;
  if (!viewing) {
    return (
      <main id="foundation-main" tabIndex={-1} className="timetable-workspace p-6">
        <p role="alert" className="tt-notice tt-notice-error">
          Archived semester unavailable.
        </p>
        <Link className="ux-link" href={path}>
          Back to timetable
        </Link>
      </main>
    );
  }
  const readonly = viewing.status === "archived";
  const [subjects, week, exceptions] = await Promise.all([
    client
      .from("student_subjects")
      .select("id,name,code,status,type")
      .eq("user_id", user.id)
      .eq("student_semester_id", viewing.id)
      .order("name"),
    client
      .from("timetable")
      .select("id,student_subject_id,day_of_week,start_period,end_period")
      .eq("user_id", user.id)
      .eq("student_semester_id", viewing.id)
      .order("day_of_week")
      .order("start_period"),
    client
      .from("timetable_exceptions")
      .select("id,type,student_subject_id,start_period,end_period,reason")
      .eq("user_id", user.id)
      .eq("student_semester_id", viewing.id)
      .eq("exception_date", date)
      .order("start_period"),
  ]);
  if (subjects.error || week.error || exceptions.error) {
    return (
      <main id="foundation-main" tabIndex={-1} className="timetable-workspace p-6">
        <p role="alert" className="tt-notice tt-notice-error">
          Unable to load your schedule. Reload before making changes.
        </p>
        <Link className="ux-link" href={previewPath}>
          Back to preview
        </Link>
      </main>
    );
  }
  const entries: Entry[] = sortedEntries(
    week.data.map((e) => ({
      subject_id: e.student_subject_id,
      day: e.day_of_week,
      start_period: e.start_period,
      end_period: e.end_period,
    })),
  );
  const ids = week.data.map((e) => e.id).sort();
  const eligible = subjects.data.filter((s) => s.status === "active");
  const findSubject = (id: string | null) => subjects.data.find((s) => s.id === id);
  const subjectName = (id: string | null) => findSubject(id)?.name ?? "Unavailable subject";
  const subjectCode = (id: string | null) => findSubject(id)?.code;
  const subject = (id: string | null) => (
    <>
      <span>{subjectName(id)}</span>
      {subjectCode(id) && <small className="tt-subject-code">{subjectCode(id)}</small>}
    </>
  );
  const sessionTag = (id: string | null, start: number, end: number) => {
    const type = findSubject(id)?.type;
    if (type === "practical") return { label: "Lab / Practical", lab: true };
    if (type === "combined") return { label: "Combined", lab: false };
    if (end > start) return { label: `${end - start + 1}-period block`, lab: false };
    return null;
  };
  const timings = parseTimings(viewing.period_timings ?? {}) ?? {};
  const configuredTimings = PERIODS.filter((p) => Boolean(timings[p])).length;
  const activeDays = new Set(entries.map((e) => e.day)).size;
  const schedule = effectiveSchedule(entries, exceptions.data, date);
  const inBounds =
    (!viewing.start_date || date >= viewing.start_date) && (!viewing.end_date || date <= viewing.end_date);
  const notice = typeof q.notice === "string" && Object.hasOwn(notices, q.notice) ? notices[q.notice] : null;
  const error = typeof q.error === "string" && Object.hasOwn(errors, q.error) ? errors[q.error] : null;
  const range = (start: number, end: number) => "P" + start + (start === end ? "" : "–P" + end);
  function timeText(start: number, end: number) {
    return timings[start] && timings[end] ? " · " + timings[start].start + "–" + timings[end].end : "";
  }
  function timeLabel(start: number, end: number) {
    return timeText(start, end).replace(/^ · /, "") || "Time not specified";
  }
  const todayDay = dayOfWeek(today);
  const selectedDay = dayOfWeek(date);
  const dateState = readonly ? "archived" : date === today ? "today" : date < today ? "historical" : "future";
  const dateLabel = readonly
    ? "Archived date"
    : dateState === "today"
      ? "Today"
      : dateState === "historical"
        ? "Historical date"
        : "Future date";
  const prevDate = shiftIsoDate(date, -1);
  const nextDate = shiftIsoDate(date, 1);
  const context = (
    <>
      <input type="hidden" name="semester_id" value={viewing.id} />
      <input type="hidden" name="view_date" value={date} />
    </>
  );
  const exceptionContext = (
    <>
      {context}
      <input type="hidden" name="date" value={date} />
    </>
  );

  return (
    <main id="foundation-main" tabIndex={-1} className="timetable-workspace mx-auto max-w-6xl space-y-5 px-4 py-6">
      <WorkspaceNav current="timetable" history={readonly ? viewing.id : undefined} profileOwnerId={user.id} />
      <header className="tt-page-header">
        <p className="tt-eyebrow">Weekly planning and daily schedule</p>
        <h1 className="tt-heading">My timetable — S{viewing.semester}</h1>
        <p className="tt-page-description">
          {readonly
            ? "Archived semester — read only."
            : "Review your saved schedule for today or any date, and update your recurring week when needed."}{" "}
          Planned classes never create attendance records.
        </p>
      </header>
      {!readonly && ktuS2Available(viewing.semester,today,viewing.start_date,viewing.end_date) && <AcademicCalendar date={date}/>}

      {notice && (
        <p className="tt-notice tt-notice-success" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="tt-notice tt-notice-error" role="alert">
          {error}
        </p>
      )}

      {archives.length > 0 && (
        <nav aria-label="Timetable history" className="tt-history flex flex-wrap gap-2">
          <Link href={path} className="underline" aria-current={!readonly ? "page" : undefined}>
            Active timetable
          </Link>
          {archives.map((s) => (
            <Link
              key={s.id}
              href={path + "?history=" + s.id}
              className="underline"
              aria-current={readonly && s.id === viewing.id ? "page" : undefined}
            >
              Archived S{s.semester} ({formatDisplayDate(s.created_at.slice(0, 10))})
            </Link>
          ))}
        </nav>
      )}

      <dl className="tt-stats" aria-label="Timetable summary">
        <div className="tt-stat-tile">
          <dt>Saved classes</dt>
          <dd>{entries.length}</dd>
        </div>
        <div className="tt-stat-tile">
          <dt>Active days</dt>
          <dd>{activeDays}</dd>
        </div>
        <div className="tt-stat-tile">
          <dt>Timed periods</dt>
          <dd>
            {configuredTimings} / {PERIODS.length}
          </dd>
        </div>
      </dl>

      <TimetableViewProvider>
        <TimetableToolbar readonly={readonly} />

        <TimetableSlot mode="daily">
          <section className={panel + " tt-daily-panel"}>
            <div className="tt-daily-heading">
              <div>
                <p className="tt-eyebrow">Effective schedule</p>
                <h2 className="tt-section-title">Daily schedule</h2>
              </div>
              <span className="tt-date-state" data-date-state={dateState}>
                {dateLabel}
              </span>
            </div>

            <div className="tt-day-stepper" role="group" aria-label="Quick day navigation">
              <Link className="tt-day-step-link" href={dateHref(prevDate, readonly ? viewing.id : undefined)}>
                <span aria-hidden="true">←</span> Prev
              </Link>
              {date !== today ? (
                <Link
                  className="tt-day-step-link tt-day-step-today"
                  href={dateHref(today, readonly ? viewing.id : undefined)}
                >
                  Today
                </Link>
              ) : (
                <span className="tt-day-step-current">India today</span>
              )}
              <Link className="tt-day-step-link" href={dateHref(nextDate, readonly ? viewing.id : undefined)}>
                Next <span aria-hidden="true">→</span>
              </Link>
            </div>

            <Form action={path} prefetch={false} className="tt-date">
              {readonly && <input type="hidden" name="history" value={viewing.id} />}
              <label className="block">
                Schedule date
                <input
                  type="date" lang="en-GB"
                  name="date"
                  aria-label="Schedule date"
                  defaultValue={date}
                  required
                  className={field}
                />
              </label>
              <WorkspaceSubmitButton className={button + " tt-primary"} pendingLabel="Loading date…">View date</WorkspaceSubmitButton>
            </Form>

            <h3 className="tt-selected-date">
              {DAYS[selectedDay - 1]} · {formatDisplayDate(date)}
            </h3>
            <p className="tt-muted-copy">
              Based on the saved weekly schedule and date-specific exceptions, not the editor draft or a historical attendance record.
            </p>

            {!inBounds ? (
              <p className="tt-empty-state">Selected date is outside the semester dates.</p>
            ) : schedule.holiday ? (
              <p className="tt-day-state tt-day-state-holiday">Holiday — no planned classes.</p>
            ) : schedule.planned.length === 0 ? (
              <p className="tt-empty-state">No planned classes for this date.</p>
            ) : (
              <ul aria-label="Effective daily classes" className="tt-class-list">
                {schedule.planned.map((e) => {
                  const tag = sessionTag(e.subject_id, e.start_period, e.end_period);
                  return (
                    <li
                      className={
                        "tt-class " +
                        (e.kind === "extra" ? "tt-extra" : tag?.lab ? "tt-lab" : "")
                      }
                      key={e.kind + ":" + e.subject_id + ":" + e.start_period}
                    >
                      <span className="tt-period">{range(e.start_period, e.end_period)}</span>
                      <span className="tt-class-subject">
                        {subject(e.subject_id)}
                        {e.kind === "extra" && <span className="tt-class-kind">Extra class</span>}
                        {tag && (
                          <span className={"tt-session-pill" + (tag.lab ? " tt-session-lab" : "")}>
                            {tag.label}
                          </span>
                        )}
                      </span>
                      <span className="tt-class-time">{timeLabel(e.start_period, e.end_period)}</span>
                    </li>
                  );
                })}
              </ul>
            )}

            {inBounds && schedule.cancelled.length > 0 && (
              <ul aria-label="Cancelled classes" className="tt-class-list">
                {schedule.cancelled.map((e) => (
                  <li className="tt-class tt-cancelled" key={e.start_period}>
                    <span className="tt-period">Cancelled · {range(e.start_period, e.end_period)}</span>
                    <span className="tt-class-subject">{subject(e.subject_id)}</span>
                    <span className="tt-class-time">{timeLabel(e.start_period, e.end_period)}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="tt-subsection">
              <h3 className="tt-sub-title">Saved exceptions for this date</h3>
              {exceptions.data.length === 0 ? (
                <p className="tt-empty-state">No exceptions saved for this date.</p>
              ) : (
                <ul className="tt-exception-list">
                  {exceptions.data.map((e) => (
                    <li key={e.id} className="tt-card space-y-2" data-exception-type={e.type}>
                      <p className="tt-exception-description">
                        <strong>
                          {e.type === "holiday"
                            ? "Holiday"
                            : e.type === "cancelled"
                              ? "Cancelled class"
                              : "Extra class"}
                        </strong>
                        {e.student_subject_id && <> · {subject(e.student_subject_id)}</>}
                        {e.start_period !== null && e.end_period !== null && (
                          <>
                            {" "}
                            · {range(e.start_period, e.end_period)} · {timeLabel(e.start_period, e.end_period)}
                          </>
                        )}
                        {e.reason && <span className="tt-exception-reason"> — {e.reason}</span>}
                      </p>
                      {!readonly && (
                        <form action={removeException} className="space-y-2">
                          {context}
                          <input type="hidden" name="exception_id" value={e.id} />
                          <label className="tt-confirmation flex gap-2">
                            <input type="checkbox" name="confirm_delete" value="yes" required />
                            Confirm removal of this exception.
                          </label>
                          <WorkspaceSubmitButton className={button} pendingLabel="Updating schedule…">
                            {e.type === "cancelled"
                              ? "Restore scheduled class"
                              : "Remove " + (e.type === "holiday" ? "holiday" : "extra class")}
                          </WorkspaceSubmitButton>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {!readonly && inBounds && !schedule.holiday && (
              <div className="tt-subsection space-y-3">
                {exceptions.data.length === 0 && (
                  <form action={addException} className="tt-card tt-exception-form space-y-2">
                    {exceptionContext}
                    <input type="hidden" name="type" value="holiday" />
                    <label className="block">
                      Holiday reason (optional)
                      <input name="reason" maxLength={300} className={field} />
                    </label>
                    <WorkspaceSubmitButton className={button} pendingLabel="Saving holiday…">Mark date as holiday</WorkspaceSubmitButton>
                  </form>
                )}
                {schedule.planned
                  .filter((e) => e.kind === "regular")
                  .map((e) => (
                    <form key={e.start_period} action={addException} className="tt-card space-y-2">
                      {exceptionContext}
                      <input type="hidden" name="type" value="cancelled" />
                      <input type="hidden" name="subject_id" value={e.subject_id} />
                      <input type="hidden" name="start_period" value={e.start_period} />
                      <input type="hidden" name="end_period" value={e.end_period} />
                      <p className="tt-exception-description">
                        <strong>{range(e.start_period, e.end_period)}</strong> · {subject(e.subject_id)} ·{" "}
                        {timeLabel(e.start_period, e.end_period)}
                      </p>
                      <label className="block">
                        Cancellation reason (optional)
                        <input name="reason" maxLength={300} className={field} />
                      </label>
                      <WorkspaceSubmitButton className={button} pendingLabel="Saving cancellation…">Cancel scheduled class</WorkspaceSubmitButton>
                    </form>
                  ))}
                <form action={addException} className="tt-card tt-extra-form space-y-2">
                  <h3 className="tt-sub-title">Add extra class</h3>
                  {exceptionContext}
                  <input type="hidden" name="type" value="extra" />
                  <label className="block">
                    Extra subject
                    <select
                      name="subject_id"
                      aria-label="Extra subject"
                      required
                      defaultValue=""
                      className={field}
                    >
                      <option disabled value="">
                        Choose subject
                      </option>
                      {eligible.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} {s.code ? "(" + s.code + ")" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label>
                      Start period
                      <select name="start_period" aria-label="Extra start period" className={field}>
                        {PERIODS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      End period
                      <select name="end_period" aria-label="Extra end period" className={field}>
                        {PERIODS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="block">
                    Extra class reason (optional)
                    <input name="reason" maxLength={300} className={field} />
                  </label>
                  <WorkspaceSubmitButton className={button} pendingLabel="Saving extra class…">Save extra class</WorkspaceSubmitButton>
                </form>
              </div>
            )}
            {!readonly && schedule.holiday && (
              <p className="tt-muted-copy">Remove the holiday before adding individual class exceptions.</p>
            )}
          </section>
        </TimetableSlot>

        <TimetableSlot mode="weekly">
          {readonly ? (
            <section className={panel + " tt-archive-panel"}>
              <div>
                <p className="tt-eyebrow">Read-only record</p>
                <h2 className="tt-section-title">Archived weekly timetable</h2>
              </div>
              <div className="tt-days">
                {DAYS.map((d, i) => {
                  const dayNum = i + 1;
                  const isSelected = selectedDay === dayNum;
                  return (
                    <section
                      key={d}
                      className="tt-day"
                      data-selected-day={isSelected ? "true" : undefined}
                    >
                      <div className="tt-day-header">
                        <h3 className="font-semibold">{d}</h3>
                        {isSelected && <span className="tt-day-badge tt-day-badge-selected">Selected</span>}
                      </div>
                      {entries.filter((e) => e.day === dayNum).length === 0 ? (
                        <p className="tt-empty-day">No classes</p>
                      ) : (
                        <ul className="tt-class-list">
                          {entries
                            .filter((e) => e.day === dayNum)
                            .map((e) => {
                              const tag = sessionTag(e.subject_id, e.start_period, e.end_period);
                              return (
                                <li
                                  key={e.start_period}
                                  className={"tt-class" + (tag?.lab ? " tt-lab" : "")}
                                >
                                  <span className="tt-class-title">
                                    <strong className="tt-period">{range(e.start_period, e.end_period)}</strong>{" "}
                                    <span className="tt-class-subject">
                                      <span>{subjectName(e.subject_id)}</span>
                                    </span>
                                  </span>
                                  {subjectCode(e.subject_id) && (
                                    <small className="tt-subject-code">{subjectCode(e.subject_id)}</small>
                                  )}
                                  <div className="tt-class-meta">
                                    <span className="tt-class-time">
                                      {timeLabel(e.start_period, e.end_period)}
                                    </span>
                                    {tag && (
                                      <span className={"tt-session-pill" + (tag.lab ? " tt-session-lab" : "")}>
                                        {tag.label}
                                      </span>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>
            </section>
          ) : (
            <WeeklyEditor
              key={viewing.id + ":" + ids.join(",")}
              semesterId={viewing.id}
              initial={entries}
              expectedIds={ids}
              subjects={eligible}
              date={date}
              timings={timings}
              todayDay={todayDay}
              selectedDay={selectedDay}
            />
          )}
        </TimetableSlot>

        <TimetableSlot mode="timings" readonly={readonly}>
          <section id="tt-period-timings" className={panel + " tt-timings-panel"}>
            <div className="tt-section-heading">
              <div>
                <p className="tt-eyebrow">Saved schedule details</p>
                <h2 className="tt-section-title">Optional period timings</h2>
              </div>
              <span className="tt-count-pill">
                {configuredTimings} / {PERIODS.length} set
              </span>
            </div>
            <p className="tt-panel-description">
              Leave both fields blank for an unspecified period. Times are local (India). Periods must be in order without overlap.
            </p>
            {readonly ? (
              <ul className="tt-timings-readonly">
                {PERIODS.map((p) => (
                  <li key={p} className="tt-timing-row">
                    <strong>Period {p}</strong>
                    <span>{timings[p] ? timings[p].start + "–" + timings[p].end : "Not specified"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <TimetableTimingsForm
                action={saveTimings}
                key={JSON.stringify(viewing.period_timings)}
                className="space-y-3"
              >
                {context}
                <input type="hidden" name="expected_timings" value={JSON.stringify(viewing.period_timings)} />
                <div className="tt-timings-grid">
                  {PERIODS.map((p) => (
                    <fieldset key={p} className="tt-timing-card">
                      <legend className="font-medium">Period {p}</legend>
                      <div className="grid min-w-0 grid-cols-2 gap-2">
                        <label>
                          Start
                          <input
                            type="time"
                            aria-label={"Period " + p + " start"}
                            name={"start_" + p}
                            defaultValue={timings[p]?.start ?? ""}
                            className={field}
                          />
                        </label>
                        <label>
                          End
                          <input
                            type="time"
                            aria-label={"Period " + p + " end"}
                            name={"end_" + p}
                            defaultValue={timings[p]?.end ?? ""}
                            className={field}
                          />
                        </label>
                      </div>
                    </fieldset>
                  ))}
                </div>
                <WorkspaceSubmitButton className={button + " tt-primary"} pendingLabel="Saving timings…">Save period timings</WorkspaceSubmitButton>
              </TimetableTimingsForm>
            )}
          </section>
        </TimetableSlot>
      </TimetableViewProvider>
    </main>
  );
}

export default function TimetablePage({ searchParams }: { searchParams: Params }) {
  return (
    <TimetableContent searchParams={searchParams} />
  );
}
