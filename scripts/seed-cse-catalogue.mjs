import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { assertLocalTestDatabaseUrl } from "./assert-local-migration-database.mjs";
import { buildCatalogueReport } from "./lib/cse-catalogue-parser.mjs";
import {
  buildDesiredGroups,
  buildRevisionGroups,
  decidePublication,
  PUBLICATION_ACTIONS,
} from "./lib/catalogue-publication.mjs";

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(
  rootDirectory,
  "data",
  "academic-sources",
  "ACADYRA_KTU_2024_CSE_S1-S8_Course_Catalogue.txt",
);
const BRANCH_CODE = "CS";
const BRANCH_NAME = "Computer Science and Engineering";
// The transcript does not carry regulation metadata; these identifiers describe
// the scheme the catalogue belongs to.
const REGULATION = {
  code: "KTU-2024",
  name: "KTU B.Tech Curriculum 2024",
  effectiveFrom: new Date("2024-01-01T00:00:00.000Z"),
};
const TRANSACTION_OPTIONS = { maxWait: 15_000, timeout: 120_000 };

async function loadRevision(client, curriculumId) {
  const curriculum = await client.curriculum.findUnique({
    where: { id: curriculumId },
    select: {
      version: true,
      status: true,
      choiceGroups: {
        select: {
          semester: true,
          code: true,
          name: true,
          kind: true,
          slot: true,
          minimumSelections: true,
          maximumSelections: true,
          options: {
            select: { subject: { select: { code: true } } },
          },
        },
      },
    },
  });
  if (!curriculum) return null;
  return {
    id: curriculumId,
    version: curriculum.version,
    status: curriculum.status,
    groups: buildRevisionGroups({ groups: curriculum.choiceGroups }),
  };
}

async function readRevisionState(client, regulationId, branchId) {
  const curricula = await client.curriculum.findMany({
    where: { regulationId, branchId },
    select: { id: true, version: true, status: true },
    orderBy: { version: "desc" },
  });
  const publishedMeta = curricula.find((entry) => entry.status === "PUBLISHED");
  const published = publishedMeta
    ? await loadRevision(client, publishedMeta.id)
    : null;
  const draftMeta = curricula.find(
    (entry) => entry.status === "DRAFT" && entry.version > (published?.version ?? 0),
  );
  const draft = draftMeta ? await loadRevision(client, draftMeta.id) : null;

  return { curricula, published, draft };
}

function summarise(report) {
  return {
    totalSubjects: report.totalSeeded,
    bySemester: report.seededBySemester,
    choiceGroups: report.totalChoiceGroups,
    choiceGroupOptions: report.semesters.reduce(
      (total, entry) =>
        total + entry.choiceGroups.reduce((count, group) => count + group.options.length, 0),
      0,
    ),
    unresolvedChoiceGroupCount: report.totalUnresolvedChoiceGroups,
    unparsedRows: report.totalUnparsed,
    byCategory: report.byCategory,
    emptySemesters: Object.entries(report.seededBySemester)
      .filter(([, count]) => count === 0)
      .map(([semester]) => semester),
  };
}

async function writeSubjects(tx, branchId, report) {
  /** @type {Map<string, string>} */
  const subjectIds = new Map();

  const existing = await tx.subject.findMany({
    where: { branchId },
    select: { id: true, semester: true, code: true, name: true },
  });
  // Attendance hangs off the enrollment row, so a subject has history when any
  // of its enrollments carries at least one attendance record.
  const enrolledWithAttendance = await tx.subjectEnrollment.findMany({
    where: {
      attendanceRecords: { some: {} },
      courseOffering: { subject: { branchId } },
    },
    select: { courseOffering: { select: { subjectId: true } } },
  });
  const subjectsWithHistory = new Set(
    enrolledWithAttendance.map((row) => row.courseOffering.subjectId),
  );
  const existingByKey = new Map(
    existing.map((subject) => [
      `${subject.semester}::${subject.code}`,
      subject,
    ]),
  );

  let created = 0;
  let updated = 0;
  let preserved = 0;

  for (const entry of report.semesters) {
    for (const item of entry.seeded) {
      const key = `${entry.semester}::${item.code}`;
      const provisional =
        item.category === "common-slot" || item.category === "elective-option";
      const current = existingByKey.get(key);

      if (!current) {
        const subject = await tx.subject.create({
          data: {
            branchId,
            semester: entry.semester,
            code: item.code,
            name: item.name,
            provisional,
          },
          select: { id: true },
        });
        subjectIds.set(key, subject.id);
        created += 1;
        continue;
      }

      subjectIds.set(key, current.id);
      // A course that already has attendance history keeps its recorded name;
      // rewriting it would change what past semesters show.
      if (subjectsWithHistory.has(current.id) && current.name !== item.name) {
        preserved += 1;
        await tx.subject.update({
          where: { id: current.id },
          data: { provisional },
        });
      } else {
        await tx.subject.update({
          where: { id: current.id },
          data: { name: item.name, provisional },
        });
        updated += 1;
      }
    }
  }

  return { subjectIds, created, updated, preserved };
}

