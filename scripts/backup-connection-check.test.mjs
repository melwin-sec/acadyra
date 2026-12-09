import { describe, expect, it, vi } from "vitest";
import { backupTarget, inspectBackupRole } from "./backup-connection-check.mjs";

describe("backup connection verification", () => {
  it("accepts only the expected direct or session-pooler project and forces TLS configuration", () => {
    const direct = backupTarget("postgresql://readonly:example@db.yydcpkktnfeknzdvzurs.supabase.co:5432/postgres?sslmode=require");
    expect(direct.category).toBe("direct");
    expect(direct.connectionString).not.toContain("sslmode");
    expect(backupTarget("postgresql://reader.yydcpkktnfeknzdvzurs:example@aws-1-ap-south-1.pooler.supabase.com:5432/postgres").category).toBe("session pooler");
    for (const value of ["postgresql://x:y@localhost:5432/postgres", "postgresql://x:y@aws-1-ap-south-1.pooler.supabase.com:5432/postgres", "postgresql://x:y@db.yydcpkktnfeknzdvzurs.supabase.co:6543/postgres", "postgresql://x:y@db.yydcpkktnfeknzdvzurs.supabase.co/postgres?options=bad"]) expect(() => backupTarget(value)).toThrow();
  });

  it("checks role permissions in a read-only transaction and always rolls back", async () => {
    const report = { database: "postgres", postgres_major: 17, administrative_role: true, bypasses_rls: true, writable_or_owned_tables: 30 };
    const query = vi.fn().mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [report] }).mockResolvedValueOnce({ rows: [] });
    await expect(inspectBackupRole({ query })).resolves.toEqual(report);
    expect(query.mock.calls[0][0]).toBe("BEGIN TRANSACTION READ ONLY");
    expect(query.mock.calls.at(-1)[0]).toBe("ROLLBACK");
  });
});
