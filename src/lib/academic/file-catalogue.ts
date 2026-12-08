import catalogue from "../../../data/academic-catalogue/ktu-2024-cse.json";
import { classifySemesterSubjects, type CatalogueSubject } from "./catalogue-classification";

/** Resolve version-controlled course codes to the existing, stable database IDs. */
export function classifyCseSemester(semester: number, databaseSubjects?: CatalogueSubject[]) {
  const entry = catalogue.semesters.find((item) => item.semester === semester);
  if (!entry) return { ok: false as const, message: "This semester is not in the CSE catalogue." };

  // Codes identify catalogue options; student-owned subject rows carry their own
  // UUIDs and retain names independently of later catalogue edits.
  const available = databaseSubjects ?? entry.subjects.map((subject) => ({
    id: subject.code,
    code: subject.code,
    name: subject.name,
    provisional: subject.category === "common-slot" || subject.category === "elective-option",
  }));
  const databaseByCode = new Map(available.map((subject) => [subject.code, subject]));
  const unresolved = entry.subjects.filter((subject) => "unresolved" in subject);
  const usable = entry.subjects.filter((subject) => !("unresolved" in subject));
  const missing = usable.filter((subject) => !databaseByCode.has(subject.code));
  if (missing.length) {
    return { ok: false as const, message: `CSE semester ${semester} is missing catalogue subjects in the database: ${missing.map((subject) => subject.code).join(", ")}.` };
  }

  const groups = entry.choiceGroups.map((group) => ({
    id: `cse:${semester}:${group.code}`,
    code: group.code,
    name: group.name,
    kind: group.kind as "COMMON_SLOT" | "ELECTIVE" | "PATHWAY" | "OPTIONAL",
    semester,
    minimumSelections: group.minimumSelections,
    maximumSelections: group.maximumSelections,
    options: group.optionCodes.map((code) => ({ subjectId: databaseByCode.get(code)?.id ?? null, sourceCode: code })),
  }));
  const result = classifySemesterSubjects({
    semester,
    subjects: usable.map((subject) => ({
      ...databaseByCode.get(subject.code)!,
      // Classification comes from the checked-in transcription, not mutable database flags.
      provisional: subject.category === "common-slot" || subject.category === "elective-option",
    })),
    groups,
  });
  if (!result.ok) return result;
  return {
    ...result,
    warnings: [
      ...result.warnings,
      ...unresolved.map((subject) => `${subject.code}: alternative course codes need clarification and were not automatically allocated.`),
      ...entry.subjects.filter((subject) => "sourceWarning" in subject).map((subject) => `${subject.code}: a source discrepancy was reported; confirm this subject before selecting it.`),
    ],
  };
}
