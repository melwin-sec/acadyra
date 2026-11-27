import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import {
  createCatalogueRepository,
  type CatalogueDatabase,
} from "./catalogue-repository";

function createDatabase() {
  return {
    branch: { findMany: vi.fn().mockResolvedValue([]) },
    curriculum: { findMany: vi.fn().mockResolvedValue([]) },
    curriculumSubject: { findMany: vi.fn().mockResolvedValue([]) },
    programme: { findMany: vi.fn().mockResolvedValue([]) },
    regulation: { findMany: vi.fn().mockResolvedValue([]) },
    verificationRecord: { findMany: vi.fn().mockResolvedValue([]) },
  };
}

function createRepository(database: ReturnType<typeof createDatabase>) {
  return createCatalogueRepository(database as unknown as CatalogueDatabase);
}

describe("catalogue repository published-record boundary", () => {
  it("lists regulations only when they have a published curriculum", async () => {
    const database = createDatabase();
    const repository = createRepository(database);

    await repository.listRegulations();

    expect(database.regulation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { curricula: { some: { status: "PUBLISHED" } } },
      }),
    );
  });

  it("preserves source provenance and does not upgrade pending data to verified", async () => {
    const database = createDatabase();
    vi.mocked(database.regulation.findMany).mockResolvedValue([
      {
        id: "regulation-id",
        code: "REG",
        name: "Regulation",
        effectiveFrom: new Date("2024-01-01T00:00:00.000Z"),
        createdAt: new Date("2024-01-01T00:00:00.000Z"),
      },
    ]);
    vi.mocked(database.verificationRecord.findMany).mockResolvedValue([
      {
        id: "verification-id",
        dataSourceId: "source-id",
        entityType: "Regulation",
        entityId: "regulation-id",
        status: "PENDING",
        evidenceUrl: null,
        notes: "Not verified",
        verifiedAt: null,
        createdAt: new Date("2024-01-02T00:00:00.000Z"),
        dataSource: {
          id: "source-id",
          name: "Catalogue source",
          externalUrl: "https://example.test/catalogue",
          description: null,
          createdAt: new Date("2024-01-01T00:00:00.000Z"),
        },
      },
    ]);
    const repository = createRepository(database);

    await expect(repository.listRegulations()).resolves.toEqual([
      {
        id: "regulation-id",
        code: "REG",
        name: "Regulation",
        effectiveFrom: "2024-01-01",
        verificationStatus: "pending",
        sources: [
          {
            id: "source-id",
            name: "Catalogue source",
            url: "https://example.test/catalogue",
          },
        ],
      },
    ]);
  });

  it("reports a verified record only when it has a verification timestamp", async () => {
    const database = createDatabase();
    vi.mocked(database.regulation.findMany).mockResolvedValue([
      {
        id: "regulation-id",
        code: "REG",
        name: "Regulation",
        effectiveFrom: new Date("2024-01-01T00:00:00.000Z"),
        createdAt: new Date("2024-01-01T00:00:00.000Z"),
      },
    ]);
    vi.mocked(database.verificationRecord.findMany).mockResolvedValue([
      {
        id: "verification-id",
        dataSourceId: "source-id",
        entityType: "Regulation",
        entityId: "regulation-id",
        status: "VERIFIED",
        evidenceUrl: null,
        notes: null,
        verifiedAt: new Date("2024-01-03T00:00:00.000Z"),
        createdAt: new Date("2024-01-02T00:00:00.000Z"),
        dataSource: {
          id: "source-id",
          name: "Catalogue source",
          externalUrl: "https://example.test/catalogue",
          description: null,
          createdAt: new Date("2024-01-01T00:00:00.000Z"),
        },
      },
    ]);
    const repository = createRepository(database);

    await expect(repository.listRegulations()).resolves.toMatchObject([
      { verificationStatus: "verified" },
    ]);
  });

  it("filters programmes and branches through published curriculum assignments", async () => {
    const database = createDatabase();
    const repository = createRepository(database);

    await repository.listProgrammes("regulation-id");
    await repository.listBranches("regulation-id", "programme-id");

    expect(database.programme.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          curricula: {
            some: {
              curriculum: {
                regulationId: "regulation-id",
                status: "PUBLISHED",
              },
            },
          },
        },
      }),
    );
    expect(database.branch.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          curricula: {
            some: {
              regulationId: "regulation-id",
              status: "PUBLISHED",
              programmes: { some: { programmeId: "programme-id" } },
            },
          },
        },
      }),
    );
  });

  it("never returns semesters or subjects from draft curricula", async () => {
    const database = createDatabase();
    const repository = createRepository(database);

    await repository.listSemesters(
      "regulation-id",
      "programme-id",
      "branch-id",
      "curriculum-id",
    );
    await repository.listSubjects(
      "regulation-id",
      "programme-id",
      "branch-id",
      "curriculum-id",
      2,
    );

    const expectedCurriculumFilter = {
      regulationId: "regulation-id",
      branchId: "branch-id",
      status: "PUBLISHED",
      programmes: { some: { programmeId: "programme-id" } },
    };

    expect(database.curriculumSubject.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          curriculumId: "curriculum-id",
          curriculum: expectedCurriculumFilter,
        },
      }),
    );
    expect(database.curriculumSubject.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: {
          curriculumId: "curriculum-id",
          semester: 2,
          curriculum: expectedCurriculumFilter,
        },
      }),
    );
  });
});