async function writeRevision(tx, { curriculumId, desiredGroups, subjectIds }) {
  const existingGroups = await tx.curriculumChoiceGroup.findMany({
    where: { curriculumId },
    select: {
      id: true,
      semester: true,
      code: true,
      options: { select: { id: true, subjectId: true } },
    },
  });
  const existingByKey = new Map(
    existingGroups.map((group) => [`${group.semester}::${group.code}`, group]),
  );

  const desiredGroupIds = new Map();
  let optionsPublished = 0;
  let optionsUnpublished = 0;

  for (const group of desiredGroups) {
    const key = `${group.semester}::${group.code}`;
    const current = existingByKey.get(key);
    const stored =
      current ??
      (await tx.curriculumChoiceGroup.create({
        data: {
          curriculumId,
          semester: group.semester,
          code: group.code,
          name: group.name,
          kind: group.kind,
          slot: group.slot,
          minimumSelections: group.minimumSelections,
          maximumSelections: group.maximumSelections,
        },
        select: { id: true },
      }));

    if (current) {
      await tx.curriculumChoiceGroup.update({
        where: { id: current.id },
        data: {
          name: group.name,
          kind: group.kind,
          slot: group.slot,
          minimumSelections: group.minimumSelections,
          maximumSelections: group.maximumSelections,
          publicationStatus: "PUBLISHED",
        },
      });
    } else {
      await tx.curriculumChoiceGroup.update({
        where: { id: stored.id },
        data: { publicationStatus: "PUBLISHED" },
      });
    }

    desiredGroupIds.set(key, stored.id);

    const desiredSubjectIds = new Set(
      group.optionCodes.map((code) => {
        const subjectId = subjectIds.get(`${group.semester}::${code}`);
        if (!subjectId) {
          throw new Error(
            `Choice option ${code} in semester ${group.semester} has no catalogue subject.`,
          );
        }
        return subjectId;
      }),
    );

    const existingOptions = current
      ? await tx.curriculumChoiceOption.findMany({
          where: { choiceGroupId: stored.id },
          select: { id: true, subjectId: true },
        })
      : [];

    for (const subjectId of desiredSubjectIds) {
      const option = existingOptions.find(
        (candidate) => candidate.subjectId === subjectId,
      );
      const code = group.optionCodes.find(
        (candidate) => subjectIds.get(`${group.semester}::${candidate}`) === subjectId,
      );
      if (option) {
        await tx.curriculumChoiceOption.update({
          where: { id: option.id },
          data: { sourceCode: code, publicationStatus: "PUBLISHED" },
        });
      } else {
        await tx.curriculumChoiceOption.create({
          data: {
            choiceGroupId: stored.id,
            subjectId,
            sourceCode: code,
            publicationStatus: "PUBLISHED",
          },
        });
      }
      optionsPublished += 1;
    }

    // Options removed from the source become unavailable instead of deleted.
    for (const option of existingOptions) {
      if (option.subjectId && desiredSubjectIds.has(option.subjectId)) continue;
      await tx.curriculumChoiceOption.update({
        where: { id: option.id },
        data: { publicationStatus: "DRAFT" },
      });
      optionsUnpublished += 1;
    }
  }

  // Groups removed from the source (including renamed codes) are unpublished,
  // never deleted: historical rows and options stay intact.
  const staleGroups = existingGroups.filter(
    (group) => !desiredGroupIds.has(`${group.semester}::${group.code}`),
  );
  for (const group of staleGroups) {
    await tx.curriculumChoiceGroup.update({
      where: { id: group.id },
      data: { publicationStatus: "DRAFT" },
    });
    await tx.curriculumChoiceOption.updateMany({
      where: { choiceGroupId: group.id, subjectId: { not: null } },
      data: { publicationStatus: "DRAFT" },
    });
  }

  return {
    revisionId: curriculumId,
    groupsPublished: desiredGroups.length,
    groupsUnpublished: staleGroups.length,
    optionsPublished,
    optionsUnpublished,
  };
}

