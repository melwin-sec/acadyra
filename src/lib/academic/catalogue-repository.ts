import "server-only";

import type { PrismaClient } from "@prisma/client";
import type {
  CatalogueBranch,
  CatalogueProgramme,
  CatalogueRegulation,
  CatalogueRevision,
  CatalogueSemester,
  CatalogueSource,
  CatalogueSubject,
  CatalogueVerificationStatus,
} from "./catalogue-contract";

export type CatalogueDatabase = Pick<
  PrismaClient,
  | "branch"
  | "curriculum"
  | "curriculumSubject"
  | "programme"
  | "regulation"
  | "verificationRecord"
>;

interface VerificationState {
  status: CatalogueVerificationStatus;
  sources: CatalogueSource[];
}

function uniqueSources(...groups: readonly CatalogueSource[][]): CatalogueSource[] {
  const sources = new Map<string, CatalogueSource>();

  for (const source of groups.flat()) {
    sources.set(source.id, source);
  }

  return [...sources.values()];
}

async function loadVerificationStates(
  database: CatalogueDatabase,
  entityType: string,
  entityIds: readonly string[],
): Promise<Map<string, VerificationState>> {
  if (entityIds.length === 0) return new Map();

  const records = await database.verificationRecord.findMany({
    where: {
      entityType,
      entityId: { in: [...entityIds] },
    },
    include: { dataSource: true },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  });

  const result = new Map<string, VerificationState>();

  for (const record of records) {
    const current = result.get(record.entityId);
    const source: CatalogueSource = {
      id: record.dataSource.id,
      name: record.dataSource.name,
      url: sourceUrl(record.dataSource.externalUrl),
    };

    if (!current) {
      result.set(record.entityId, {
        status: statusFromRecord(record.status, record.verifiedAt),
        sources: [source],
      });
    } else {
      current.sources = uniqueSources(current.sources, [source]);
    }
  }

  return result;
}

function verificationFor(
  states: ReadonlyMap<string, VerificationState>,
  id: string,
): VerificationState {
  return states.get(id) ?? { status: "unverified", sources: [] };
}

function statusFromRecord(
  status: string,
  verifiedAt: Date | null,
): CatalogueVerificationStatus {
  if (status === "VERIFIED") {
    return verifiedAt ? "verified" : "unverified";
  }
  if (status === "PENDING") return "pending";
  if (status === "DISPUTED") return "disputed";
  if (status === "REJECTED") return "rejected";
  return "unverified";
}

function aggregateVerification(
  statuses: readonly CatalogueVerificationStatus[],
): CatalogueVerificationStatus {
  if (statuses.length > 0 && statuses.every((status) => status === "verified")) {
    return "verified";
  }
  if (statuses.includes("disputed")) return "disputed";
  if (statuses.includes("rejected")) return "rejected";
  if (statuses.includes("pending")) return "pending";
  return "unverified";
}

