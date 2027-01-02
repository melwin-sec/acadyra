import type { Database } from "./database.types";

type Baseline = Pick<Database["public"]["Tables"]["attendance_baselines"]["Row"],
  "id" | "student_subject_id" | "cutoff_date" | "total_classes" | "attended_classes">;

function isBaseline(value: unknown): value is Baseline {
  return typeof value === "object" && value !== null &&
    "id" in value && typeof value.id === "string" && value.id.length > 0 &&
    "student_subject_id" in value && typeof value.student_subject_id === "string" &&
    "cutoff_date" in value && typeof value.cutoff_date === "string" &&
    "total_classes" in value && typeof value.total_classes === "number" &&
    Number.isSafeInteger(value.total_classes) && value.total_classes >= 0 &&
    "attended_classes" in value && typeof value.attended_classes === "number" &&
    Number.isSafeInteger(value.attended_classes) && value.attended_classes >= 0 &&
    value.attended_classes <= value.total_classes;
}

/** Normalize the owner-scoped relationship while preserving the audit ID. */
export function collectAttendanceBaselines(subjects: readonly { id: string; baselines: unknown }[]): Baseline[] | null {
  const result: Baseline[] = [];
  const subjectIds = new Set<string>();
  const baselineIds = new Set<string>();
  for (const subject of subjects) {
    if (subjectIds.has(subject.id)) return null;
    subjectIds.add(subject.id);
    const relation = subject.baselines;
    const values = relation === null ? [] : Array.isArray(relation) ? relation : [relation];
    if (values.length > 1) return null;
    for (const value of values) {
      if (!isBaseline(value) || value.student_subject_id !== subject.id || baselineIds.has(value.id)) return null;
      baselineIds.add(value.id);
      result.push(value);
    }
  }
  return result;
}
