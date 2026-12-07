import { isSupportedSemester } from "@/lib/institution";

export interface CatalogueSubjectRow {
  id: string;
  code: string;
  name: string;
  semester: number | null;
}

export interface SemesterSubject {
  id: string;
  code: string;
  name: string;
  semester: number;
}

/**
 * The only subject query ACADYRA is allowed to run for attendance. It is
 * scoped to the fixed CSE branch and the student's semester, so another
 * department's subjects can never be returned.
 */
export function semesterSubjectQuery(
  branchId: string,
  semester: number,
): {
  where: { branchId: string; semester: number };
  select: { id: true; code: true; name: true; semester: true };
  orderBy: [{ code: "asc" }];
} {
  return {
    where: { branchId, semester },
    select: { id: true, code: true, name: true, semester: true },
    orderBy: [{ code: "asc" }],
  };
}

export function resolveSemesterSubjects(
  rows: readonly CatalogueSubjectRow[],
  semester: number,
): SemesterSubject[] {
  if (!isSupportedSemester(semester)) return [];

  const seen = new Set<string>();
  const subjects: SemesterSubject[] = [];

  for (const row of rows) {
    if (row.semester !== semester) continue;
    const code = row.code.trim();
    const name = row.name.trim();
    if (!code || !name || seen.has(code)) continue;
    seen.add(code);
    subjects.push({ id: row.id, code, name, semester });
  }

  return subjects.sort((left, right) => left.code.localeCompare(right.code));
}
