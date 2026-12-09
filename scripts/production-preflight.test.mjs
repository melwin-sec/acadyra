import { describe, expect, it, vi } from "vitest";
import { inspect, validateHistory, validateTarget, verifyMigrationFiles } from "./production-preflight.mjs";
import { readdir } from "node:fs/promises";

const ref = "yydcpkktnfeknzdvzurs";
const url = `postgresql://reviewer:example@db.${ref}.supabase.co:5432/postgres?sslmode=verify-full`;

describe("production read-only preflight", () => {
  it("requires the exact confirmed direct host and verified TLS", () => {
    expect(validateTarget(url, ref)).toBe(url);
    const pooler = `postgresql://reader.${ref}:example@aws-1-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=verify-full`;
    expect(validateTarget(pooler, ref)).toBe(pooler);
    for (const bad of [
      url.replace(ref, "abcdefghijklmnopqrst"),
      url.replace(`db.${ref}.supabase.co`, "localhost"),
      url.replace("verify-full", "require"),
      `${url}&sslmode=disable`,
      `${url}&options=-csearch_path=public`,
      url.replace("/postgres?", "/other?"),
      pooler.replace(`reader.${ref}`, "reader.anotherproject"),
    ]) expect(() => validateTarget(bad, ref)).toThrow();
    expect(() => validateTarget(url, "unconfirmed")).toThrow();
  });

  it("refuses unexpected or incomplete migration history", () => {
    expect(() => validateHistory([])).toThrow();
    expect(() => validateHistory(Array.from({ length: 6 }, () => ({ migration_name: "wrong" })))).toThrow();
  });

  it("checks the versioned migration file hashes", async () => {
    await expect(verifyMigrationFiles()).resolves.toBeUndefined();
  });

  it("rolls back the read-only transaction if history is unexpected", async () => {
    const query = vi.fn().mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] });
    await expect(inspect({ query })).rejects.toThrow("Migration history");
    expect(query.mock.calls[0][0]).toContain("READ ONLY");
    expect(query.mock.calls.at(-1)[0]).toBe("ROLLBACK");
  });

  it("accepts the expected history and rejects a conflict without writing", async () => {
    const root = new URL("../prisma/migrations/", import.meta.url);
    const names = (await readdir(root, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort().slice(0, 6);
    const checksums = ["959115cd042609df35a402358b6dc48b10e2ae4b4e10336b4d0d21617dc49fe0", "199311ea86c2ae9eaf8ccd458c7cdd47410c5a3607836d81af3bb3d9d55b3384", "dfc4c1c268c28ed05cea6061a3142dffcae94487620e121fdbcc934327cc4bad", "597d08caed446ad7855fac7f65a545e0a1f3211cc59b2804158bc3e29adfbc0b", "0b76b584df3cf048e0c9f60d5875e2d903f31ff7395a005a0be637eaa4118114", "a96dd26a6326ba4c0ae00f0637922b9b01457420318bd08ff879f0309c4680e6"];
    const rows = names.map((name, index) => ({
      migration_name: name,
      checksum: checksums[index],
      finished_at: new Date(), rolled_back_at: null, applied_steps_count: 1,
    }));
    validateHistory(rows);
    expect(() => validateHistory([{ ...rows[0], rolled_back_at: new Date() }, ...rows.slice(1)])).toThrow();
    const report = { database: "postgres", postgres_major: 17, invalid_enrollments: 0, duplicate_subject_contexts: 0,
      duplicate_attendance: 0, invalid_session_times: 0, ambiguous_timetable_entries: 0,
      unexpected_cancelled_enum: 0, unexpected_profile_columns: 0, unexpected_new_tables: 0 };
    const fingerprints = [
      ["columns", 222, "cab2f33bcfac9ebe53400b89fbb4e9d6"], ["constraints", 84, "25e6307dd87bcd25153227524211d8ea"],
      ["enums", 56, "a4ffce509aebe30464954df463f267e5"], ["functions", 5, "2a62ac77f00e0d83a0f684970a283bb7"],
      ["indexes", 85, "4228f9ab78e4a1adfdc700fcff22b8aa"], ["triggers", 5, "980fb3155a1114049921959ee52669f2"],
    ].map(([kind, total, fingerprint]) => ({ kind, total, fingerprint }));
    const query = vi.fn().mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows }).mockResolvedValueOnce({ rows: fingerprints }).mockResolvedValueOnce({ rows: [report] }).mockResolvedValueOnce({ rows: [] });
    await expect(inspect({ query })).resolves.toEqual(report);
    expect(query.mock.calls.map(([sql]) => sql.trim().split(/\s+/)[0])).toEqual(["BEGIN", "SELECT", "WITH", "SELECT", "ROLLBACK"]);
    const conflict = vi.fn().mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows }).mockResolvedValueOnce({ rows: fingerprints }).mockResolvedValueOnce({ rows: [{ ...report, duplicate_attendance: 1 }] }).mockResolvedValueOnce({ rows: [] });
    await expect(inspect({ query: conflict })).rejects.toThrow("incompatible database state");
    expect(conflict.mock.calls.at(-1)[0]).toBe("ROLLBACK");
    const drift = vi.fn().mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows }).mockResolvedValueOnce({ rows: fingerprints.slice(1) }).mockResolvedValueOnce({ rows: [] });
    await expect(inspect({ query: drift })).rejects.toThrow("schema drift");
    expect(drift.mock.calls.at(-1)[0]).toBe("ROLLBACK");
  });
});
