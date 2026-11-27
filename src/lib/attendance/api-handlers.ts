import type {
  AttendanceRecordView,
  AttendanceSubjectOption,
  AttendanceSummary,
} from "./api-contract";
import {
  AttendanceDateOutsideEnrollmentError,
  AttendanceRecordNotFoundError,
  AttendanceSessionCancelledError,
  AttendanceSubjectNotFoundError,
} from "./api-errors";

export interface AttendanceActor {
  userId: string;
  studentProfileId: string;
}

export type AttendanceAuthentication =
  | { kind: "authenticated"; actor: AttendanceActor }
  | { kind: "unauthenticated" }
  | { kind: "student-profile-required" };

export interface AttendanceRecordFilters {
  subjectEnrollmentId?: string;
  limit: number;
  cursor?: string;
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
  status: "present" | "absent";
}

export interface AttendanceReader {
  listSubjects(actor: AttendanceActor): Promise<AttendanceSubjectOption[]>;
  listRecords(
    actor: AttendanceActor,
    filters: AttendanceRecordFilters,
  ): Promise<AttendanceRecordPage>;
  getSummary(
    actor: AttendanceActor,
    subjectEnrollmentId?: string,
  ): Promise<AttendanceSummary>;
  createRecord(
    actor: AttendanceActor,
    input: CreateAttendanceInput,
  ): Promise<AttendanceRecordView>;
  updateRecord(
    actor: AttendanceActor,
    recordId: string,
    status: "present" | "absent",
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

function readQuery(request: Request): URLSearchParams {
  const search = new URL(request.url).searchParams;
  const allowed = new Set(["subjectEnrollmentId", "limit", "cursor"]);

  for (const key of search.keys()) {
    if (!allowed.has(key) || search.getAll(key).length !== 1) {
      throw new AttendanceRequestError(
        400,
        "INVALID_QUERY",
        "The attendance query parameters are invalid.",
      );
    }
  }

  return search;
}

function rejectQueryParameters(request: Request): void {
  if (new URL(request.url).searchParams.size > 0) {
    throw new AttendanceRequestError(
      400,
      "INVALID_QUERY",
      "This attendance endpoint does not accept query parameters.",
    );
  }
}

function parseRecordFilters(request: Request): AttendanceRecordFilters {
  const search = readQuery(request);
  const subjectEnrollmentId = search.get("subjectEnrollmentId") ?? undefined;
  const rawLimit = search.get("limit");
  const rawCursor = search.get("cursor") ?? undefined;
  const limit = rawLimit === null ? 50 : Number(rawLimit);

  if (
    (subjectEnrollmentId && !uuidPattern.test(subjectEnrollmentId)) ||
    (rawCursor && !uuidPattern.test(rawCursor)) ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new AttendanceRequestError(
      400,
      "INVALID_QUERY",
      "The attendance query parameters are invalid.",
    );
  }

  return { subjectEnrollmentId, limit, cursor: rawCursor };
}

function parseSummaryFilter(request: Request): string | undefined {
  const search = readQuery(request);
  for (const key of search.keys()) {
    if (key !== "subjectEnrollmentId") {
      throw new AttendanceRequestError(
        400,
        "INVALID_QUERY",
        "The attendance summary query parameters are invalid.",
      );
    }
  }
  const subjectEnrollmentId = search.get("subjectEnrollmentId") ?? undefined;

  if (subjectEnrollmentId && !uuidPattern.test(subjectEnrollmentId)) {
    throw new AttendanceRequestError(
      400,
      "INVALID_QUERY",
      "The attendance summary query parameters are invalid.",
    );
  }

  return subjectEnrollmentId;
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
    (status !== "present" && status !== "absent")
  ) {
    throw new AttendanceRequestError(
      400,
      "INVALID_ATTENDANCE",
      "Provide a valid enrolled subject, date, session time, and attendance status.",
    );
  }

  return {
    subjectEnrollmentId,
    sessionDate,
    startTime,
    endTime,
    status,
  };
}

function parseUpdateStatus(value: unknown): "present" | "absent" {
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
  if (status !== "present" && status !== "absent") {
    throw new AttendanceRequestError(
      400,
      "INVALID_STATUS",
      "Attendance status must be present or absent.",
    );
  }
  return status;
}

function isValidAttendanceDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
  );
}

function isValidTime(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isPrismaCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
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
      if (error instanceof AttendanceRequestError) {
        return errorResponse(error.status, error.code, error.message);
      }
      if (isPrismaCode(error, "P2002")) {
        return errorResponse(
          409,
          "DUPLICATE_ATTENDANCE",
          "Attendance is already recorded for this class session.",
        );
      }
      if (isPrismaCode(error, "P2025")) {
        return errorResponse(
          404,
          "ATTENDANCE_NOT_FOUND",
          "The attendance record was not found.",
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
      if (error instanceof AttendanceDateOutsideEnrollmentError) {
        return errorResponse(
          422,
          "DATE_OUTSIDE_ENROLLMENT",
          "The session date must fall within the academic term and enrollment.",
        );
      }
      if (error instanceof AttendanceRecordNotFoundError) {
        return errorResponse(
          404,
          "ATTENDANCE_NOT_FOUND",
          "The attendance record was not found.",
        );
      }

      console.error("Attendance request failed.");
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
      rejectQueryParameters(request);
      const data = await reader.listSubjects(actor);
      return response({ data, meta: { count: data.length } });
    }),

    records: {
      GET: safeHandler(authenticate, async (request, actor) => {
        const page = await reader.listRecords(
          actor,
          parseRecordFilters(request),
        );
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

    summary: safeHandler(authenticate, async (request, actor) => {
      const subjectEnrollmentId = parseSummaryFilter(request);
      const data = await reader.getSummary(actor, subjectEnrollmentId);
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
