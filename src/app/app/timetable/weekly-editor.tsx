"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import { DAYS, PERIODS, overlaps, sortedEntries, type Entry, type Timings } from "@/lib/foundation-preview/timetable";
import { saveWeek } from "./actions";
import { useTimetableView } from "./timetable-shell";

const field = "tt-field";
const button = "tt-button";
type Subject = { id: string; name: string; code: string | null; type?: string };

function WeeklySaveControls({
  dirty,
  editing,
  emptyConfirmed,
  hasEntries,
  onDiscard,
}: {
  dirty: boolean;
  editing: boolean;
  emptyConfirmed: boolean;
  hasEntries: boolean;
  onDiscard: () => void;
}) {
  const { pending } = useFormStatus();
  return (
    <>
      <p className="tt-save-status" role="status" data-save-state={pending ? "pending" : dirty ? "draft" : "saved"}>
        {pending
          ? "Saving weekly timetable…"
          : dirty
            ? "Unsaved weekly changes. The daily schedule continues to use the saved version."
            : "Weekly schedule is saved."}
      </p>
      <div className="tt-save-actions">
        <button
          type="submit"
          className={button + " tt-primary"}
          disabled={!dirty || editing || (!hasEntries && !emptyConfirmed) || pending}
          aria-busy={pending}
        >
          {pending ? "Saving…" : "Save weekly timetable"}
        </button>
        <button
          type="button"
          className={button}
          disabled={(!dirty && !editing) || pending}
          onClick={onDiscard}
        >
          Discard draft
        </button>
      </div>
    </>
  );
}

