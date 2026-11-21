"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import {
  calculateAttendanceProjection,
  calculateAttendanceSummary,
  getValidAttendanceSessions,
  isDuplicateAttendanceSession,
  isValidAttendanceDate,
} from "@/lib/attendance/calculations";
import type {
  AttendanceCounts,
  AttendanceSessionRecord,
  AttendanceStatus,
  AttendanceTargetProjection,
} from "@/lib/attendance/model";
import type { DemoSubject } from "@/lib/demo/dashboard-data";
import { useAppPreferences } from "@/components/app/app-preferences";

const illustrativeTargetDefault = 75;
const remainingSessionsDefault = 5;

interface AttendanceDashboardProps {
  subjects: readonly DemoSubject[];
  academicContextId: string;
}

interface EntryErrors {
  subjectId?: string;
  sessionDate?: string;
  status?: string;
}

function percentageLabel(value: number | null) {
  return value === null ? "—" : `${value.toFixed(1)}%`;
}

function parseNumber(value: string) {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function targetStatus(projection: AttendanceTargetProjection | null) {
  if (!projection) {
    return { label: "Target unavailable", variant: "neutral" as const };
  }
  if (projection.targetAchieved === null) {
    return { label: "No sessions to assess", variant: "neutral" as const };
  }
  if (projection.targetAchieved) {
    return { label: "Illustrative target reached", variant: "success" as const };
  }
  return { label: "Below illustrative target", variant: "warning" as const };
}

function AttendanceSummaryCard({ summary }: { summary: AttendanceCounts }) {
  return (
    <section aria-labelledby="overall-attendance-title">
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div>
            <h2
              id="overall-attendance-title"
              className="text-lg font-semibold text-brand-navy"
            >
              Overall attendance
            </h2>
            <p className="mt-1 text-sm text-muted">
              Calculated from valid demonstration and session-entry records.
            </p>
          </div>
          <Badge variant="info">Illustrative data</Badge>
        </CardHeader>
        <CardContent className="grid gap-5 p-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:items-center sm:p-5">
          <div>
            <p className="text-sm font-medium text-muted">
              Attendance percentage
            </p>
            <p className="mt-2 text-4xl font-semibold tracking-tight text-brand-navy sm:text-5xl">
              {percentageLabel(summary.attendancePercentage)}
            </p>
            <p className="mt-1 text-sm text-muted">
              of {summary.conductedSessions} conducted sessions
            </p>
          </div>
          <div>
            <progress
              aria-label="Overall illustrative attendance percentage"
              className="h-3 w-full accent-brand-indigo"
              value={summary.attendancePercentage ?? 0}
              max={100}
            >
              {summary.attendancePercentage ?? 0}%
            </progress>
            <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {[
                ["Conducted sessions", summary.conductedSessions],
                ["Present", summary.presentSessions],
                ["Absent", summary.absentSessions],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 rounded-[var(--radius-button)] bg-surface-muted p-3"
                >
                  <dt className="mt-1 break-words text-xs leading-5 text-muted">
                    {label}
                  </dt>
                  <dd className="text-xl font-semibold tabular-nums text-brand-navy">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

function TargetProjection({
  counts,
  targetDraft,
  remainingDraft,
  onTargetChange,
  onRemainingChange,
}: {
  counts: AttendanceCounts;
  targetDraft: string;
  remainingDraft: string;
  onTargetChange: (value: string) => void;
  onRemainingChange: (value: string) => void;
}) {
  const targetPercentage = parseNumber(targetDraft);
  const remainingSessions = parseNumber(remainingDraft);
  const targetInputIsValid =
    targetPercentage !== null &&
    targetPercentage >= 0 &&
    targetPercentage <= 100;
  const remainingInputIsValid =
    remainingSessions !== null &&
    Number.isSafeInteger(remainingSessions) &&
    remainingSessions >= 0;
  const projection =
    targetInputIsValid && remainingInputIsValid
      ? calculateAttendanceProjection(
          counts,
          targetPercentage,
          remainingSessions,
        )
      : null;
  const assessment =
    targetInputIsValid
      ? calculateAttendanceProjection(counts, targetPercentage, 0)
      : null;
  const status = targetStatus(assessment);

  return (
    <section aria-labelledby="attendance-target-title">
      <Card>
        <CardHeader className="p-4 sm:p-5">
          <h2
            id="attendance-target-title"
            className="text-lg font-semibold text-brand-navy"
          >
            Attendance target and projection
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">
            The target is illustrative and configurable, not a confirmed KTU
            requirement or an examination eligibility measure. Verify any
            official requirement against the applicable scheme, regulation,
            and academic context.
          </p>
        </CardHeader>
        <CardContent className="space-y-5 p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <label
                htmlFor="attendance-target"
                className="mb-1.5 block text-sm font-medium text-brand-navy"
              >
                Illustrative target (%)
              </label>
              <input
                id="attendance-target"
                type="number"
                min="0"
                max="100"
                step="0.1"
                inputMode="decimal"
                value={targetDraft}
                onChange={(event) => onTargetChange(event.target.value)}
                aria-describedby="attendance-target-help"
                aria-invalid={!targetInputIsValid}
                className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              />
              <p
                id="attendance-target-help"
                className="mt-1.5 text-xs leading-5 text-muted"
              >
                Choose a value from 0 to 100. This is not an official rule.
              </p>
            </div>
            <div className="min-w-0">
              <label
                htmlFor="remaining-sessions"
                className="mb-1.5 block text-sm font-medium text-brand-navy"
              >
                Hypothetical remaining sessions
              </label>
              <input
                id="remaining-sessions"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={remainingDraft}
                onChange={(event) => onRemainingChange(event.target.value)}
                aria-describedby="remaining-sessions-help"
                aria-invalid={!remainingInputIsValid}
                className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              />
              <p
                id="remaining-sessions-help"
                className="mt-1.5 text-xs leading-5 text-muted"
              >
                A projection assumes every hypothetical session is present.
              </p>
            </div>
          </div>
          {!targetInputIsValid || !remainingInputIsValid ? (
            <p role="status" className="text-sm text-danger">
              Enter a target from 0 to 100 and a whole number of remaining
              sessions greater than or equal to zero.
            </p>
          ) : null}
          <div
            aria-live="polite"
            className="rounded-[var(--radius-card)] border border-border bg-surface-muted p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold text-brand-navy">
                Current-record projection
              </h3>
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-xs font-medium text-muted">Current</dt>
                <dd className="mt-1 text-sm font-semibold text-brand-navy">
                  {percentageLabel(counts.attendancePercentage)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">Target</dt>
                <dd className="mt-1 text-sm font-semibold text-brand-navy">
                  {targetInputIsValid
                    ? `${targetPercentage.toFixed(1)}%`
                    : "Unavailable"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">
                  Additional present sessions
                </dt>
                <dd className="mt-1 text-sm font-semibold text-brand-navy">
                  {assessment?.requiredAdditionalPresentSessions === null ||
                  assessment?.requiredAdditionalPresentSessions === undefined
                    ? assessment?.canReachTarget === false
                      ? "Not achievable by adding presents"
                      : "Not applicable"
                    : assessment.requiredAdditionalPresentSessions}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">
                  If all remaining sessions are present
                </dt>
                <dd className="mt-1 text-sm font-semibold text-brand-navy">
                  {percentageLabel(
                    projection?.projectedAttendancePercentage ?? null,
                  )}
                </dd>
              </div>
            </dl>
            {assessment?.canReachTarget === false ? (
              <p className="mt-4 text-sm leading-6 text-muted">
                With recorded absences unchanged, adding present sessions
                cannot reach this target.
              </p>
            ) : null}
            {counts.conductedSessions === 0 &&
            remainingInputIsValid &&
            remainingSessions > 0 ? (
              <p className="mt-4 text-sm leading-6 text-muted">
                No current sessions are recorded; this projection uses only
                the hypothetical sessions.
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

function AttendanceAttention({
  subjects,
  countsBySubject,
  targetPercentage,
}: {
  subjects: readonly DemoSubject[];
  countsBySubject: Record<string, AttendanceCounts>;
  targetPercentage: number | null;
}) {
  const attentionSubjects =
    targetPercentage === null
      ? []
      : subjects.filter((subject) => {
          const subjectCounts = countsBySubject[subject.id];
          return (
            subjectCounts.conductedSessions > 0 &&
            calculateAttendanceProjection(subjectCounts, targetPercentage, 0)
              ?.targetAchieved === false
          );
        });

  return (
    <section aria-labelledby="attendance-attention-title">
      <Card>
        <CardHeader className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="attendance-attention-title"
              className="text-lg font-semibold text-brand-navy"
            >
              Attendance attention
            </h2>
            <Badge variant="neutral">Informational only</Badge>
          </div>
          <p className="mt-1 text-sm leading-6 text-muted">
            Subjects below the selected illustrative target. This does not
            determine examination eligibility.
          </p>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          {targetPercentage === null ? (
            <p className="text-sm leading-6 text-muted">
              Enter a valid target from 0 to 100 to compare recorded sessions.
            </p>
          ) : attentionSubjects.length > 0 ? (
            <ul className="space-y-3">
              {attentionSubjects.map((subject) => {
                const subjectCounts = countsBySubject[subject.id];
                const projection = calculateAttendanceProjection(
                  subjectCounts,
                  targetPercentage,
                  0,
                );
                return (
                  <li
                    key={subject.id}
                    className="flex min-w-0 flex-col gap-2 rounded-[var(--radius-button)] border border-border bg-surface p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="break-words font-medium text-brand-navy">
                        {subject.name}
                      </p>
                      <p className="mt-1 break-all font-mono text-xs text-muted">
                        {subject.identifier} · sample subject
                      </p>
                    </div>
                    <div className="shrink-0 text-sm sm:text-right">
                      <p className="font-semibold text-brand-navy">
                        {percentageLabel(subjectCounts.attendancePercentage)}
                      </p>
                      <p className="mt-1 text-muted">
                        {projection?.requiredAdditionalPresentSessions !==
                        null &&
                        projection?.requiredAdditionalPresentSessions !==
                          undefined
                          ? `${projection.requiredAdditionalPresentSessions} additional present session(s), assuming each is present`
                          : "Target cannot be reached by adding present sessions"}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p role="status" className="text-sm leading-6 text-muted">
              {subjects.some(
                (subject) => countsBySubject[subject.id].conductedSessions > 0,
              )
                ? "No recorded subjects are below this illustrative target."
                : "No recorded subject sessions are available to compare."}
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

function SubjectAttendanceList({
  subjects,
  countsBySubject,
  targetPercentage,
}: {
  subjects: readonly DemoSubject[];
  countsBySubject: Record<string, AttendanceCounts>;
  targetPercentage: number | null;
}) {
  return (
    <section aria-labelledby="subject-attendance-title">
      <div className="mb-4">
        <h2
          id="subject-attendance-title"
          className="text-xl font-semibold text-brand-navy sm:text-2xl"
        >
          Subject-wise attendance
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          Sample subjects and session counts from the illustrative dataset.
        </p>
      </div>
      {subjects.length === 0 ? (
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-sm leading-6 text-muted">
              No demonstration subjects are available. Subject catalogue
              records are not created by this attendance preview.
            </p>
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          {subjects.map((subject) => {
            const counts = countsBySubject[subject.id];
            const projection =
              targetPercentage === null
                ? null
                : calculateAttendanceProjection(counts, targetPercentage, 0);
            const status = targetStatus(projection);

            return (
              <li key={subject.id}>
                <Card className="h-full">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="break-words font-semibold text-brand-navy">
                          {subject.name}
                        </h3>
                        <p className="mt-1 break-all font-mono text-xs text-muted">
                          {subject.identifier} · sample
                        </p>
                      </div>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </div>
                    <p className="mt-5 text-3xl font-semibold tabular-nums text-brand-navy">
                      {percentageLabel(counts.attendancePercentage)}
                    </p>
                    <progress
                      aria-label={`${subject.name} illustrative attendance percentage`}
                      className="mt-3 h-2 w-full accent-brand-indigo"
                      value={counts.attendancePercentage ?? 0}
                      max={100}
                    >
                      {counts.attendancePercentage ?? 0}%
                    </progress>
                    <dl className="mt-4 grid grid-cols-3 gap-2">
                      {[
                        ["Present", counts.presentSessions],
                        ["Absent", counts.absentSessions],
                        ["Conducted", counts.conductedSessions],
                      ].map(([label, value]) => (
                        <div
                          key={label}
                          className="min-w-0 rounded-[var(--radius-button)] bg-surface-muted p-2.5"
                        >
                          <dt className="mt-1 break-words text-xs text-muted">
                            {label}
                          </dt>
                          <dd className="text-base font-semibold tabular-nums text-brand-navy">
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function AttendanceEntryForm({
  subjects,
  sessions,
  academicContextId,
  onAddSession,
}: {
  subjects: readonly DemoSubject[];
  sessions: readonly AttendanceSessionRecord[];
  academicContextId: string;
  onAddSession: (session: AttendanceSessionRecord) => void;
}) {
  const [subjectId, setSubjectId] = useState("");
  const [sessionDate, setSessionDate] = useState("");
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<EntryErrors>({});
  const [confirmation, setConfirmation] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: EntryErrors = {};
    const selectedStatus: AttendanceStatus | null =
      status === "present" || status === "absent" ? status : null;

    if (!subjects.some((subject) => subject.id === subjectId)) {
      nextErrors.subjectId = "Select an available sample subject.";
    }
    if (!isValidAttendanceDate(sessionDate)) {
      nextErrors.sessionDate = "Enter a valid session date.";
    } else if (
      isDuplicateAttendanceSession(sessions, subjectId, sessionDate)
    ) {
      nextErrors.sessionDate =
        "A session for this subject and date already exists. Multiple sessions per subject per date are not supported.";
    }
    if (selectedStatus === null) {
      nextErrors.status = "Choose present or absent.";
    }

    setErrors(nextErrors);
    setConfirmation("");
    if (
      Object.keys(nextErrors).length > 0 ||
      selectedStatus === null ||
      !isValidAttendanceDate(sessionDate)
    ) {
      return;
    }

    const session: AttendanceSessionRecord = {
      id: crypto.randomUUID(),
      subjectId,
      sessionDate,
      status: selectedStatus,
      origin: "local-entry",
      verificationStatus: "unverified",
      academicContextId,
    };
    onAddSession(session);
    setConfirmation(
      "Session added to this page's temporary demonstration state. It is not saved permanently.",
    );
    setSessionDate("");
    setStatus("");
  }

  if (subjects.length === 0) {
    return (
      <section aria-labelledby="add-attendance-title">
        <Card>
          <CardHeader className="p-4 sm:p-5">
            <h2
              id="add-attendance-title"
              className="text-lg font-semibold text-brand-navy"
            >
              Add an attendance session
            </h2>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            <p className="text-sm leading-6 text-muted">
              Session entry is unavailable because there are no demonstration
              subjects. No catalogue records are fabricated.
            </p>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section aria-labelledby="add-attendance-title">
      <Card>
        <CardHeader className="p-4 sm:p-5">
          <h2
            id="add-attendance-title"
            className="text-lg font-semibold text-brand-navy"
          >
            Add an attendance session
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Entries update this page only. They are not saved permanently or
            synchronized with KTU.
          </p>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          <form
            noValidate
            onSubmit={handleSubmit}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div className="min-w-0">
              <label
                htmlFor="attendance-subject"
                className="mb-1.5 block text-sm font-medium text-brand-navy"
              >
                Sample subject
              </label>
              <select
                id="attendance-subject"
                required
                value={subjectId}
                onChange={(event) => {
                  setSubjectId(event.target.value);
                  setErrors((current) => ({ ...current, subjectId: undefined }));
                  setConfirmation("");
                }}
                aria-invalid={Boolean(errors.subjectId)}
                aria-describedby={
                  errors.subjectId ? "attendance-subject-error" : undefined
                }
                className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <option value="">Select a subject</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name} · {subject.identifier} (sample)
                  </option>
                ))}
              </select>
              {errors.subjectId ? (
                <p
                  id="attendance-subject-error"
                  role="alert"
                  className="mt-1.5 text-sm text-danger"
                >
                  {errors.subjectId}
                </p>
              ) : null}
            </div>
            <div className="min-w-0">
              <label
                htmlFor="attendance-session-date"
                className="mb-1.5 block text-sm font-medium text-brand-navy"
              >
                Session date
              </label>
              <input
                id="attendance-session-date"
                type="date"
                required
                value={sessionDate}
                onChange={(event) => {
                  setSessionDate(event.target.value);
                  setErrors((current) => ({
                    ...current,
                    sessionDate: undefined,
                  }));
                  setConfirmation("");
                }}
                aria-invalid={Boolean(errors.sessionDate)}
                aria-describedby={
                  errors.sessionDate ? "attendance-date-error" : undefined
                }
                className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              />
              {errors.sessionDate ? (
                <p
                  id="attendance-date-error"
                  role="alert"
                  className="mt-1.5 text-sm text-danger"
                >
                  {errors.sessionDate}
                </p>
              ) : null}
            </div>
            <fieldset
              aria-describedby={errors.status ? "attendance-status-error" : undefined}
              className="min-w-0 sm:col-span-2"
            >
              <legend className="text-sm font-medium text-brand-navy">
                Attendance status
              </legend>
              <div className="mt-2 flex flex-wrap gap-3">
                {(["present", "absent"] as const).map((option) => (
                  <label
                    key={option}
                    className="inline-flex min-h-11 min-w-28 cursor-pointer items-center gap-2 rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm capitalize text-brand-navy focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]"
                  >
                    <input
                      type="radio"
                      name="attendance-status"
                      value={option}
                      required
                      checked={status === option}
                      onChange={(event) => {
                        setStatus(event.target.value);
                        setErrors((current) => ({
                          ...current,
                          status: undefined,
                        }));
                        setConfirmation("");
                      }}
                    />
                    {option}
                  </label>
                ))}
              </div>
              {errors.status ? (
                <p
                  id="attendance-status-error"
                  role="alert"
                  className="mt-1.5 text-sm text-danger"
                >
                  {errors.status}
                </p>
              ) : null}
            </fieldset>
            <div className="flex flex-col items-start gap-3 sm:col-span-2">
              <Button
                type="submit"
                className="min-h-11 motion-reduce:transition-none"
              >
                Add session
              </Button>
              {confirmation ? (
                <p role="status" className="text-sm leading-6 text-brand-navy">
                  {confirmation}
                </p>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}

function AttendanceHistory({
  sessions,
  subjects,
}: {
  sessions: readonly AttendanceSessionRecord[];
  subjects: readonly DemoSubject[];
}) {
  const subjectNames = new Map(
    subjects.map((subject) => [subject.id, subject.name]),
  );
  const orderedSessions = [...sessions].sort(
    (first, second) =>
      second.sessionDate.localeCompare(first.sessionDate) ||
      second.id.localeCompare(first.id),
  );

  return (
    <section aria-labelledby="attendance-history-title">
      <Card>
        <CardHeader className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="attendance-history-title"
              className="text-lg font-semibold text-brand-navy"
            >
              Attendance history
            </h2>
            <Badge variant="neutral">Newest first</Badge>
          </div>
          <p className="mt-1 text-sm leading-6 text-muted">
            Illustrative records and unsaved session entries.
          </p>
        </CardHeader>
        {orderedSessions.length > 0 ? (
          <ol className="divide-y divide-border px-4 sm:px-5">
            {orderedSessions.map((session) => (
              <li
                key={session.id}
                className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium text-brand-navy">
                    {subjectNames.get(session.subjectId) ?? "Subject unavailable"}
                  </p>
                  <time
                    dateTime={session.sessionDate}
                    className="mt-1 block text-xs text-muted"
                  >
                    {new Date(
                      `${session.sessionDate}T00:00:00.000Z`,
                    ).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC",
                    })}
                  </time>
                  <p className="mt-1 text-xs text-muted">
                    {session.origin === "local-entry"
                      ? "Temporary, unverified entry"
                      : "Illustrative sample record"}
                  </p>
                </div>
                <Badge
                  variant={session.status === "present" ? "success" : "warning"}
                >
                  {session.status === "present" ? "Present" : "Absent"}
                </Badge>
              </li>
            ))}
          </ol>
        ) : (
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            <p role="status" className="text-sm leading-6 text-muted">
              No valid attendance sessions are available yet.
            </p>
          </CardContent>
        )}
      </Card>
    </section>
  );
}

export function AttendanceDashboard({
  subjects,
  academicContextId,
}: AttendanceDashboardProps) {
  const { attendanceSessions, updateAttendanceSessions } =
    useAppPreferences();
  const sessions = attendanceSessions;
  const [targetDraft, setTargetDraft] = useState(
    String(illustrativeTargetDefault),
  );
  const [remainingDraft, setRemainingDraft] = useState(
    String(remainingSessionsDefault),
  );
  const subjectIds = useMemo(
    () => subjects.map((subject) => subject.id),
    [subjects],
  );
  const validSessions = useMemo(
    () => getValidAttendanceSessions(sessions, subjectIds),
    [sessions, subjectIds],
  );
  const summary = useMemo(
    () => calculateAttendanceSummary(sessions, subjectIds),
    [sessions, subjectIds],
  );
  const targetNumber = parseNumber(targetDraft);
  const targetPercentage =
    targetNumber !== null && targetNumber >= 0 && targetNumber <= 100
      ? targetNumber
      : null;

  function addSession(session: AttendanceSessionRecord) {
    updateAttendanceSessions((current) => [session, ...current]);
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Attendance"
        description="Review sample attendance activity, add temporary session entries, and explore illustrative projections."
      />
      <aside
        aria-label="Attendance demonstration data notice"
        className="rounded-[var(--radius-card)] border border-brand-indigo/20 bg-brand-indigo/5 p-4 sm:p-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
          <Badge variant="info">Demonstration data</Badge>
          <p className="max-w-3xl text-sm leading-6 text-muted">
            Subjects and sessions are illustrative examples, not real KTU
            catalogue records or a student&apos;s academic history. New entries
            remain in this page&apos;s temporary state and are not saved or
            synchronized.
          </p>
        </div>
      </aside>
      {summary.invalidRecordCount > 0 ||
      summary.missingSubjectReferenceCount > 0 ? (
        <p role="status" className="text-sm leading-6 text-warning">
          {summary.invalidRecordCount} invalid or incomplete record(s) and{" "}
          {summary.missingSubjectReferenceCount} record(s) with unknown subject
          references are excluded from calculations.
        </p>
      ) : null}
      <AttendanceSummaryCard summary={summary} />
      <TargetProjection
        counts={summary}
        targetDraft={targetDraft}
        remainingDraft={remainingDraft}
        onTargetChange={setTargetDraft}
        onRemainingChange={setRemainingDraft}
      />
      <AttendanceAttention
        subjects={subjects}
        countsBySubject={summary.subjects}
        targetPercentage={targetPercentage}
      />
      <SubjectAttendanceList
        subjects={subjects}
        countsBySubject={summary.subjects}
        targetPercentage={targetPercentage}
      />
      <AttendanceEntryForm
        subjects={subjects}
        sessions={sessions}
        academicContextId={academicContextId}
        onAddSession={addSession}
      />
      <AttendanceHistory sessions={validSessions} subjects={subjects} />
    </div>
  );
}
