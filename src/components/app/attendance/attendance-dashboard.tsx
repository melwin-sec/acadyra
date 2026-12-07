"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import type {
  AttendanceApiStatus,
  AttendanceCounts,
  AttendanceDataResponse,
  AttendanceErrorResponse,
  AttendanceListResponse,
  AttendanceRecordView,
  AttendanceSubjectCatalogResponse,
  AttendanceSubjectOption,
  AttendanceSummary,
} from "@/lib/attendance/api-contract";
import {
  formatAttendanceDate,
  localToday,
} from "@/lib/attendance/attendance-date";

interface ApiData {
  subjects: AttendanceSubjectOption[];
  semesters: number[];
  records: AttendanceRecordView[];
  summary: AttendanceSummary;
  nextCursor: string | null;
}

export interface AttendanceFilters {
  semester: string;
  subjectEnrollmentId: string;
  from: string;
  to: string;
}

const emptyFilters: AttendanceFilters = {
  semester: "",
  subjectEnrollmentId: "",
  from: "",
  to: "",
};

function filtersQuery(
  filters: AttendanceFilters,
  includeLimit = true,
): string {
  const params = new URLSearchParams();
  if (filters.semester) params.set("semester", filters.semester);
  if (filters.subjectEnrollmentId) {
    params.set("subjectEnrollmentId", filters.subjectEnrollmentId);
  }
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (includeLimit) params.set("limit", "100");
  return params.toString();
}

interface EntryErrors {
  subjectEnrollmentId?: string;
  sessionDate?: string;
  startTime?: string;
  endTime?: string;
  status?: string;
}

const emptySummary: AttendanceSummary = {
  overall: {
    totalRecordedClasses: 0,
    attendedClasses: 0,
    absentClasses: 0,
    otherStatuses: 0,
    attendancePercentage: null,
  },
  subjects: [],
};

