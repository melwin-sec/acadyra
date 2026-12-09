import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { inspectPostflight } from "./production-postflight.mjs";

const baseline = ["959115cd042609df35a402358b6dc48b10e2ae4b4e10336b4d0d21617dc49fe0", "199311ea86c2ae9eaf8ccd458c7cdd47410c5a3607836d81af3bb3d9d55b3384", "dfc4c1c268c28ed05cea6061a3142dffcae94487620e121fdbcc934327cc4bad", "597d08caed446ad7855fac7f65a545e0a1f3211cc59b2804158bc3e29adfbc0b", "0b76b584df3cf048e0c9f60d5875e2d903f31ff7395a005a0be637eaa4118114", "a96dd26a6326ba4c0ae00f0637922b9b01457420318bd08ff879f0309c4680e6"];

async function historyRows() {
  const root = new URL("../prisma/migrations/", import.meta.url);
  const names = (await readdir(root, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  return Promise.all(names.map(async (name, i) => ({
    migration_name: name,
    checksum: i < 6 ? baseline[i] : createHash("sha256").update(await readFile(new URL(`${name}/migration.sql`, root))).digest("hex"),
    finished_at: new Date(), rolled_back_at: null, applied_steps_count: 1,
  })));
}

describe("production postflight", () => {
  it("returns aggregate results in a read-only transaction", async () => {
    const report = { database: "postgres", postgres_major: 17, client_roles: 2, application_functions: 8, mismatched_enrollments: 0,
      mismatched_records: 0, mismatched_corrections: 0, mismatched_baselines: 0, mismatched_baseline_revisions: 0,
      mismatched_timetable_entries: 0, mismatched_timetable_exceptions: 0, client_table_grants: 0, client_function_grants: 0 };
    const query = vi.fn().mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: await historyRows() }).mockResolvedValueOnce({ rows: [report] }).mockResolvedValueOnce({ rows: [] });
    await expect(inspectPostflight({ query })).resolves.toEqual(report);
    expect(query.mock.calls[0][0]).toContain("READ ONLY");
    expect(query.mock.calls.at(-1)[0]).toBe("ROLLBACK");
  });

  it("fails closed on lost records, unsafe grants, and unexpected history", async () => {
    const history = await historyRows();
    for (const change of [{ mismatched_records: 1 }, { client_table_grants: 1 }, { client_roles: 1 }, { application_functions: 7 }, { legacy_records: 2, personal_records: 3 }]) {
      const report = { database: "postgres", postgres_major: 17, client_roles: 2, application_functions: 8, mismatched_enrollments: 0,
        mismatched_records: 0, mismatched_corrections: 0, mismatched_baselines: 0, mismatched_baseline_revisions: 0,
        mismatched_timetable_entries: 0, mismatched_timetable_exceptions: 0, client_table_grants: 0, client_function_grants: 0, ...change };
      const query = vi.fn().mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: history }).mockResolvedValueOnce({ rows: [report] }).mockResolvedValueOnce({ rows: [] });
      await expect(inspectPostflight({ query })).rejects.toThrow("mismatch");
      expect(query.mock.calls.at(-1)[0]).toBe("ROLLBACK");
    }
    const query = vi.fn().mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: history.slice(0, 8) }).mockResolvedValueOnce({ rows: [] });
    await expect(inspectPostflight({ query })).rejects.toThrow("history");
    expect(query.mock.calls.at(-1)[0]).toBe("ROLLBACK");
  });
});
