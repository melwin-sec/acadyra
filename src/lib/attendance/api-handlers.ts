import type {
  AttendanceRecordView,
  AttendanceSubjectCatalogResponse,
  AttendanceSubjectOption,
  AttendanceSummary,
} from "./api-contract";
import {
  AttendanceBaselineOverlapError,
  AttendanceFutureDateError,
  AttendanceRecordNotFoundError,
  AttendanceSelectionPendingError,
  AttendanceSessionCancelledError,
  AttendanceSubjectNotFoundError,
  DuplicateAttendanceError,
} from "./api-errors";
import {
  isFutureAttendanceDate,
  isValidAttendanceDate,
} from "./attendance-date";
import { isSupportedSemester } from "@/lib/institution";

export interface AttendanceActor {
  userId: string;
  studentProfileId: string;
  /** The student's current semester, used as the default attendance view. */
  currentSemester: number | null;
}

export type AttendanceAuthentication =
  | { kind: "authenticated"; actor: AttendanceActor }
  | { kind: "unauthenticated" }
  | { kind: "student-profile-required" };

export interface AttendanceDateRange {
  from?: string;
  to?: string;
}

export interface AttendanceRecordFilters extends AttendanceDateRange {
  subjectEnrollmentId?: string;
  semester?: number;
  limit: number;
  cursor?: string;
}

export interface AttendanceSummaryFilters extends AttendanceDateRange {
  subjectEnrollmentId?: string;
  semester?: number;
}

export interface AttendanceSubjectCatalog {
  subjects: AttendanceSubjectOption[];
  semesters: number[];
}

export interface AttendanceRecordPage {
  records: AttendanceRecordView[];
  nextCursor: string | null;
}

export interface CreateAttendanceInput {
  subjectEnrollmentId: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  status: "present" | "absent" | "cancelled";
}

export interface AttendanceReader {
  listSubjects(
    actor: AttendanceActor,
    semester?: number,
  ): Promise<AttendanceSubjectCatalog>;
  listRecords(
    actor: AttendanceActor,
    filters: AttendanceRecordFilters,
  ): Promise<AttendanceRecordPage>;
  getSummary(
    actor: AttendanceActor,
    subjectEnrollmentId?: string,
    range?: AttendanceDateRange,
    semester?: number,
  ): Promise<AttendanceSummary>;
  createRecord(
    actor: AttendanceActor,
    input: CreateAttendanceInput,
  ): Promise<AttendanceRecordView>;
  createBulk?(actor: AttendanceActor, inputs: CreateAttendanceInput[]): Promise<AttendanceRecordView[]>;
  updateRecord(
    actor: AttendanceActor,
    recordId: string,
    status: "present" | "absent" | "cancelled",
  ): Promise<AttendanceRecordView>;
}

class AttendanceRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedCreateFields = new Set([
  "subjectEnrollmentId",
  "sessionDate",
  "startTime",
  "endTime",
  "status",
]);

function response(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function errorResponse(
  status: number,
  code: string,
  message: string,
): Response {
  return response({ error: { code, message } }, status);
}

function invalidQuery(message: string): AttendanceRequestError {
  return new AttendanceRequestError(400, "INVALID_QUERY", message);
}

function readQuery(request: Request): URLSearchParams {
  const search = new URL(request.url).searchParams;
  const allowed = new Set([
    "subjectEnrollmentId",
    "semester",
    "limit",
    "cursor",
    "from",
    "to",
  ]);

  for (const key of search.keys()) {
    if (!allowed.has(key) || search.getAll(key).length !== 1) {
      throw invalidQuery("The attendance query parameters are invalid.");
    }
  }

  return search;
}

function rejectQueryParameters(request: Request): void {
  if (new URL(request.url).searchParams.size > 0) {
    throw invalidQuery(
      "This attendance endpoint does not accept query parameters.",
    );
  }
}

function parseSemester(search: URLSearchParams): number | undefined {
  const raw = search.get("semester");
  if (raw === null) return undefined;
  if (!/^\d{1,2}$/u.test(raw)) {
    throw invalidQuery("The attendance query parameters are invalid.");
  }
  const semester = Number(raw);
  if (!isSupportedSemester(semester)) {
    throw invalidQuery("The attendance query parameters are invalid.");
  }
  return semester;
}

function parseRecordFilters(request: Request): AttendanceRecordFilters {
  const search = readQuery(request);
  const subjectEnrollmentId = search.get("subjectEnrollmentId") ?? undefined;
  const semester = parseSemester(search);
  const rawLimit = search.get("limit");
  const rawCursor = search.get("cursor") ?? undefined;
  const from = search.get("from") ?? undefined;
  const to = search.get("to") ?? undefined;
  const limit = rawLimit === null ? 50 : Number(rawLimit);

  if (
    (subjectEnrollmentId && !uuidPattern.test(subjectEnrollmentId)) ||
    (rawCursor && !uuidPattern.test(rawCursor)) ||
    (from && !isValidAttendanceDate(from)) ||
    (to && !isValidAttendanceDate(to)) ||
    (from && to && from > to) ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw invalidQuery("The attendance query parameters are invalid.");
  }

  return { subjectEnrollmentId, semester, from, to, limit, cursor: rawCursor };
}

function parseSummaryFilters(request: Request): AttendanceSummaryFilters {
  const search = readQuery(request);
  for (const key of search.keys()) {
    if (
      key !== "subjectEnrollmentId" &&
      key !== "semester" &&
      key !== "from" &&
      key !== "to"
    ) {
      throw invalidQuery(
        "The attendance summary query parameters are invalid.",
      );
    }
  }
  const subjectEnrollmentId = search.get("subjectEnrollmentId") ?? undefined;
  const semester = parseSemester(search);
  const from = search.get("from") ?? undefined;
  const to = search.get("to") ?? undefined;

  if (
    (subjectEnrollmentId && !uuidPattern.test(subjectEnrollmentId)) ||
    (from && !isValidAttendanceDate(from)) ||
    (to && !isValidAttendanceDate(to)) ||
    (from && to && from > to)
  ) {
    throw invalidQuery("The attendance summary query parameters are invalid.");
  }

  return { subjectEnrollmentId, semester, from, to };
}

async function parseJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AttendanceRequestError(
      400,
      "INVALID_BODY",
      "The attendance request body must be valid JSON.",
    );
  }
}