export default function WeeklyEditor({
  semesterId,
  initial,
  expectedIds,
  subjects,
  date,
  timings,
  todayDay,
  selectedDay,
}: {
  semesterId: string;
  initial: Entry[];
  expectedIds: string[];
  subjects: Subject[];
  date: string;
  timings: Timings;
  todayDay?: number;
  selectedDay?: number;
}) {
  const { view, setWeekDirty } = useTimetableView();
  const isEditingView = view === "edit";
  const [entries, setEntries] = useState(initial);
  const [day, setDay] = useState(selectedDay ?? 1);
  const [start, setStart] = useState(1);
  const [end, setEnd] = useState(1);
  const [subject, setSubject] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [emptyConfirmed, setEmptyConfirmed] = useState(false);
  const submitLockRef = useRef(false);

  const candidate = { subject_id: subject, day, start_period: start, end_period: end };
  const conflict = entries.some((e, i) => i !== editing && overlaps(e, candidate));
  const dirty = JSON.stringify(entries) !== JSON.stringify(initial);
  const hasDraftWork = dirty || editing !== null;

  useEffect(() => {
    setWeekDirty(hasDraftWork);
  }, [hasDraftWork, setWeekDirty]);

  useEffect(() => {
    return () => setWeekDirty(false);
  }, [setWeekDirty]);

  useEffect(() => {
    submitLockRef.current = false;
  }, [semesterId, initial]);

  const subjectInfo = (id: string) => subjects.find((s) => s.id === id);

  const displaySubject = (id: string) => {
    const item = subjectInfo(id);
    return (
      <>
        <span>{item?.name ?? "Unavailable subject"}</span>
        {item?.code && <small className="tt-subject-code">{item.code}</small>}
      </>
    );
  };

  const sessionKind = (entry: Entry) => {
    const type = subjectInfo(entry.subject_id)?.type;
    if (type === "practical") return "Lab / Practical";
    if (type === "combined") return "Combined";
    if (entry.end_period > entry.start_period) return `${entry.end_period - entry.start_period + 1}-period block`;
    return null;
  };

  const timeLabel = (entry: Entry) =>
    timings[entry.start_period] && timings[entry.end_period]
      ? timings[entry.start_period].start + "–" + timings[entry.end_period].end
      : "Time not specified";

  function resetEdit() {
    setEditing(null);
    setSubject("");
    submitLockRef.current = false;
  }

  function apply() {
    if (!subject || conflict) return;
    setEntries((old) => sortedEntries([...old.filter((_, i) => i !== editing), candidate]));
    resetEdit();
    setEmptyConfirmed(false);
  }

  function handleSaveSubmit(event: FormEvent<HTMLFormElement>) {
    if (!dirty || editing !== null || (entries.length === 0 && !emptyConfirmed) || submitLockRef.current) {
      event.preventDefault();
      return;
    }
    submitLockRef.current = true;
  }

  return (
    <section aria-label={isEditingView ? "Weekly timetable editor" : "Saved weekly timetable"} className="tt-panel tt-weekly-panel space-y-4">
      <div className="tt-section-heading">
        <div>
          <p className="tt-eyebrow">Recurring schedule</p>
          <h2 className="tt-section-title">Weekly timetable</h2>
        </div>
        <span className="tt-count-pill">
          {(isEditingView ? entries : initial).length} {(isEditingView ? entries : initial).length === 1 ? "class" : "classes"}
        </span>
      </div>
      <p className="tt-panel-description">
        {isEditingView ? "This editor shows the recurring weekly schedule and its current draft. The effective daily schedule below continues to use the saved week and selected-date exceptions until changes are saved." : "Your saved recurring weekly schedule."}
      </p>
      <p className="tt-panel-description">
        Choose any day, including weekends. A class can span consecutive periods. Blank periods stay free; timings are shown only when they have been saved.
      </p>

      {(isEditingView ? entries : initial).length === 0 && (
        <div className="tt-setup-empty">
          <p className="tt-setup-empty-title">No recurring classes saved yet</p>
          <p className="tt-muted-copy">
            Timetable setup is optional. Add classes below whenever you are ready to plan your week and speed up daily attendance marking.
          </p>
        </div>
      )}

      <nav className="tt-day-links" aria-label="Jump to weekday">
        {DAYS.map((name, i) => {
          const dayNum = i + 1;
          const isToday = todayDay === dayNum;
          const isSelected = selectedDay === dayNum;
          return (
            <a
              key={name}
              aria-label={"Jump to " + name + " weekly schedule"}
              href={"#tt-day-" + i}
              data-today={isToday ? "true" : undefined}
              data-selected-day={isSelected ? "true" : undefined}
            >
              <span>{name.slice(0, 3)}</span>
              {isToday && <span className="tt-dot" aria-hidden="true" />}
            </a>
          );
        })}
      </nav>

      <div className="tt-days">
        {DAYS.map((name, i) => {
          const dayNum = i + 1;
          const isToday = todayDay === dayNum;
          const isSelected = selectedDay === dayNum;
          const dayEntries = (isEditingView ? entries : initial)
            .map((entry, index) => ({ entry, index }))
            .filter(({ entry }) => entry.day === dayNum);

          return (
            <section
              key={name}
              id={"tt-day-" + i}
              aria-label={name}
              className="tt-day"
              data-today={isToday ? "true" : undefined}
              data-selected-day={isSelected ? "true" : undefined}
            >
              <div className="tt-day-header">
                <h3 className="font-semibold">{name}</h3>
                <div className="tt-day-badges">
                  {isToday && <span className="tt-day-badge tt-day-badge-today">Today</span>}
                  {isSelected && !isToday && <span className="tt-day-badge tt-day-badge-selected">Selected</span>}
                </div>
              </div>
              {dayEntries.length === 0 ? (
                <p className="tt-empty-day">No classes</p>
              ) : (
                <ul className="tt-class-list">
                  {dayEntries.map(({ entry: e, index }) => {
                    const kind = sessionKind(e);
                    const isLab = subjectInfo(e.subject_id)?.type === "practical";
                    return (
                      <li key={e.start_period} className={"tt-class" + (isLab ? " tt-lab" : "")}>
                        <span className="tt-class-title">
                          <strong className="tt-period">
                            P{e.start_period}
                            {e.end_period !== e.start_period ? "–P" + e.end_period : ""}
                          </strong>{" "}
                          <span className="tt-class-subject">{displaySubject(e.subject_id)}</span>
                        </span>
                        <div className="tt-class-meta">
                          <span className="tt-class-time">{timeLabel(e)}</span>
                          {kind && (
                            <span className={"tt-session-pill" + (isLab ? " tt-session-lab" : "")}>
                              {kind}
                            </span>
                          )}
                        </div>
                        <div className="tt-class-actions" hidden={!isEditingView}>
                          <button
                            type="button"
                            className="tt-text-action"
                            onClick={() => {
                              setEditing(index);
                              setDay(e.day);
                              setStart(e.start_period);
                              setEnd(e.end_period);
                              setSubject(e.subject_id);
                              submitLockRef.current = false;
                            }}
                          >
                            Edit class
                          </button>
                          <button
                            type="button"
                            className="tt-text-action"
                            onClick={() => {
                              setEntries((old) => old.filter((_, j) => j !== index));
                              resetEdit();
                              setEmptyConfirmed(false);
                            }}
                          >
                            Remove class
                          </button>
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

      <div id="tt-editor-form" className="tt-edit-form space-y-3" hidden={!isEditingView}>
        <div className="tt-section-heading">
          <h3 className="font-semibold">{editing === null ? "Add a class" : "Edit selected class"}</h3>
          {editing !== null && <span className="tt-count-pill">Editing draft</span>}
        </div>
        <div className="tt-edit-grid">
          <label className="block">
            Day
            <select aria-label="Weekly day" className={field} value={day} onChange={(e) => setDay(Number(e.target.value))}>
              {DAYS.map((d, i) => (
                <option key={d} value={i + 1}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Subject
            <select aria-label="Weekly subject" className={field} value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.code ? " (" + s.code + ")" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Start period
            <select
              aria-label="Weekly start period"
              className={field}
              value={start}
              onChange={(e) => {
                const n = Number(e.target.value);
                setStart(n);
                setEnd((old) => Math.max(old, n));
              }}
            >
              {PERIODS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            End period
            <select aria-label="Weekly end period" className={field} value={end} onChange={(e) => setEnd(Number(e.target.value))}>
              {PERIODS.filter((p) => p >= start).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>
        {conflict && subject && (
          <p role="alert" className="tt-inline-alert">
            This class overlaps another class on the same day.
          </p>
        )}
        <div className="tt-edit-actions">
          <button type="button" className={button} disabled={!subject || conflict} onClick={apply}>
            {editing === null ? "Add class to draft" : "Apply class edit"}
          </button>
          {editing !== null && (
            <button type="button" className={button} onClick={resetEdit}>
              Cancel edit
            </button>
          )}
        </div>
      </div>

      <form action={saveWeek} onSubmit={handleSaveSubmit} className="tt-save-form space-y-3" hidden={!isEditingView}>
        <input type="hidden" name="semester_id" value={semesterId} />
        <input type="hidden" name="view_date" value={date} />
        <input type="hidden" name="entries" value={JSON.stringify(entries)} />
        <input type="hidden" name="expected_ids" value={JSON.stringify(expectedIds)} />
        {dirty && entries.length === 0 && (
          <label className="tt-confirmation flex gap-2">
            <input
              type="checkbox"
              name="confirm_empty"
              value="yes"
              checked={emptyConfirmed}
              onChange={(e) => setEmptyConfirmed(e.target.checked)}
            />
            Confirm removal of all recurring classes.
          </label>
        )}
        <WeeklySaveControls
          dirty={dirty}
          editing={editing !== null}
          emptyConfirmed={emptyConfirmed}
          hasEntries={entries.length > 0}
          onDiscard={() => {
            setEntries(initial);
            resetEdit();
            setEmptyConfirmed(false);
          }}
        />
      </form>
    </section>
  );
}
