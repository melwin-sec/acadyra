import type { CatalogueSubject } from "@/lib/academic/catalogue-contract";

export interface CatalogueSubjectFilters {
  query: string;
  semester: number | null;
}

export function filterAcademicSubjects(
  subjects: readonly CatalogueSubject[],
  filters: CatalogueSubjectFilters,
): CatalogueSubject[] {
  const searchTerm = filters.query.trim().toLowerCase();

  return subjects.filter((subject) => {
    const matchesSearch = [subject.name, subject.code].some((value) =>
      value.toLowerCase().includes(searchTerm),
    );
    const matchesSemester =
      filters.semester === null || subject.semester === filters.semester;

    return matchesSearch && matchesSemester;
  });
}
