import { describe, expect, it } from "vitest";
import {
  resolveSemesterSubjects,
  semesterSubjectQuery,
  type CatalogueSubjectRow,
} from "./cse-subjects";

const cseBranchId = "cse-branch-id";

const rows: CatalogueSubjectRow[] = [
  { id: "3", code: "PCCST303", name: "Data Structures and Algorithms", semester: 3 },
  { id: "1", code: "GAMAT301", name: "Mathematics for Information Science-3", semester: 3 },
  { id: "2", code: "PCCST302", name: "Theory of Computation", semester: 3 },
  { id: "4", code: "PCCST402", name: "Database Management Systems", semester: 4 },
  { id: "5", code: "GAMAT301", name: "Duplicate semester three entry", semester: 3 },
  { id: "6", code: "", name: "Missing code", semester: 3 },
];

describe("CSE semester subject resolution", () => {
  it("always queries the fixed CSE branch and the student's semester", () => {
    const query = semesterSubjectQuery(cseBranchId, 3);

    expect(query.where).toEqual({ branchId: cseBranchId, semester: 3 });
    expect(query.select).toEqual({
      id: true,
      code: true,
      name: true,
      semester: true,
    });
  });

  it("returns only subjects for the requested semester, sorted by code", () => {
    expect(resolveSemesterSubjects(rows, 3)).toEqual([
      {
        id: "1",
        code: "GAMAT301",
        name: "Mathematics for Information Science-3",
        semester: 3,
      },
      {
        id: "2",
        code: "PCCST302",
        name: "Theory of Computation",
        semester: 3,
      },
      {
        id: "3",
        code: "PCCST303",
        name: "Data Structures and Algorithms",
        semester: 3,
      },
    ]);
  });

  it("never returns another semester's subjects", () => {
    const result = resolveSemesterSubjects(rows, 3);

    expect(result.some((subject) => subject.code === "PCCST402")).toBe(false);
  });

  it("rejects unsupported semesters instead of returning every subject", () => {
    expect(resolveSemesterSubjects(rows, 9)).toEqual([]);
    expect(resolveSemesterSubjects(rows, 0)).toEqual([]);
  });

  it("drops rows without a usable code or name", () => {
    const result = resolveSemesterSubjects(rows, 3);

    expect(result.map((subject) => subject.code)).not.toContain("");
  });
});
