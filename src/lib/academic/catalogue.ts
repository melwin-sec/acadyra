import type {
  AcademicCatalogue,
  AcademicSubject,
} from "@/lib/academic/model";

export interface AcademicSubjectFilters {
  query: string;
  semesterId: string;
  category: string;
}

export function filterAcademicSubjects(
  subjects: readonly AcademicSubject[],
  filters: AcademicSubjectFilters,
): AcademicSubject[] {
  const searchTerm = filters.query.trim().toLowerCase();

  return subjects.filter((subject) => {
    const matchesSearch =
      searchTerm.length === 0 ||
      [subject.title.value, subject.code.value].some((value) =>
        value?.toLowerCase().includes(searchTerm),
      );
    const matchesSemester =
      filters.semesterId === "all" ||
      subject.semesterId === filters.semesterId;
    const matchesCategory =
      filters.category === "all" ||
      subject.category.value === filters.category;

    return matchesSearch && matchesSemester && matchesCategory;
  });
}

export const academicCatalogue = {
  availability: "unavailable",
  sources: [],
  schemes: [],
  programmes: [],
  semesters: [],
  subjects: [],
} satisfies AcademicCatalogue;