async function main() {
  const apply = process.argv.includes("--apply");
  const report = buildCatalogueReport(await readFile(sourcePath, "utf8"));
  const desiredGroups = buildDesiredGroups(report);
  const base = summarise(report);

  if (report.totalUnparsed > 0) {
    throw new Error(
      `Refusing CSE catalogue seed: ${report.totalUnparsed} source row(s) could not be classified.`,
    );
  }

  if (!apply) {
    const intent = {
      ...base,
      mode: "dry-run",
      publication: {
        strategy: "draft-then-publish",
        publishedLast: true,
        immutability:
          "existing published revisions are never modified; a changed catalogue is written to a new DRAFT revision and published as the final statement",
      },
      reconciliation: {
        obsoleteGroups: "marked DRAFT in the DRAFT revision (never deleted)",
        obsoleteOptions: "marked DRAFT (never deleted)",
        renamedGroupCodes: "old code is unpublished, new code is published",
      },
      intendedWrites: {
        subjects: report.totalSeeded,
        groups: desiredGroups.length,
        options: desiredGroups.reduce(
          (total, group) => total + group.optionCodes.length,
          0,
        ),
      },
      desiredGroups,
      catalogue: report.semesters,
      unresolvedGroupDetails: report.semesters.flatMap((entry) =>
        entry.unresolvedChoiceGroups.map((group) => ({
          semester: entry.semester,
          ...group,
        })),
      ),
      unparsed: report.semesters.flatMap((entry) => entry.unparsed),
    };

    const state = await readStateIfAvailable(desiredGroups);
    console.log(
      JSON.stringify(
        {
          ...intent,
          database: state,
        },
        null,
        2,
      ),
    );
    return;
  }

  const subjects = report.semesters.flatMap((entry) => entry.seeded);
  if (subjects.length === 0) {
    throw new Error("No CSE subjects were parsed; refusing to seed.");
  }

  const { connectionString, hostname, databaseName } = assertLocalTestDatabaseUrl();

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const result = await prisma.$transaction(async (tx) => {
      const branch = await tx.branch.upsert({
        where: { code: BRANCH_CODE },
        create: { code: BRANCH_CODE, name: BRANCH_NAME },
        update: { name: BRANCH_NAME },
        select: { id: true },
      });

      const regulation = await tx.regulation.upsert({
        where: { code: REGULATION.code },
        create: {
          code: REGULATION.code,
          name: REGULATION.name,
          effectiveFrom: REGULATION.effectiveFrom,
        },
        update: { name: REGULATION.name },
        select: { id: true },
      });

      const subjectResult = await writeSubjects(tx, branch.id, report);
      const state = await readRevisionState(tx, regulation.id, branch.id);
      const decision = decidePublication({
        published: state.published,
        draft: state.draft,
        desiredGroups,
      });

      if (decision.action === PUBLICATION_ACTIONS.unchanged) {
        return {
          decision,
          subjects: subjectResult,
          revision: null,
          published: false,
        };
      }

      let curriculumId;
      if (decision.action === PUBLICATION_ACTIONS.createRevision) {
        const created = await tx.curriculum.create({
          data: {
            regulationId: regulation.id,
            branchId: branch.id,
            version: decision.version,
            status: "DRAFT",
          },
          select: { id: true },
        });
        curriculumId = created.id;
      } else {
        curriculumId = decision.version === state.draft?.version
          ? state.draft.id
          : null;
      }
      if (!curriculumId) {
        throw new Error(
          "The DRAFT curriculum revision disappeared during the seed; nothing was published.",
        );
      }

      const revision = await writeRevision(tx, {
        curriculumId,
        desiredGroups,
        subjectIds: subjectResult.subjectIds,
      });

      // The only permitted status transition: DRAFT -> PUBLISHED, last.
      await tx.curriculum.update({
        where: { id: curriculumId },
        data: { status: "PUBLISHED", publishedAt: new Date() },
      });

      return {
        decision,
        subjects: subjectResult,
        revision,
        published: true,
      };
    }, TRANSACTION_OPTIONS);

    console.log(
      JSON.stringify(
        {
          ...base,
          mode: "apply",
          host: hostname,
          database: databaseName,
          publication: {
            action: result.decision.action,
            version: result.decision.version,
            published: result.published,
          },
          reconciliation: result.decision.diff,
          subjects: {
            created: result.subjects.created,
            updated: result.subjects.updated,
            namesPreservedForHistory: result.subjects.preserved,
          },
          revision: result.revision,
        },
        null,
        2,
      ),
    );
  } finally {
    await prisma.$disconnect();
  }
}