function sourceUrl(value: string | null): string | null {
  if (!value) return null;

  try {
    const url = new URL(value);
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      url.username.length > 0 ||
      url.password.length > 0
    ) {
      return null;
    }

    for (const key of url.searchParams.keys()) {
      if (/(token|secret|password|credential|api.?key|access.?key)/i.test(key)) {
        return null;
      }
    }

    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function revisionFrom(
  revision: {
    id: string;
    version: number;
    publishedAt: Date | null;
  },
  states: ReadonlyMap<string, VerificationState>,
): CatalogueRevision {
  const verification = verificationFor(states, revision.id);

  return {
    id: revision.id,
    version: revision.version,
    publishedAt: revision.publishedAt?.toISOString() ?? null,
    verificationStatus: verification.status,
    sources: verification.sources,
  };
}

export function createCatalogueRepository(database: CatalogueDatabase) {
  return {
    async listRegulations(): Promise<CatalogueRegulation[]> {
      const regulations = await database.regulation.findMany({
        where: { curricula: { some: { status: "PUBLISHED" } } },
        orderBy: [{ effectiveFrom: "desc" }, { code: "asc" }],
      });
      const verifications = await loadVerificationStates(
        database,
        "Regulation",
        regulations.map(({ id }) => id),
      );

      return regulations.map((regulation) => {
        const verification = verificationFor(verifications, regulation.id);

        return {
          id: regulation.id,
          code: regulation.code,
          name: regulation.name,
          effectiveFrom: regulation.effectiveFrom.toISOString().slice(0, 10),
          verificationStatus: verification.status,
          sources: verification.sources,
        };
      });
    },

    async listProgrammes(regulationId: string): Promise<CatalogueProgramme[]> {
      const programmes = await database.programme.findMany({
        where: {
          curricula: {
            some: {
              curriculum: { regulationId, status: "PUBLISHED" },
            },
          },
        },
        include: { university: { select: { name: true } } },
        orderBy: [{ name: "asc" }, { code: "asc" }],
      });
      const verifications = await loadVerificationStates(
        database,
        "Programme",
        programmes.map(({ id }) => id),
      );

      return programmes.map((programme) => {
        const verification = verificationFor(verifications, programme.id);

        return {
          id: programme.id,
          code: programme.code,
          name: programme.name,
          universityName: programme.university.name,
          verificationStatus: verification.status,
          sources: verification.sources,
        };
      });
    },

    async listBranches(
      regulationId: string,
      programmeId: string,
    ): Promise<CatalogueBranch[]> {
      const branches = await database.branch.findMany({
        where: {
          curricula: {
            some: {
              regulationId,
              status: "PUBLISHED",
              programmes: { some: { programmeId } },
            },
          },
        },
        include: {
          curricula: {
            where: {
              regulationId,
              status: "PUBLISHED",
              programmes: { some: { programmeId } },
            },
            select: { id: true, version: true, publishedAt: true },
            orderBy: [{ version: "desc" }],
          },
        },
        orderBy: [{ name: "asc" }, { code: "asc" }],
      });
      const [branchVerifications, curriculumVerifications] = await Promise.all([
        loadVerificationStates(
          database,
          "Branch",
          branches.map(({ id }) => id),
        ),
        loadVerificationStates(
          database,
          "Curriculum",
          branches.flatMap(({ curricula }) =>
            curricula.map(({ id }) => id),
          ),
        ),
      ]);

      return branches.map((branch) => {
        const verification = verificationFor(branchVerifications, branch.id);

        return {
          id: branch.id,
          code: branch.code,
          name: branch.name,
          verificationStatus: verification.status,
          sources: verification.sources,
          revisions: branch.curricula.map((revision) =>
            revisionFrom(revision, curriculumVerifications),
          ),
        };
      });
    },

    async listSemesters(
      regulationId: string,
      programmeId: string,
      branchId: string,
      curriculumId: string,
    ): Promise<CatalogueSemester[]> {
      const curriculumSubjects = await database.curriculumSubject.findMany({
        where: {
          curriculumId,
          curriculum: {
            regulationId,
            branchId,
            status: "PUBLISHED",
            programmes: { some: { programmeId } },
          },
        },
        select: { id: true, semester: true },
        orderBy: [{ semester: "asc" }],
      });
      const verifications = await loadVerificationStates(
        database,
        "CurriculumSubject",
        curriculumSubjects.map(({ id }) => id),
      );
      const bySemester = new Map<number, VerificationState[]>();

      for (const subject of curriculumSubjects) {
        const states = bySemester.get(subject.semester) ?? [];
        states.push(verificationFor(verifications, subject.id));
        bySemester.set(subject.semester, states);
      }

      return [...bySemester.entries()].map(([number, states]) => ({
        number,
        verificationStatus: aggregateVerification(
          states.map(({ status }) => status),
        ),
        sources: uniqueSources(...states.map(({ sources }) => sources)),
      }));
    },

    async listSubjects(
      regulationId: string,
      programmeId: string,
      branchId: string,
      curriculumId: string,
      semester: number,
    ): Promise<CatalogueSubject[]> {
      const curriculumSubjects = await database.curriculumSubject.findMany({
        where: {
          curriculumId,
          semester,
          curriculum: {
            regulationId,
            branchId,
            status: "PUBLISHED",
            programmes: { some: { programmeId } },
          },
        },
        include: {
          subject: true,
          curriculum: {
            select: { regulation: { select: { effectiveFrom: true } } },
          },
        },
        orderBy: [{ subject: { code: "asc" } }],
      });
      const [
        subjectVerifications,
        curriculumSubjectVerifications,
        regulationVerifications,
      ] = await Promise.all([
        loadVerificationStates(
          database,
          "Subject",
          curriculumSubjects.map(({ subjectId }) => subjectId),
        ),
        loadVerificationStates(
          database,
          "CurriculumSubject",
          curriculumSubjects.map(({ id }) => id),
        ),
        loadVerificationStates(database, "Regulation", [regulationId]),
      ]);

      return curriculumSubjects.map((curriculumSubject) => {
        const identity = verificationFor(
          subjectVerifications,
          curriculumSubject.subjectId,
        );
        const curriculumContent = verificationFor(
          curriculumSubjectVerifications,
          curriculumSubject.id,
        );
        const regulation = verificationFor(
          regulationVerifications,
          regulationId,
        );

        return {
          id: curriculumSubject.subjectId,
          code: curriculumSubject.subject.code,
          name: curriculumSubject.subject.name,
          credits: Number(curriculumSubject.credits),
          semester: curriculumSubject.semester,
          isMandatory: curriculumSubject.isMandatory,
          effectiveFrom: curriculumSubject.curriculum.regulation.effectiveFrom
            .toISOString()
            .slice(0, 10),
          category: null,
          categoryVerificationStatus: "unavailable",
          verificationStatus: aggregateVerification([
            identity.status,
            curriculumContent.status,
            regulation.status,
          ]),
          verification: {
            identity: identity.status,
            curriculum: curriculumContent.status,
            regulation: regulation.status,
          },
          sources: uniqueSources(
            identity.sources,
            curriculumContent.sources,
            regulation.sources,
          ),
        };
      });
    },
  };
}