function percentageLabel(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(1)}%`;
}

function statusLabel(status: AttendanceApiStatus): string {
  return status[0].toUpperCase() + status.slice(1);
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as AttendanceErrorResponse;
    return body.error?.message ?? "The attendance request failed.";
  } catch {
    return "The attendance request failed.";
  }
}

async function loadAttendance(
  filters: AttendanceFilters,
  signal?: AbortSignal,
): Promise<ApiData> {
  const subjectParams = new URLSearchParams();
  if (filters.semester) subjectParams.set("semester", filters.semester);
  const [subjectsResponse, recordsResponse, summaryResponse] =
    await Promise.all([
      fetch(`/api/v1/attendance/subjects?${subjectParams.toString()}`, {
        cache: "no-store",
        signal,
      }),
      fetch(`/api/v1/attendance?${filtersQuery(filters)}`, {
        cache: "no-store",
        signal,
      }),
      fetch(`/api/v1/attendance/summary?${filtersQuery(filters, false)}`, {
        cache: "no-store",
        signal,
      }),
    ]);

  for (const response of [
    subjectsResponse,
    recordsResponse,
    summaryResponse,
  ]) {
    if (!response.ok) throw new Error(await readError(response));
  }

  const subjects =
    (await subjectsResponse.json()) as AttendanceSubjectCatalogResponse;
  const records =
    (await recordsResponse.json()) as AttendanceListResponse<AttendanceRecordView>;
  const summary =
    (await summaryResponse.json()) as AttendanceDataResponse<AttendanceSummary>;

  return {
    subjects: subjects.data,
    semesters: subjects.meta.semesters,
    records: records.data,
    summary: summary.data,
    nextCursor: records.meta.nextCursor ?? null,
  };
}

function Counts({ counts }: { counts: AttendanceCounts }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {[
        ["Attended", counts.attendedClasses],
        ["Absent", counts.absentClasses],
        ["Other status", counts.otherStatuses],
        ["Recorded", counts.totalRecordedClasses],
      ].map(([label, value]) => (
        <div
          key={label}
          className="rounded-[var(--radius-button)] bg-surface-muted p-3"
        >
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums text-brand-navy">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function AttendanceFilterBar({
  subjects,
  semesters,
  filters,
  onChange,
}: {
  subjects: readonly AttendanceSubjectOption[];
  semesters: readonly number[];
  filters: AttendanceFilters;
  onChange: (filters: AttendanceFilters) => void;
}) {
  const active =
    filters.semester !== "" ||
    filters.subjectEnrollmentId !== "" ||
    filters.from !== "" ||
    filters.to !== "";

  return (
    <Card>
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="attendance-filter-semester"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              Semester
            </label>
            <select
              id="attendance-filter-semester"
              value={filters.semester}
              onChange={(event) =>
                onChange({
                  ...filters,
                  semester: event.target.value,
                  subjectEnrollmentId: "",
                })
              }
              className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground"
            >
              <option value="">Current semester</option>
              {semesters.map((semester) => (
                <option key={semester} value={String(semester)}>
                  Semester {semester}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-48 flex-1">
            <label
              htmlFor="attendance-filter-subject"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              Subject
            </label>
            <select
              id="attendance-filter-subject"
              value={filters.subjectEnrollmentId}
              onChange={(event) =>
                onChange({ ...filters, subjectEnrollmentId: event.target.value })
              }
              className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground"
            >
              <option value="">All subjects</option>
              {subjects.map((subject) => (
                <option
                  key={subject.subjectEnrollmentId}
                  value={subject.subjectEnrollmentId}
                >
                  {subject.subjectCode} · {subject.subjectName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="attendance-filter-from"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              From
            </label>
            <input
              id="attendance-filter-from"
              type="date"
              value={filters.from}
              onChange={(event) =>
                onChange({ ...filters, from: event.target.value })
              }
              className="min-h-11 rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground"
            />
          </div>
          <div>
            <label
              htmlFor="attendance-filter-to"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              To
            </label>
            <input
              id="attendance-filter-to"
              type="date"
              value={filters.to}
              onChange={(event) => onChange({ ...filters, to: event.target.value })}
              className="min-h-11 rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground"
            />
          </div>
          {active ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => onChange(emptyFilters)}
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function AttendanceSummaryCard({ summary }: { summary: AttendanceSummary }) {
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
              Calculated from saved class-session records only.
            </p>
          </div>
          <Badge variant="neutral">Recorded data</Badge>
        </CardHeader>
        <CardContent className="space-y-4 p-4 pt-0 sm:p-5 sm:pt-0">
          <div>
            <p className="text-sm font-medium text-muted">
              Attendance percentage
            </p>
            <p className="mt-1 text-4xl font-semibold tracking-tight text-brand-navy">
              {percentageLabel(summary.overall.attendancePercentage)}
            </p>
          </div>
          <Counts counts={summary.overall} />
        </CardContent>
      </Card>
    </section>
  );
}

function AttendanceEntryForm({
  subjects,
  busy,
  onCreate,
}: {
  subjects: readonly AttendanceSubjectOption[];
  busy: boolean;
  onCreate: (payload: {
    subjectEnrollmentId: string;
    sessionDate: string;
    startTime: string;
    endTime: string;
    status: "present" | "absent";
  }) => Promise<boolean>;
}) {
  const [subjectEnrollmentId, setSubjectEnrollmentId] = useState("");
  const [sessionDate, setSessionDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [status, setStatus] = useState<"present" | "absent" | "">("");
  const [errors, setErrors] = useState<EntryErrors>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: EntryErrors = {};
    if (!subjects.some((item) => item.subjectEnrollmentId === subjectEnrollmentId)) {
      nextErrors.subjectEnrollmentId = "Select one of your enrolled subjects.";
    }
    if (!sessionDate) nextErrors.sessionDate = "Enter the class date.";
    if (!startTime) nextErrors.startTime = "Enter the session start time.";
    if (!endTime) nextErrors.endTime = "Enter the session end time.";
    if (startTime && endTime && endTime <= startTime) {
      nextErrors.endTime = "End time must be after the start time.";
    }
    if (!status) nextErrors.status = "Choose present or absent.";

    setErrors(nextErrors);
    if (
      Object.keys(nextErrors).length > 0 ||
      !status ||
      !sessionDate ||
      !startTime ||
      !endTime
    ) {
      return;
    }

    const saved = await onCreate({
      subjectEnrollmentId,
      sessionDate,
      startTime,
      endTime,
      status,
    });
    if (!saved) return;
    setSessionDate("");
    setStartTime("");
    setEndTime("");
    setStatus("");
  }

  return (
    <section aria-labelledby="add-attendance-title">
      <Card>
        <CardHeader className="p-4 sm:p-5">
          <h2
            id="add-attendance-title"
            className="text-lg font-semibold text-brand-navy"
          >
            Record a class session
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Records are private to your account and remain unverified unless
            verified through an approved process.
          </p>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
          {subjects.length === 0 ? (
            <p role="status" className="text-sm leading-6 text-muted">
              No current enrolled subjects are available for attendance entry.
            </p>
          ) : (
            <form
              noValidate
              onSubmit={handleSubmit}
              className="grid gap-4 sm:grid-cols-2"
            >
              <div className="sm:col-span-2">
                <label
                  htmlFor="attendance-subject"
                  className="mb-1.5 block text-sm font-medium text-brand-navy"
                >
                  Enrolled subject
                </label>
                <select
                  id="attendance-subject"
                  required
                  value={subjectEnrollmentId}
                  onChange={(event) => {
                    setSubjectEnrollmentId(event.target.value);
                    setErrors((current) => ({
                      ...current,
                      subjectEnrollmentId: undefined,
                    }));
                  }}
                  aria-invalid={Boolean(errors.subjectEnrollmentId)}
                  className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                >
                  <option value="">Select a subject</option>
                  {subjects.map((subject) => (
                    <option
                      key={subject.subjectEnrollmentId}
                      value={subject.subjectEnrollmentId}
                    >
                      {subject.subjectCode} · {subject.subjectName} ·{" "}
                      {subject.academicTermName}
                      {subject.semester === null
                        ? ""
                        : ` · Semester ${subject.semester}`}
                      {subject.section ? ` · Section ${subject.section}` : ""}
                    </option>
                  ))}
                </select>
                {errors.subjectEnrollmentId ? (
                  <p role="alert" className="mt-1.5 text-sm text-danger">
                    {errors.subjectEnrollmentId}
                  </p>
                ) : null}
              </div>
              <div>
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
                  max={localToday()}
                  value={sessionDate}
                  onChange={(event) => setSessionDate(event.target.value)}
                  aria-invalid={Boolean(errors.sessionDate)}
                  className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                />
                {errors.sessionDate ? (
                  <p role="alert" className="mt-1.5 text-sm text-danger">
                    {errors.sessionDate}
                  </p>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="attendance-start-time"
                    className="mb-1.5 block text-sm font-medium text-brand-navy"
                  >
                    Starts
                  </label>
                  <input
                    id="attendance-start-time"
                    type="time"
                    required
                    value={startTime}
                    onChange={(event) => setStartTime(event.target.value)}
                    aria-invalid={Boolean(errors.startTime)}
                    className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="attendance-end-time"
                    className="mb-1.5 block text-sm font-medium text-brand-navy"
                  >
                    Ends
                  </label>
                  <input
                    id="attendance-end-time"
                    type="time"
                    required
                    value={endTime}
                    onChange={(event) => setEndTime(event.target.value)}
                    aria-invalid={Boolean(errors.endTime)}
                    className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                </div>
                {errors.startTime || errors.endTime ? (
                  <p role="alert" className="col-span-2 text-sm text-danger">
                    {errors.startTime ?? errors.endTime}
                  </p>
                ) : null}
              </div>
              <fieldset
                aria-describedby={errors.status ? "attendance-status-error" : undefined}
                className="sm:col-span-2"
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
                        checked={status === option}
                        onChange={() => setStatus(option)}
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
              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  disabled={busy}
                  className="min-h-11"
                >
                  {busy ? "Saving…" : "Save attendance"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

function SubjectAttendanceList({
  summary,
}: {
  summary: AttendanceSummary;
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
          Percentages use only recorded class sessions.
        </p>
      </div>
      {summary.subjects.length === 0 ? (
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p role="status" className="text-sm leading-6 text-muted">
              No enrolled subjects or recorded attendance are available yet.
            </p>
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          {summary.subjects.map((subject) => (
            <li key={subject.subjectEnrollmentId}>
              <Card className="h-full">
                <CardContent className="space-y-4 p-4 sm:p-5">
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold text-brand-navy">
                        {subject.subjectName}
                      </h3>
                      <p className="mt-1 break-all font-mono text-xs text-muted">
                        {subject.subjectCode} · {subject.academicTermName}
                        {subject.semester === null
                          ? ""
                          : ` · Semester ${subject.semester}`}
                      </p>
                    </div>
                    <Badge variant="neutral">
                      {subject.counts.totalRecordedClasses} recorded
                      {subject.active ? "" : " · dropped"}
                    </Badge>
                  </div>
                  <p className="text-3xl font-semibold tabular-nums text-brand-navy">
                    {percentageLabel(subject.counts.attendancePercentage)}
                  </p>
                  <progress
                    aria-label={`${subject.subjectName} recorded attendance`}
                    className="h-2 w-full accent-brand-indigo"
                    value={subject.counts.attendancePercentage ?? 0}
                    max={100}
                  >
                    {subject.counts.attendancePercentage ?? 0}%
                  </progress>
                  <Counts counts={subject.counts} />
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AttendanceHistory({
  records,
  nextCursor,
  loadingMore,
  onLoadMore,
  busyRecordId,
  onUpdate,
}: {
  records: readonly AttendanceRecordView[];
  nextCursor: string | null;
  loadingMore: boolean;
  onLoadMore: () => void;
  busyRecordId: string | null;
  onUpdate: (recordId: string, status: "present" | "absent") => Promise<void>;
}) {
  const [draftStatuses, setDraftStatuses] = useState<
    Record<string, "present" | "absent">
  >({});

  return (
    <section aria-labelledby="attendance-history-title">
      <Card>
        <CardHeader className="p-4 sm:p-5">
          <h2
            id="attendance-history-title"
            className="text-lg font-semibold text-brand-navy"
          >
            Attendance history
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Manually recorded sessions are unverified. Status corrections are
            retained in the audit history.
          </p>
        </CardHeader>
        {records.length > 0 ? (
          <ol className="divide-y divide-border px-4 sm:px-5">
            {records.map((record) => {
              const editable =
                record.status === "present" || record.status === "absent";
              const draft =
                draftStatuses[record.id] ??
                (editable ? record.status : "present");
              return (
                <li
                  key={record.id}
                  className="flex min-w-0 flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-brand-navy">
                      {record.subjectCode} · {record.subjectName}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {record.academicTermName} · {formatAttendanceDate(record.sessionDate)} ·{" "}
                      {record.startTime}–{record.endTime}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Verification: {record.verificationStatus}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        record.status === "present" ? "success" : "neutral"
                      }
                    >
                      {statusLabel(record.status)}
                    </Badge>
                    {editable ? (
                      <>
                        <select
                          aria-label={`Correct attendance status for ${record.subjectCode} on ${record.sessionDate}`}
                          value={draft}
                          onChange={(event) =>
                            setDraftStatuses((current) => {
                              const value = event.target.value;
                              if (value !== "present" && value !== "absent") {
                                return current;
                              }
                              return { ...current, [record.id]: value };
                            })
                          }
                          className="min-h-10 rounded-[var(--radius-button)] border border-border bg-surface px-2 text-sm text-foreground"
                        >
                          <option value="present">Present</option>
                          <option value="absent">Absent</option>
                        </select>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            busyRecordId === record.id ||
                            draft === record.status
                          }
                          onClick={() => void onUpdate(record.id, draft)}
                        >
                          Save correction
                        </Button>
                      </>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            <p role="status" className="text-sm leading-6 text-muted">
              No attendance sessions have been recorded yet.
            </p>
          </CardContent>
        )}
        {nextCursor ? (
          <CardContent className="pt-0">
            <Button
              type="button"
              variant="outline"
              disabled={loadingMore}
              onClick={onLoadMore}
            >
              {loadingMore ? "Loading…" : "Load older records"}
            </Button>
          </CardContent>
        ) : null}
      </Card>
    </section>
  );
}

export function AttendanceDashboard({
  pendingSelection = false,
}: {
  /** The current semester still has an unfilled required subject choice. */
  pendingSelection?: boolean;
} = {}) {
  const [data, setData] = useState<ApiData>({
    subjects: [],
    semesters: [],
    records: [],
    summary: emptySummary,
    nextCursor: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyRecordId, setBusyRecordId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeView, setActiveView] = useState<"mark" | "view">(
    pendingSelection ? "view" : "mark",
  );
  const [filters, setFilters] = useState<AttendanceFilters>(emptyFilters);

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      const next = await loadAttendance(filters, signal);
      setData(next);
    },
    [filters],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void loadAttendance(filters, controller.signal)
      .then((next) => {
        if (!active) return;
        setData(next);
        setError("");
      })
      .catch((reason: unknown) => {
        if (!active) return;
        if (reason instanceof Error && reason.name === "AbortError") return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Attendance could not be loaded.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [filters]);

  async function submit(
    path: string,
    init: RequestInit,
  ): Promise<void> {
    setError("");
    setSuccess("");
    const response = await fetch(path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
    if (!response.ok) throw new Error(await readError(response));
  }

  async function createRecord(payload: {
    subjectEnrollmentId: string;
    sessionDate: string;
    startTime: string;
    endTime: string;
    status: "present" | "absent";
  }): Promise<boolean> {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await submit("/api/v1/attendance", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setSuccess("Attendance saved.");
      try {
        await refresh();
      } catch {
        setError("Attendance was saved, but the page could not refresh.");
      }
      return true;
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Attendance could not be saved.",
      );
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function updateRecord(
    recordId: string,
    status: "present" | "absent",
  ) {
    setBusyRecordId(recordId);
    setError("");
    setSuccess("");
    try {
      await submit(`/api/v1/attendance/${recordId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setSuccess("Attendance correction saved.");
      try {
        await refresh();
      } catch {
        setError(
          "The attendance correction was saved, but the page could not refresh.",
        );
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Attendance correction could not be saved.",
      );
    } finally {
      setBusyRecordId(null);
    }
  }

  async function loadMoreRecords() {
    if (!data.nextCursor) return;
    setLoadingMore(true);
    setError("");
    try {
      const params = new URLSearchParams(filtersQuery(filters, false));
      params.set("limit", "100");
      params.set("cursor", data.nextCursor);
      const response = await fetch(`/api/v1/attendance?${params.toString()}`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error(await readError(response));
      const page =
        (await response.json()) as AttendanceListResponse<AttendanceRecordView>;
      setData((current) => ({
        ...current,
        records: [...current.records, ...page.data],
        nextCursor: page.meta.nextCursor ?? null,
      }));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Older attendance records could not be loaded.",
      );
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Attendance"
        description="Mark a class or review the attendance you have saved."
        actions={
          pendingSelection ? undefined : (
            <div
              role="group"
              aria-label="Attendance task"
              className="flex rounded-[var(--radius-button)] border border-border bg-surface p-1"
            >
              <Button
                type="button"
                variant={activeView === "mark" ? "primary" : "outline"}
                aria-pressed={activeView === "mark"}
                onClick={() => setActiveView("mark")}
              >
                Mark attendance
              </Button>
              <Button
                type="button"
                variant={activeView === "view" ? "primary" : "outline"}
                aria-pressed={activeView === "view"}
                onClick={() => setActiveView("view")}
              >
                View attendance
              </Button>
            </div>
          )
        }
      />
      {pendingSelection ? (
        <div
          role="status"
          className="rounded-[var(--radius-card)] border border-brand-indigo/30 bg-brand-indigo/5 p-4 text-sm leading-6 text-brand-navy"
        >
          <p className="font-medium">
            Finish your current semester subject choices to mark attendance.
          </p>
          <p className="mt-1 text-muted">
            Your saved attendance and earlier semesters are still available
            below.{" "}
            <Link
              href="/app/subjects"
              className="font-medium text-brand-indigo underline underline-offset-2"
            >
              Complete subject selection
            </Link>
          </p>
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="rounded-[var(--radius-card)] border border-danger/30 bg-danger/5 p-4 text-sm text-danger"
        >
          <p>{error}</p>
          <Button
            type="button"
            variant="outline"
            className="mt-3"
            onClick={() =>
              void refresh().catch((reason: unknown) =>
                setError(
                  reason instanceof Error
                    ? reason.message
                    : "Attendance could not be loaded.",
                ),
              )
            }
          >
            Retry
          </Button>
        </div>
      ) : null}
      {success ? (
        <p role="status" className="text-sm text-brand-navy">
          {success}
        </p>
      ) : null}
      {loading ? (
        <p role="status" className="text-sm text-muted">
          Loading your attendance…
        </p>
      ) : (
        <>
          {activeView === "mark" && !pendingSelection ? (
            <AttendanceEntryForm
              subjects={data.subjects.filter((subject) => subject.active)}
              busy={saving}
              onCreate={createRecord}
            />
          ) : (
            <>
              <AttendanceFilterBar
                subjects={data.subjects}
                semesters={data.semesters}
                filters={filters}
                onChange={setFilters}
              />
              <AttendanceSummaryCard summary={data.summary} />
              <SubjectAttendanceList summary={data.summary} />
              <AttendanceHistory
                records={data.records}
                nextCursor={data.nextCursor}
                loadingMore={loadingMore}
                onLoadMore={() => void loadMoreRecords()}
                busyRecordId={busyRecordId}
                onUpdate={updateRecord}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
