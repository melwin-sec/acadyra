import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync(new URL("../../../database/foundation-v2/account-deletion-candidate.sql", import.meta.url), "utf8");
describe("staged account deletion SQL contracts (not execution tests)", () => {
  it("removes only explicitly scoped personal tables in dependency order", () => {
    expect([...sql.matchAll(/DELETE FROM public\.(\w+) WHERE (\w+) = p_user;/g)].map(m => [m[1], m[2]])).toEqual([
      ["attendance_changes", "user_id"], ["attendance", "user_id"],
      ["attendance_baselines", "user_id"], ["timetable_exceptions", "user_id"],
      ["timetable", "user_id"], ["student_subjects", "user_id"],
      ["student_semesters", "user_id"], ["profiles", "id"],
    ]);
    expect(sql.match(/\bDELETE FROM\b/g)).toHaveLength(8);
    expect(sql).toContain("actor_user_id = p_user AND user_id <> p_user");
  });
  it("does not expose an elevated deletion endpoint", () => {
    expect(sql).toContain("SECURITY INVOKER");
    expect(sql).toContain("SET search_path = pg_catalog");
    expect(sql).toContain("FROM PUBLIC, anon, authenticated, service_role, foundation_writer;");
    expect(sql).not.toMatch(/SECURITY DEFINER|GRANT EXECUTE|ON DELETE CASCADE/i);
    expect(sql).toContain("IF p_user IS NULL");
  });
  it("retains transaction and write locking safeguards", () => {
    expect(sql).toContain("BEGIN;");
    expect(sql).toContain("COMMIT;");
    expect(sql).toContain("pg_advisory_xact_lock(hashtextextended(p_user::text, 52705))");
    expect(sql).toContain("IN SHARE ROW EXCLUSIVE MODE");
  });
});
