import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildFreshInstall } from "./build-acadyra-fresh-install.mjs";

const installPath = fileURLToPath(new URL("../ACADYRA_FRESH_INSTALL.sql", import.meta.url));

describe("ACADYRA fresh install", () => {
  it("is deterministic and matches the checked-in combined SQL", () => {
    expect(readFileSync(installPath, "utf8").replace(/\r\n/g, "\n")).toBe(buildFreshInstall());
  });

  it("seeds only attendance-eligible mappings with source-derived types and explicit credit semantics", () => {
    const sql = buildFreshInstall();
    const curriculumInserts = sql
      .split("\n")
      .filter((line) => line.startsWith("INSERT INTO public.curriculum "));
    const subjectInserts = sql
      .split("\n")
      .filter((line) => line.startsWith("INSERT INTO public.subjects "));

    expect(curriculumInserts).toHaveLength(107);
    expect(subjectInserts).toHaveLength(101);
    expect(curriculumInserts.every((line) => !line.includes("OECST"))).toBe(true);
    expect(curriculumInserts.filter((line) => line.includes(",false,'3','conditional',"))).toHaveLength(11);
    expect(curriculumInserts.filter((line) => line.includes(",false,NULL,'unavailable',"))).toHaveLength(1);
    expect(subjectInserts.some((line) => line.includes("'unverified'"))).toBe(false);
    expect(subjectInserts.filter((line) => line.includes(",'theory',false)"))).toHaveLength(79);
    expect(subjectInserts.filter((line) => line.includes(",'practical',false)"))).toHaveLength(11);
    expect(subjectInserts.filter((line) => line.includes(",'combined',false)"))).toHaveLength(11);
    expect(sql).toContain("ARRAY[9,10,9,18,15,16,21,9]");
    expect(sql).toContain('"source_rows":');
    expect(sql).toContain('"excluded_rows":');
    expect(sql).toContain('"application_selection_slot":"PE6"');
    expect(curriculumInserts.filter((line) => line.includes(",'elective','PE6',NULL,")).length).toBe(9);
    expect(curriculumInserts.filter((line) => line.includes("'conflict_review_required'"))).toHaveLength(2);
    expect(sql).toContain("jsonb_array_length(catalogue_metadata->'excluded_rows')");
  });

  it("installs the existing isolated schema and leaves the CSE catalogue hidden", () => {
    const sql = buildFreshInstall();

    expect(sql).toContain("SET ROLE supabase_admin;");
    expect(sql).toContain("CREATE TABLE public.attendance_baselines");
    expect(sql).toContain("CREATE FUNCTION public.foundation_mutate");
    expect(sql).toContain("SET ROLE authenticated;");
    expect(sql).toContain("Draft CSE catalogue is visible to authenticated clients");
    expect(sql).toContain("CREATE TRIGGER profiles_set_updated_at");
    expect(sql).toContain("CREATE TRIGGER attendance_baselines_set_updated_at");
    expect(sql).toContain("Catalogue source row is not verified");
    expect(sql).not.toMatch(/^\s*DROP\s+/mi);
  });
});
