import "dotenv/config";
import pg from "pg";

const migrationName = process.argv[2];

if (!migrationName) {
  console.error("Usage: node scripts/review-prisma-migration.mjs <migration-name>");
  process.exitCode = 1;
} else if (!process.env.MIGRATION_DATABASE_URL) {
  console.error("MIGRATION_DATABASE_URL is not configured.");
  process.exitCode = 1;
} else {
  const client = new pg.Client({
    connectionString: process.env.MIGRATION_DATABASE_URL,
    application_name: "acadyra-migration-readonly-review",
  });

  try {
    await client.connect();
    const result = await client.query(
      `SELECT migration_name,
              finished_at IS NOT NULL AS applied,
              rolled_back_at IS NOT NULL AS rolled_back
       FROM public._prisma_migrations
       WHERE migration_name = $1`,
      [migrationName],
    );
    console.log(JSON.stringify({ migrationHistoryRecord: result.rows[0] ?? null }));
  } finally {
    await client.end();
  }
}
