import { describe, expect, it, vi } from "vitest";
import { createCatalogueHandlers } from "./catalogue-handlers";
import type {
  CatalogueBranch,
  CatalogueProgramme,
  CatalogueRegulation,
  CatalogueSemester,
  CatalogueSubject,
} from "./catalogue-contract";

const regulationId = "11111111-1111-4111-8111-111111111111";
const programmeId = "22222222-2222-4222-8222-222222222222";
const branchId = "33333333-3333-4333-8333-333333333333";
const curriculumId = "44444444-4444-4444-8444-444444444444";

function createReader() {
  return {
    listRegulations: vi.fn<() => Promise<CatalogueRegulation[]>>(),
    listProgrammes: vi.fn<(id: string) => Promise<CatalogueProgramme[]>>(),
    listBranches:
      vi.fn<(regulation: string, programme: string) => Promise<CatalogueBranch[]>>(),
    listSemesters:
      vi.fn<
        (
          regulation: string,
          programme: string,
          branch: string,
          curriculum: string,
        ) => Promise<CatalogueSemester[]>
      >(),
    listSubjects:
      vi.fn<
        (
          regulation: string,
          programme: string,
          branch: string,
          curriculum: string,
          semester: number,
        ) => Promise<CatalogueSubject[]>
      >(),
  };
}

describe("catalogue API handlers", () => {
  it("validates and forwards hierarchy filters to subject lookup", async () => {
    const reader = createReader();
    reader.listSubjects.mockResolvedValue([]);
    const handlers = createCatalogueHandlers(reader);

    const response = await handlers.subjects(
      new Request(
        `http://localhost/api/v1/subjects?regulationId=${regulationId}&programmeId=${programmeId}&branchId=${branchId}&curriculumId=${curriculumId}&semester=3`,
      ),
    );

    expect(response.status).toBe(200);
    expect(reader.listSubjects).toHaveBeenCalledWith(
      regulationId,
      programmeId,
      branchId,
      curriculumId,
      3,
    );
    await expect(response.json()).resolves.toMatchObject({
      data: [],
      meta: { count: 0, availability: "unavailable" },
    });
  });

  it("returns 400 for malformed, missing, repeated, and unknown parameters", async () => {
    const reader = createReader();
    const handlers = createCatalogueHandlers(reader);
    const invalidUrls = [
      "http://localhost/api/v1/programmes?regulationId=not-a-uuid",
      "http://localhost/api/v1/programmes",
      `http://localhost/api/v1/programmes?regulationId=${regulationId}&extra=1`,
      `http://localhost/api/v1/programmes?regulationId=${regulationId}&regulationId=${regulationId}`,
      `http://localhost/api/v1/subjects?regulationId=${regulationId}&programmeId=${programmeId}&branchId=${branchId}&curriculumId=${curriculumId}&semester=0`,
    ];

    for (const url of invalidUrls) {
      const response = url.includes("/subjects")
        ? await handlers.subjects(new Request(url))
        : await handlers.programmes(new Request(url));
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "INVALID_QUERY" },
      });
    }

    expect(reader.listProgrammes).not.toHaveBeenCalled();
    expect(reader.listSubjects).not.toHaveBeenCalled();
  });

  it("returns an explicit empty result for a valid hierarchy with no catalogue data", async () => {
    const reader = createReader();
    reader.listBranches.mockResolvedValue([]);
    const handlers = createCatalogueHandlers(reader);

    const response = await handlers.branches(
      new Request(
        `http://localhost/api/v1/branches?regulationId=${regulationId}&programmeId=${programmeId}`,
      ),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      data: [],
      meta: { count: 0, availability: "unavailable" },
    });
  });

  it("returns a safe server error without exposing repository details", async () => {
    const reader = createReader();
    reader.listRegulations.mockRejectedValue(
      new Error("database credentials and query details"),
    );
    const handlers = createCatalogueHandlers(reader);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    try {
      const response = await handlers.regulations(
        new Request("http://localhost/api/v1/regulations"),
      );

      expect(response.status).toBe(500);
      const body = await response.text();
      expect(body).not.toContain("credentials");
      expect(body).not.toContain("query details");
      expect(log).toHaveBeenCalledWith("Academic catalogue request failed.");
    } finally {
      log.mockRestore();
    }
  });
});
