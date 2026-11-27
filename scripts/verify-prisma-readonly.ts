type RuntimePrisma = typeof import("../src/lib/prisma")["prisma"];

export {};

const migrationName = "20261121190000_initial_database";
let failed = false;
let prisma: RuntimePrisma | undefined;

function getErrorCode(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    /^[A-Z0-9_]+$/.test(error.code)
  ) {
    return error.code;
  }

  return undefined;
}

function pass(label: string, detail: string): void {
  console.log(`PASS ${label}: ${detail}`);
}

function fail(label: string, error?: unknown): void {
  failed = true;
  const code = error ? getErrorCode(error) : undefined;
  console.error(`FAIL ${label}${code ? ` [${code}]` : ""}`);
}

async function main(): Promise<void> {
  try {
    const runtime = await import("../src/lib/prisma");
    prisma = runtime.prisma;
  } catch (error) {
    fail("Import existing Prisma singleton", error);
    return;
  }

  try {
    try {
      await prisma.$connect();
      pass("Runtime Prisma connection", "connected using the existing adapter");
    } catch (error) {
      fail("Runtime Prisma connection", error);
      return;
    }

    try {
      const [databaseInfo] = await prisma.$queryRaw<
        Array<{
          database_name: string;
          schema_name: string | null;
          probe: number;
        }>
      >`
        SELECT
          current_database() AS database_name,
          current_schema() AS schema_name,
          1 AS probe
      `;

      if (!databaseInfo || databaseInfo.probe !== 1) {
        fail("Database identity query", new Error("Unexpected result"));
      } else if (databaseInfo.schema_name !== "public") {
        fail("Database identity query");
        console.error(
          `  Connected schema was "${databaseInfo.schema_name ?? "NULL"}", expected "public".`,
        );
      } else {
        pass(
          "Database identity query",
          `database="${databaseInfo.database_name}", schema="${databaseInfo.schema_name}", probe=${databaseInfo.probe}`,
        );
      }
    } catch (error) {
      fail("Database identity query", error);
    }

    const countChecks: Array<[string, () => Promise<number>]> = [
      ["User count", () => prisma!.user.count()],
      ["College count", () => prisma!.college.count()],
      ["Subject count", () => prisma!.subject.count()],
      ["AttendanceRecord count", () => prisma!.attendanceRecord.count()],
    ];

    for (const [label, count] of countChecks) {
      try {
        const result = await count();
        pass(label, `count=${result}`);
      } catch (error) {
        fail(label, error);
      }
    }

    try {
      const migrations = await prisma.$queryRaw<
        Array<{
          migration_name: string;
          finished_at: Date | null;
          rolled_back_at: Date | null;
        }>
      >`
        SELECT migration_name, finished_at, rolled_back_at
        FROM public."_prisma_migrations"
        WHERE migration_name = ${migrationName}
        ORDER BY started_at DESC
        LIMIT 1
      `;

      const migration = migrations[0];
      if (!migration) {
        fail("Initial migration record", new Error("No matching migration row"));
      } else if (
        migration.finished_at === null ||
        migration.rolled_back_at !== null
      ) {
        failed = true;
        console.error(
          `FAIL Initial migration record: finished=${migration.finished_at !== null}, rolled_back=${migration.rolled_back_at !== null}`,
        );
      } else {
        pass(
          "Initial migration record",
          `finished=true, rolled_back=false (${migration.migration_name})`,
        );
      }
    } catch (error) {
      fail("Initial migration record", error);
    }
  } finally {
    if (prisma) {
      try {
        await prisma.$disconnect();
        prisma = undefined;
        pass("Prisma disconnect", "disconnected in finally");
      } catch (error) {
        fail("Prisma disconnect", error);
      }
    }
  }
}

await main();

if (failed) {
  process.exitCode = 1;
}
