import type {
  CatalogueBranch,
  CatalogueListResponse,
  CatalogueProgramme,
  CatalogueRegulation,
  CatalogueSemester,
  CatalogueSubject,
} from "./catalogue-contract";

interface CatalogueReader {
  listRegulations(): Promise<CatalogueRegulation[]>;
  listProgrammes(regulationId: string): Promise<CatalogueProgramme[]>;
  listBranches(
    regulationId: string,
    programmeId: string,
  ): Promise<CatalogueBranch[]>;
  listSemesters(
    regulationId: string,
    programmeId: string,
    branchId: string,
    curriculumId: string,
  ): Promise<CatalogueSemester[]>;
  listSubjects(
    regulationId: string,
    programmeId: string,
    branchId: string,
    curriculumId: string,
    semester: number,
  ): Promise<CatalogueSubject[]>;
}

class InvalidCatalogueQueryError extends Error {}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function readQuery(
  request: Request,
  allowed: readonly string[],
  required: readonly string[],
): Record<string, string> {
  const searchParams = new URL(request.url).searchParams;
  const result: Record<string, string> = {};

  for (const key of searchParams.keys()) {
    if (!allowed.includes(key) || searchParams.getAll(key).length !== 1) {
      throw new InvalidCatalogueQueryError();
    }

    const value = searchParams.get(key);
    if (value === null || value.trim() === "") {
      throw new InvalidCatalogueQueryError();
    }
    result[key] = value.trim();
  }

  for (const key of required) {
    if (!(key in result)) throw new InvalidCatalogueQueryError();
  }

  for (const key of required.filter((name) => name.endsWith("Id"))) {
    if (!uuidPattern.test(result[key])) throw new InvalidCatalogueQueryError();
  }

  return result;
}

function listResponse<T>(data: T[]): Response {
  const body: CatalogueListResponse<T> = {
    data,
    meta: {
      count: data.length,
      availability: data.length > 0 ? "available" : "unavailable",
    },
  };
  return Response.json(body, {
    headers: { "Cache-Control": "no-store" },
  });
}

function errorResponse(status: number, code: string, message: string): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function safeHandler(
  handler: (request: Request) => Promise<Response>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      return await handler(request);
    } catch (error) {
      if (error instanceof InvalidCatalogueQueryError) {
        return errorResponse(
          400,
          "INVALID_QUERY",
          "The catalogue query parameters are invalid.",
        );
      }

      console.error("Academic catalogue request failed.");
      return errorResponse(
        500,
        "CATALOGUE_UNAVAILABLE",
        "The academic catalogue is temporarily unavailable.",
      );
    }
  };
}

export function createCatalogueHandlers(reader: CatalogueReader) {
  return {
    regulations: safeHandler(async (request) => {
      readQuery(request, [], []);
      return listResponse(await reader.listRegulations());
    }),

    programmes: safeHandler(async (request) => {
      const { regulationId } = readQuery(
        request,
        ["regulationId"],
        ["regulationId"],
      );
      return listResponse(await reader.listProgrammes(regulationId));
    }),

    branches: safeHandler(async (request) => {
      const { regulationId, programmeId } = readQuery(
        request,
        ["regulationId", "programmeId"],
        ["regulationId", "programmeId"],
      );
      return listResponse(
        await reader.listBranches(regulationId, programmeId),
      );
    }),

    semesters: safeHandler(async (request) => {
      const { regulationId, programmeId, branchId, curriculumId } = readQuery(
        request,
        ["regulationId", "programmeId", "branchId", "curriculumId"],
        ["regulationId", "programmeId", "branchId", "curriculumId"],
      );
      return listResponse(
        await reader.listSemesters(
          regulationId,
          programmeId,
          branchId,
          curriculumId,
        ),
      );
    }),

    subjects: safeHandler(async (request) => {
      const query = readQuery(
        request,
        [
          "regulationId",
          "programmeId",
          "branchId",
          "curriculumId",
          "semester",
        ],
        [
          "regulationId",
          "programmeId",
          "branchId",
          "curriculumId",
          "semester",
        ],
      );
      if (!/^[1-9]\d*$/.test(query.semester)) {
        throw new InvalidCatalogueQueryError();
      }
      const semester = Number(query.semester);
      if (!Number.isSafeInteger(semester)) {
        throw new InvalidCatalogueQueryError();
      }

      return listResponse(
        await reader.listSubjects(
          query.regulationId,
          query.programmeId,
          query.branchId,
          query.curriculumId,
          semester,
        ),
      );
    }),
  };
}
