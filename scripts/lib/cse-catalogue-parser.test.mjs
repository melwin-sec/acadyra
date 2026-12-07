import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  buildCatalogueReport,
  buildChoiceGroups,
  COMMON_SLOT,
  ELECTIVE_OPTION,
  ELECTIVE_SLOT,
  FIXED,
  parseCatalogue,
  PROJECT,
  SEMINAR,
  VARIABLE_ACTIVITY,
} from "./cse-catalogue-parser.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const sourcePath = path.join(
  here,
  "..",
  "..",
  "data",
  "academic-sources",
  "ACADYRA_KTU_2024_CSE_S1-S8_Course_Catalogue.txt",
);

function catalogue(markdown, semester = 8) {
  return parseCatalogue(
    ["ACADYRA catalogue", `SEMESTER ${semester} (S${semester})`, ...markdown].join(
      "\n",
    ),
  );
}

describe("catalogue parser: alternative codes", () => {
  it("keeps one subject for CODE1 / CODE2 rows and preserves both codes", () => {
    const { rows } = catalogue([
      "UEHUT803 / UEHUM803 — Organizational Behavior and Business Communication",
    ]);

    expect(rows).toHaveLength(1);
    expect(rows[0].codes).toEqual(["UEHUT803", "UEHUM803"]);
    expect(rows[0].code).toBe("UEHUT803 / UEHUM803");
    expect(rows[0].name).toBe(
      "Organizational Behavior and Business Communication",
    );
    expect(rows[0].category).toBe(FIXED);
    expect(rows[0].seeded).toBe(true);
  });

  it("does not create duplicate subjects for three-code project rows", () => {
    const { rows } = catalogue([
      "PCCSP806 / PCCSI806 / PCCSJ806 — Major Project / Internship / Major Project Phase-II",
    ]);

    expect(rows).toHaveLength(1);
    expect(rows[0].codes).toHaveLength(3);
    expect(rows[0].category).toBe(PROJECT);
    expect(rows[0].seeded).toBe(true);
  });
});

describe("catalogue parser: categories", () => {
  it("keeps a fixed course whose title carries a bracketed annotation", () => {
    const { rows } = catalogue(
      ["GAPHT121 — Physics for Information Science [S1/S2 common-slot option]"],
      1,
    );

    expect(rows[0].category).toBe(COMMON_SLOT);
    expect(rows[0].seeded).toBe(true);
    expect(rows[0].provisional).toBe(true);
    expect(rows[0].name).toBe("Physics for Information Science");
    expect(rows[0].annotations).toEqual(["S1/S2 common-slot option"]);
  });

  it("classifies seminar and project rows as attendance subjects", () => {
    const { rows } = catalogue([
      "PCCSS705 — Seminar",
      "PCCSP608 — Mini Project: Socially Relevant Project",
    ]);

    expect(rows.map((row) => row.category)).toEqual([SEMINAR, PROJECT]);
    expect(rows.every((row) => row.seeded)).toBe(true);
  });

  it("never seeds an elective slot placeholder", () => {
    const { rows } = catalogue(["PECST41N — Programme Elective 1 (PE-1 slot)"]);

    expect(rows[0].category).toBe(ELECTIVE_SLOT);
    expect(rows[0].seeded).toBe(false);
  });

  it("never seeds a variable activity", () => {
    const { rows } = catalogue([
      "VAC — Remedial/Minor Course [variable course; no fixed subject code in curriculum row]",
      "S5/S6 — Industrial Visit / Industrial Training [curriculum activity; no course code]",
    ]);

    expect(rows.map((row) => row.category)).toEqual([
      VARIABLE_ACTIVITY,
      VARIABLE_ACTIVITY,
    ]);
    expect(rows.every((row) => row.seeded === false)).toBe(true);
  });
});

