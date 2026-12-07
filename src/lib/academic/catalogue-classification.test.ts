import { describe, expect, it } from "vitest";
import { classifySemesterSubjects, type CatalogueGroup } from "./catalogue-classification";

const subjects = [
  { id: "fixed-1", code: "GAMAT401", name: "Mathematics", provisional: false },
  { id: "fixed-2", code: "PCCST402", name: "DBMS", provisional: false },
  { id: "physics", code: "GAPHT121", name: "Physics", provisional: true },
  { id: "chemistry", code: "GXCYT122", name: "Chemistry", provisional: true },
];

function group(overrides: Partial<CatalogueGroup> = {}): CatalogueGroup {
  return {
    id: "group-1",
    code: "S1-S2-COMMON-SLOT-OPTION",
    name: "S1/S2 common-slot option",
    kind: "OPTIONAL",
    semester: 4,
    minimumSelections: 0,
    maximumSelections: 2,
    options: [
      { subjectId: "physics", sourceCode: "GAPHT121" },
      { subjectId: "chemistry", sourceCode: "GXCYT122" },
    ],
    ...overrides,
  };
}

function classify(groups: CatalogueGroup[], semester = 4) {
  return classifySemesterSubjects({ semester, subjects, groups });
}

describe("fixed versus choice classification", () => {
  it("enrolls only subjects outside every choice group as fixed", () => {
    const result = classify([group()]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fixedSubjects.map((subject) => subject.code)).toEqual([
      "GAMAT401",
      "PCCST402",
    ]);
    expect(result.groups[0].options.map((option) => option.code)).toEqual([
      "GAPHT121",
      "GXCYT122",
    ]);
  });

  it("marks catalogue options as provisional so the UI can label them", () => {
    const result = classify([group()]);

    expect(result.ok && result.groups[0].options.every((o) => o.provisional)).toBe(
      true,
    );
  });

  it("fails closed when a provisional subject belongs to no published group", () => {
    const result = classify([]);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toContain("GAPHT121");
    expect(result.message).toContain("incomplete");
  });

  it("excludes a leftover option instead of making it compulsory", () => {
    const result = classify([
      group({
        options: [{ subjectId: "physics", sourceCode: "GAPHT121" }],
        maximumSelections: 1,
      }),
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fixedSubjects.map((subject) => subject.code)).not.toContain(
      "GXCYT122",
    );
    expect(result.warnings[0]).toContain("GXCYT122");
  });

  it("rejects a subject that belongs to two groups", () => {
    const chemistryGroup: CatalogueGroup = {
      id: "group-2",
      code: "MOOC",
      name: "MOOC options",
      kind: "OPTIONAL",
      semester: 4,
      minimumSelections: 0,
      maximumSelections: 1,
      options: [{ subjectId: "physics", sourceCode: "GAPHT121" }],
    };
    const result = classify([
      group({
        options: [
          { subjectId: "physics", sourceCode: "GAPHT121" },
          { subjectId: "chemistry", sourceCode: "GXCYT122" },
        ],
      }),
      chemistryGroup,
    ]);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toContain("more than one choice group");
  });

  it("rejects an option pointing at a subject outside the semester", () => {
    const result = classify([
      group({
        options: [
          { subjectId: "physics", sourceCode: "GAPHT121" },
          { subjectId: "chemistry", sourceCode: "GXCYT122" },
          { subjectId: "other-semester", sourceCode: "PCCST999" },
        ],
      }),
    ]);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toContain("not part of CSE semester 4");
  });

  it("rejects an option with no subject", () => {
    const result = classify([
      group({
        options: [
          { subjectId: "physics", sourceCode: "GAPHT121" },
          { subjectId: "chemistry", sourceCode: "GXCYT122" },
          { subjectId: null, sourceCode: null },
        ],
      }),
    ]);

    expect(result.ok).toBe(false);
  });

  it("rejects invalid selection limits", () => {
    const tooMany = classify([group({ maximumSelections: 5 })]);
    const noOptionsButRequired = classify([group({ options: [] })]);

    expect(tooMany.ok).toBe(false);
    expect(noOptionsButRequired.ok).toBe(false);
  });

  it("keeps an explicitly empty 0/0 group as an unresolved catalogue gap", () => {
    const result = classify([
      group({
        code: "HMC-ELECTIVE",
        name: "HMC Elective (unresolved catalogue slot)",
        options: [],
        minimumSelections: 0,
        maximumSelections: 0,
      }),
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining("GAPHT121")]),
    );
    expect(result.groups).toEqual([
      expect.objectContaining({ code: "HMC-ELECTIVE", unresolved: true }),
    ]);
  });

  it("rejects a group that belongs to another semester", () => {
    const result = classify([group({ semester: 3 })]);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toContain("semester 4");
  });
});
