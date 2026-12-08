import { describe, expect, it } from "vitest";
import catalogue from "../../../data/academic-catalogue/ktu-2024-cse.json";
import { classifyCseSemester } from "./file-catalogue";

describe("checked-in CSE catalogue", () => {
  for (const entry of catalogue.semesters) {
    it(`keeps choices separate from compulsory subjects in S${entry.semester}`, () => {
      const subjects = entry.subjects.map((subject) => ({
        id: subject.code,
        code: subject.code,
        name: subject.name,
        provisional: false,
      }));
      const result = classifyCseSemester(entry.semester, subjects);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const options = new Set(result.groups.flatMap((group) => group.options.map((option) => option.subjectId)));
      expect(result.fixedSubjects.every((subject) => !options.has(subject.subjectId))).toBe(true);
      expect(result.fixedSubjects.every((subject) => !subject.code.includes("/"))).toBe(true);
      for (const group of entry.choiceGroups) {
        expect(result.groups.find((item) => item.code === group.code)?.options.map((option) => option.code).sort()).toEqual([...group.optionCodes].sort());
      }
    });
  }

  it("fails closed if a catalogue subject is missing", () => {
    const result = classifyCseSemester(1, []);
    expect(result.ok).toBe(false);
  });

  it("excludes unresolved combined codes and reports them", () => {
    const entry = catalogue.semesters.find((semester) => semester.semester === 8)!;
    const result = classifyCseSemester(8, entry.subjects.map((subject) => ({ id: subject.code, code: subject.code, name: subject.name, provisional: false })));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.warnings.some((warning) => warning.includes("PCCSP806"))).toBe(true);
      expect(result.fixedSubjects.some((subject) => subject.code.includes("PCCSP806"))).toBe(false);
    }
  });

  it("warns about previously reported discrepancies without making options compulsory", () => {
    const entry = catalogue.semesters[0];
    const result = classifyCseSemester(1, entry.subjects.map((subject) => ({ id: subject.code, code: subject.code, name: subject.name, provisional: false })));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.warnings.some((warning) => warning.includes("GXCYT122"))).toBe(true);
      expect(result.warnings.some((warning) => warning.includes("UCSEM129"))).toBe(true);
      expect(result.fixedSubjects.some((subject) => subject.code === "GXCYT122" || subject.code === "UCSEM129")).toBe(false);
    }
  });
});