/** Redacts anything that looks like a database URL or password. */
function sanitiseDiagnostic(value) {
  if (typeof value === "string") {
    return value
      .replace(/(?:postgres(?:ql)?:\/\/)[^\s"'`]+/gi, "postgresql://[redacted]")
      .replace(/password=[^\s&"']+/gi, "password=[redacted]");
  }
  if (Array.isArray(value)) return value.map(sanitiseDiagnostic);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, sanitiseDiagnostic(entry)]),
    );
  }
  return value;
}

/** Structured, credential-free diagnostics for a failed catalogue read. */
function describeDatabaseError(error) {
  if (!(error instanceof Error)) {
    return { name: typeof error, message: String(error) };
  }
  const cause = error.cause;
  return sanitiseDiagnostic({
    name: error.name,
    message: error.message.trim() || "(empty error message)",
    code: error.code ?? null,
    clientVersion: error.clientVersion ?? null,
    meta: error.meta ?? null,
    cause:
      cause instanceof Error
        ? { name: cause.name, message: cause.message, code: cause.code ?? null }
        : cause ?? null,
    stack: error.stack ?? null,
  });
}

async function readStateIfAvailable(desiredGroups) {
  let connectionString;
  let target;
  try {
    const approved = assertLocalTestDatabaseUrl();
    connectionString = approved.connectionString;
    target = { host: approved.hostname, database: approved.databaseName };
  } catch (error) {
    return {
      available: false,
      note:
        error instanceof Error
          ? error.message
          : "The local test database target could not be verified, so the stored revision could not be compared.",
      error: describeDatabaseError(error),
    };
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
  try {
    // A real round trip first: `available: true` is only reported once the
    // database has answered a query on this connection.
    await prisma.$queryRawUnsafe("SELECT 1 AS ok");

    const branch = await prisma.branch.findFirst({
      where: { code: BRANCH_CODE },
      select: { id: true },
    });
    const regulation = branch
      ? await prisma.regulation.findUnique({
          where: { code: REGULATION.code },
          select: { id: true },
        })
      : null;

    if (!branch || !regulation) {
      // Reachable but empty: the seed would create the first revision.
      return {
        available: true,
        target,
        storedRevisions: { branch: Boolean(branch), regulation: Boolean(regulation) },
        decision: decidePublication({ published: null, draft: null, desiredGroups }),
      };
    }

    const state = await readRevisionState(prisma, regulation.id, branch.id);
    return {
      available: true,
      target,
      storedRevisions: {
        publishedVersion: state.published?.version ?? null,
        publishedGroups: state.published?.groups.length ?? 0,
        draftVersion: state.draft?.version ?? null,
        draftGroups: state.draft?.groups.length ?? 0,
      },
      decision: decidePublication({
        published: state.published,
        draft: state.draft,
        desiredGroups,
      }),
    };
  } catch (error) {
    return {
      available: false,
      note: "Could not read the stored catalogue from the local test database.",
      target,
      error: describeDatabaseError(error),
    };
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "CSE catalogue seed failed.");
  process.exitCode = 1;
});