function parseCreateInput(value: unknown): CreateAttendanceInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AttendanceRequestError(
      400,
      "INVALID_BODY",
      "The attendance request body is invalid.",
    );
  }

  const body = value as Record<string, unknown>;
  if (Object.keys(body).some((key) => !allowedCreateFields.has(key))) {
    throw new AttendanceRequestError(
      400,
      "INVALID_BODY",
      "The attendance request body is invalid.",
    );
  }

  const { subjectEnrollmentId, sessionDate, startTime, endTime, status } =
    body;
  if (
    typeof subjectEnrollmentId !== "string" ||
    !uuidPattern.test(subjectEnrollmentId) ||
    typeof sessionDate !== "string" ||
    !isValidAttendanceDate(sessionDate) ||
    typeof startTime !== "string" ||
    !isValidTime(startTime) ||
    typeof endTime !== "string" ||
    !isValidTime(endTime) ||
    endTime <= startTime ||
    (status !== "present" && status !== "absent" && status !== "cancelled")
  ) {
    throw new AttendanceRequestError(
      400,
      "INVALID_ATTENDANCE",
      "Provide a valid enrolled subject, date, session time, and attendance status.",
    );
  }

  if (isFutureAttendanceDate(sessionDate)) {
    throw new AttendanceFutureDateError();
  }

  return {
    subjectEnrollmentId,
    sessionDate,
    startTime,
    endTime,
    status,
  };
}

function parseUpdateStatus(value: unknown): "present" | "absent" | "cancelled" {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).some((key) => key !== "status")
  ) {
    throw new AttendanceRequestError(
      400,
      "INVALID_BODY",
      "The attendance request body is invalid.",
    );
  }

  const status = (value as Record<string, unknown>).status;
  if (status !== "present" && status !== "absent" && status !== "cancelled") {
    throw new AttendanceRequestError(
      400,
      "INVALID_STATUS",
      "Attendance status must be present, absent or cancelled.",
    );
  }
  return status;
}

function isValidTime(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/u.test(value);
}

function isPrismaCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

function logAttendanceFailure(error: unknown): void {
  const details =
    error instanceof Error
      ? {
          name: error.name,
          code:
            typeof error === "object" && error !== null && "code" in error
              ? String(error.code)
              : undefined,
        }
      : { name: typeof error, code: undefined };

  console.error("Attendance request failed.", details);
}

