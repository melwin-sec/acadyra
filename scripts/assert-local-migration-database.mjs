import "dotenv/config";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const localHosts = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "host.docker.internal",
]);

export function assertLocalMigrationDatabaseUrl(value = process.env.MIGRATION_DATABASE_URL) {
  if (!value) {
    throw new Error("MIGRATION_DATABASE_URL is not configured.");
  }

  let hostname;
  try {
    hostname = new URL(value).hostname.toLowerCase();
  } catch {
    throw new Error("MIGRATION_DATABASE_URL is not a valid database URL.");
  }

  if (hostname.includes("supabase")) {
    throw new Error("Refusing migration command: Supabase hosts are never allowed.");
  }

  if (!localHosts.has(hostname)) {
    throw new Error(
      "Refusing migration command: configure MIGRATION_DATABASE_URL for a local PostgreSQL host.",
    );
  }

  return { connectionString: value, hostname };
}

/**
 * Stricter guard for scripts that write or compare the CSE catalogue: the
 * target must be a local host and exactly the `acadyra_test` database. The
 * resolved URL is never logged, so credentials stay out of the output.
 */
export function assertLocalTestDatabaseUrl(value = process.env.MIGRATION_DATABASE_URL) {
  const { connectionString, hostname } = assertLocalMigrationDatabaseUrl(value);
  const databaseName = new URL(connectionString).pathname.replace(/^\/+/, "");

  if (databaseName !== "acadyra_test") {
    throw new Error(
      "Refusing catalogue command: MIGRATION_DATABASE_URL must target the local acadyra_test database.",
    );
  }

  return { connectionString, hostname, databaseName };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const { hostname } = assertLocalMigrationDatabaseUrl();
    console.log(`Migration database host approved: ${hostname}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Migration database host validation failed.");
    process.exitCode = 1;
  }
}