describe("catalogue parser: choice groups", () => {
  it("turns an elective block into one slot with seeded option subjects", () => {
    const { rows, choices } = catalogue([
      "PECST41N — Programme Elective 1 (PE-1 slot)",
      "PROGRAMME ELECTIVE 1 — PECST41N (slot E; choose an approved listed course)",
      "PECST411 — Software Engineering",
      "PECST412 — Pattern Recognition",
    ]);
    const { groups } = buildChoiceGroups(rows, choices ?? []);
    const options = rows.filter((row) => row.category === ELECTIVE_OPTION);

    expect(options).toHaveLength(2);
    expect(options.every((row) => row.seeded)).toBe(true);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      code: "PECST41N",
      name: "Programme Elective 1",
      kind: "ELECTIVE",
      slot: "E",
      minimumSelections: 1,
      maximumSelections: 1,
    });
    expect(groups[0].options.map((option) => option.code)).toEqual([
      "PECST411",
      "PECST412",
    ]);
  });

  it("does not turn uncoded elective areas into selectable subjects", () => {
    const { rows, choices } = catalogue([
      "HMC ELECTIVE OPTIONS (slot I; curriculum lists course areas, not individual codes)",
      "Project Management: Planning, Execution, Evaluation and Control",
    ]);
    const { groups, unresolved } = buildChoiceGroups(rows, choices);

    expect(groups).toHaveLength(0);
    expect(unresolved).toEqual([
      expect.objectContaining({ name: "HMC Elective" }),
    ]);
  });

  it("marks a named HMC slot as a single required choice", () => {
    const { rows, choices } = catalogue(
      [
        "UCHUT346 — Economics for Engineers [S3/S4 HMC slot]",
        "UCHUT347 — Engineering Ethics and Sustainable Development [S3/S4 HMC slot]",
      ],
      3,
    );
    const { groups } = buildChoiceGroups(rows, choices);

    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      kind: "COMMON_SLOT",
      minimumSelections: 1,
      maximumSelections: 1,
    });
    expect(groups[0].options).toHaveLength(2);
  });

  it("keeps catalogue options without a stated count optional", () => {
    const { rows, choices } = catalogue(
      [
        "UCHWT127 — Health and Wellness [S1/S2 common-slot option]",
        "UCHUT128 — Life Skills and Professional Communication [S1/S2 common-slot option]",
      ],
      1,
    );
    const { groups } = buildChoiceGroups(rows, choices);

    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      kind: "OPTIONAL",
      minimumSelections: 0,
      maximumSelections: 2,
    });
  });

  it("never creates a group from a semester heading or footer", () => {
    const { groups } = buildChoiceGroups([], []);

    expect(groups).toEqual([]);
  });
});

describe("catalogue parser: reporting", () => {
  it("reports every unparsed row with its original text and a reason", () => {
    const { unparsed } = catalogue(["garbage line without a code"]);

    expect(unparsed).toEqual([
      {
        semester: 8,
        line: "garbage line without a code",
        reason: "row does not match any supported catalogue pattern",
      },
    ]);
  });

  it("parses the real transcript with every row classified", () => {
    const text = readFileSync(sourcePath, "utf8");
    const report = buildCatalogueReport(text);
    const s3 = report.semesters.find((entry) => entry.semester === 3);
    const s7 = report.semesters.find((entry) => entry.semester === 7);
    const s8 = report.semesters.find((entry) => entry.semester === 8);

    expect(report.totalUnparsed).toBe(0);
    expect(report.totalSeeded).toBe(128);
    expect(report.totalChoiceGroups).toBe(15);
    expect(report.totalUnresolvedChoiceGroups).toBe(1);
    expect(report.seededBySemester).toEqual({
      S1: 10,
      S2: 11,
      S3: 9,
      S4: 18,
      S5: 16,
      S6: 21,
      S7: 27,
      S8: 16,
    });
    expect(s3.choiceGroups).toEqual([
      expect.objectContaining({ kind: "COMMON_SLOT", maximumSelections: 1 }),
    ]);
    expect(s7.choiceGroups.map((group) => group.code)).toEqual([
      "PECST74N",
      "PECST75N",
      "OECST72N",
    ]);
    expect(s7.unresolvedChoiceGroups).toHaveLength(1);
    expect(s8.choiceGroups).toHaveLength(2);
    for (const subject of report.semesters.flatMap((entry) => entry.seeded)) {
      expect(subject.code.endsWith("N")).toBe(false);
    }
  });
});
