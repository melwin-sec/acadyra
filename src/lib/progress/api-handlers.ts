import type { AcademicProgressView } from "./api-contract";

export interface ProgressActor {
  studentProfileId: string;
}

export type ProgressAuthentication =
  | { kind: "authenticated"; actor: ProgressActor }
  | { kind: "unauthenticated" }
  | { kind: "student-profile-required" };

export interface ProgressFilters {
  studentEnrollmentId?: string;
  academicTermId?: string;
}

export interface ProgressReader {
  list(actor: ProgressActor, filters: ProgressFilters): Promise<AcademicProgressView[]>;
}

export class ProgressContextNotFoundError extends Error {}

class ProgressRequestError extends Error {}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function errorResponse(status: number, code: string, message: string): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function parseFilters(request: Request): ProgressFilters {
  const search = new URL(request.url).searchParams;
  const allowed = new Set(["studentEnrollmentId", "academicTermId"]);
  for (const key of search.keys()) {
    if (!allowed.has(key) || search.getAll(key).length !== 1) {
      throw new ProgressRequestError();
    }
  }
  const studentEnrollmentId = search.get("studentEnrollmentId") ?? undefined;
  const academicTermId = search.get("academicTermId") ?? undefined;
  if (
    (studentEnrollmentId && !uuidPattern.test(studentEnrollmentId)) ||
    (academicTermId && !uuidPattern.test(academicTermId))
  ) {
    throw new ProgressRequestError();
  }
  return { studentEnrollmentId, academicTermId };
}

export function createProgressHandlers(
  authenticate: () => Promise<ProgressAuthentication>,
  reader: ProgressReader,
) {
  return {
    list: async (request: Request): Promise<Response> => {
      try {
        const authentication = await authenticate();
        if (authentication.kind === "unauthenticated") {
          return errorResponse(401, "UNAUTHENTICATED", "Sign in to continue.");
        }
        if (authentication.kind === "student-profile-required") {
          return errorResponse(
            403,
            "STUDENT_PROFILE_REQUIRED",
            "A student profile is required to view academic progress.",
          );
        }
        const data = await reader.list(authentication.actor, parseFilters(request));
        return Response.json(
          { data, meta: { count: data.length } },
          { headers: { "Cache-Control": "no-store" } },
        );
      } catch (error) {
        if (error instanceof ProgressRequestError) {
          return errorResponse(400, "INVALID_QUERY", "The progress query parameters are invalid.");
        }
        if (error instanceof ProgressContextNotFoundError) {
          return errorResponse(404, "ACADEMIC_CONTEXT_NOT_FOUND", "The requested academic context was not found.");
        }
        console.error("Academic progress request failed.");
        return errorResponse(500, "PROGRESS_UNAVAILABLE", "Academic progress is temporarily unavailable.");
      }
    },
  };
}
