import { readFile, writeFile } from "node:fs/promises";
import { buildCatalogueReport } from "./lib/cse-catalogue-parser.mjs";
import { buildDesiredGroups } from "./lib/catalogue-publication.mjs";

// The source is a transcription, not an independently verified curriculum.
const source = "data/academic-sources/ACADYRA_KTU_2024_CSE_S1-S8_Course_Catalogue.txt";
const destination = "data/academic-catalogue/ktu-2024-cse.json";
const conflicts = new Set(["GXCYT122", "UCSEM129"]);
const report = buildCatalogueReport(await readFile(source, "utf8"));
if (report.totalUnparsed) throw new Error("The CSE transcription contains unparsed rows.");
const groups = buildDesiredGroups(report).sort((left, right) =>
  left.semester - right.semester || (left.code < right.code ? -1 : left.code > right.code ? 1 : 0),
);
const catalogue = {
  branch: "CSE",
  source,
  sourceStatus: "transcription; course facts and alternatives are not independently verified",
  semesters: report.semesters.map((entry) => ({
    semester: entry.semester,
    subjects: entry.seeded.map((subject) => ({
      ...subject,
      ...(subject.code.includes("/") ? { unresolved: "The transcription lists alternative codes in one row." } : {}),
      ...(conflicts.has(subject.code) ? { sourceWarning: "A discrepancy was previously reported for this entry; it has not been independently verified." } : {}),
    })),
    choiceGroups: groups.filter((group) => group.semester === entry.semester),
    unresolvedChoices: entry.unresolvedChoices,
    unresolvedGroups: entry.unresolvedChoiceGroups,
  })),
};
const content = `${JSON.stringify(catalogue, null, 2)}\n`;
if (process.argv.includes("--check")) {
  if ((await readFile(destination, "utf8")).replace(/\r\n/g, "\n") !== content) {
    throw new Error("CSE catalogue is out of date; run node scripts/build-cse-catalogue.mjs");
  }
  console.log("CSE catalogue matches its transcription.");
} else {
  await writeFile(destination, content);
  console.log(`Wrote ${destination}: ${report.totalSeeded} subject rows.`);
}