function safeHandler(
  authenticate: () => Promise<AttendanceAuthentication>,
  handler: (
    request: Request,
    actor: AttendanceActor,
  ) => Promise<Response>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      const authentication = await authenticate();
      if (authentication.kind === "unauthenticated") {
        return errorResponse(401, "UNAUTHENTICATED", "Sign in to continue.");
      }
      if (authentication.kind === "student-profile-required") {
        return errorResponse(
          403,
          "STUDENT_PROFILE_REQUIRED",
          "A student profile is required to use attendance.",
        );
      }
      return await handler(request, authentication.actor);
    } catch (error) {
      if (error instanceof AttendanceBaselineOverlapError) return errorResponse(409, "BASELINE_OVERLAP", error.message);
      if (error instanceof AttendanceRequestError) {
        return errorResponse(error.status, error.code, error.message);
      }
      if (error instanceof DuplicateAttendanceError) {
        return errorResponse(409, "DUPLICATE_ATTENDANCE", error.message);
      }
      if (isPrismaCode(error, "P2002")) {
        return errorResponse(
          409,
          "DUPLICATE_ATTENDANCE",
          "Attendance is already recorded for this subject, date and period.",
        );
      }
      if (isPrismaCode(error, "P2025")) {
        return errorResponse(
          404,
          "ATTENDANCE_NOT_FOUND",
          "The attendance record was not found.",
        );
      }
      if (isPrismaCode(error, "P2021") || isPrismaCode(error, "P2022")) {
        logAttendanceFailure(error);
        return errorResponse(
          503,
          "ATTENDANCE_SCHEMA_UNAVAILABLE",
          "Attendance data is temporarily unavailable while its database schema is being updated.",
        );
      }
      if (error instanceof AttendanceSelectionPendingError) {
        return errorResponse(
          409,
          "SUBJECT_SELECTION_REQUIRED",
          error.message,
        );
      }
      if (error instanceof AttendanceSubjectNotFoundError) {
        return errorResponse(
          404,
          "SUBJECT_ENROLLMENT_NOT_FOUND",
          "The selected subject enrollment was not found.",
        );
      }
      if (error instanceof AttendanceSessionCancelledError) {
        return errorResponse(
          409,
          "SESSION_CANCELLED",
          "Attendance cannot be recorded for a cancelled class session.",
        );
      }
      if (error instanceof AttendanceFutureDateError) {
        return errorResponse(422, "FUTURE_ATTENDANCE_DATE", error.message);
      }
      if (error instanceof AttendanceRecordNotFoundError) {
        return errorResponse(
          404,
          "ATTENDANCE_NOT_FOUND",
          "The attendance record was not found.",
        );
      }

      logAttendanceFailure(error);
      return errorResponse(
        500,
        "ATTENDANCE_UNAVAILABLE",
        "Attendance is temporarily unavailable.",
      );
    }
  };
}

export function createAttendanceHandlers(
  authenticate: () => Promise<AttendanceAuthentication>,
  reader: AttendanceReader,
) {
  return {
    subjects: safeHandler(authenticate, async (request, actor) => {
      const semester = parseSemester(readQuery(request));
      const catalog = await reader.listSubjects(
        actor,
        semester ?? actor.currentSemester ?? undefined,
      );
      const body: AttendanceSubjectCatalogResponse = {
        data: catalog.subjects,
        meta: { count: catalog.subjects.length, semesters: catalog.semesters },
      };
      return response(body);
    }),

    records: {
      GET: safeHandler(authenticate, async (request, actor) => {
        const filters = parseRecordFilters(request);
        const page = await reader.listRecords(actor, {
          ...filters,
          semester: filters.semester ?? actor.currentSemester ?? undefined,
        });
        return response({
          data: page.records,
          meta: { count: page.records.length, nextCursor: page.nextCursor },
        });
      }),
      POST: safeHandler(authenticate, async (request, actor) => {
        rejectQueryParameters(request);
        const input = parseCreateInput(await parseJson(request));
        const data = await reader.createRecord(actor, input);
        return response({ data }, 201);
      }),
    },

    bulk: safeHandler(authenticate, async (request, actor) => {
      rejectQueryParameters(request);
      const body = await parseJson(request);
      if (!Array.isArray(body) || body.length < 1 || body.length > 50 || !reader.createBulk) {
        throw new AttendanceRequestError(400, "INVALID_BODY", "Select between 1 and 50 periods.");
      }
      const inputs = body.map(parseCreateInput);
      if (new Set(inputs.map((item) => item.sessionDate)).size !== 1) {
        throw new AttendanceRequestError(400, "INVALID_BODY", "All periods must be on the same date.");
      }
      return response({ data: await reader.createBulk(actor, inputs) }, 201);
    }),

    summary: safeHandler(authenticate, async (request, actor) => {
      const filters = parseSummaryFilters(request);
      const data = await reader.getSummary(
        actor,
        filters.subjectEnrollmentId,
        { from: filters.from, to: filters.to },
        filters.semester ?? actor.currentSemester ?? undefined,
      );
      return response({ data });
    }),

    record: {
      PATCH: safeHandler(authenticate, async (request, actor) => {
        rejectQueryParameters(request);
        const recordId = new URL(request.url).pathname.split("/").pop();
        if (!recordId || !uuidPattern.test(recordId)) {
          throw new AttendanceRequestError(
            400,
            "INVALID_ID",
            "The attendance record identifier is invalid.",
          );
        }
        const status = parseUpdateStatus(await parseJson(request));
        const data = await reader.updateRecord(actor, recordId, status);
        return response({ data });
      }),
    },
  };
}
