import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  assertLocalMigrationDatabaseUrl,
  assertLocalTestDatabaseUrl,
} from "./assert-local-migration-database.mjs";

describe("assertLocalMigrationDatabaseUrl", () => {
  it("enforces the guard when invoked as a command", () => {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL("./assert-local-migration-database.mjs", import.meta.url))], {
      encoding: "utf8",
      env: { ...process.env, DOTENV_CONFIG_PATH: fileURLToPath(new URL("./nonexistent-test-env", import.meta.url)), MIGRATION_DATABASE_URL: "postgresql://ci@db.example.invalid/acadyra_test" },
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/local PostgreSQL host/);
  });
  it("accepts a local PostgreSQL host", () => {
    expect(
      assertLocalMigrationDatabaseUrl(
        "postgresql://postgres:secret@localhost:5432/acadyra_test",
      ).hostname,
    ).toBe("localhost");
  });

  it("rejects a missing URL", () => {
    expect(() => assertLocalMigrationDatabaseUrl("")).toThrow(/not configured/);
  });

  it("rejects Supabase hosts", () => {
    expect(() =>
      assertLocalMigrationDatabaseUrl(
        "postgresql://postgres:secret@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
      ),
    ).toThrow(/Supabase/);
  });

  it("rejects remote hosts", () => {
    expect(() =>
      assertLocalMigrationDatabaseUrl(
        "postgresql://postgres:secret@db.example.com:5432/acadyra_test",
      ),
    ).toThrow(/local PostgreSQL host/);
  });
});

describe("assertLocalTestDatabaseUrl", () => {
  it("accepts localhost/acadyra_test", () => {
    const approved = assertLocalTestDatabaseUrl(
      "postgresql://postgres:secret@localhost:5432/acadyra_test",
    );
    expect(approved).toMatchObject({
      hostname: "localhost",
      databaseName: "acadyra_test",
    });
  });

  it("rejects another database on a local host", () => {
    expect(() =>
      assertLocalTestDatabaseUrl(
        "postgresql://postgres:secret@localhost:5432/postgres",
      ),
    ).toThrow(/acadyra_test/);
  });

  it("rejects Supabase even when the database name matches", () => {
    expect(() =>
      assertLocalTestDatabaseUrl(
        "postgresql://postgres:secret@aws-0-ap-south-1.pooler.supabase.com:5432/acadyra_test",
      ),
    ).toThrow(/Supabase/);
  });
});
