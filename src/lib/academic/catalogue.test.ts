import { describe, expect, it } from "vitest";
import type { CatalogueSubject } from "./catalogue-contract";
import { filterAcademicSubjects } from "./catalogue";

const subjects: CatalogueSubject[] = [
  {
    id: "subject-1",
    code: "CS101",
    name: "Foundations of Computing",
    credits: 4,
    semester: 1,
    isMandatory: true,
    effectiveFrom: "2024-01-01",
    category: null,
    categoryVerificationStatus: "unavailable",
    verificationStatus: "unverified",
    verification: {
      identity: "unverified",
      curriculum: "unverified",
      regulation: "unverified",
    },
    sources: [],
  },
  {
    id: "subject-2",
    code: "MA202",
    name: "Applied Mathematics",
    credits: 3,
    semester: 2,
    isMandatory: false,
    effectiveFrom: "2019-01-01",
    category: null,
    categoryVerificationStatus: "unavailable",
    verificationStatus: "unverified",
    verification: {
      identity: "unverified",
      curriculum: "unverified",
      regulation: "unverified",
    },
    sources: [],
  },
];

describe("filterAcademicSubjects", () => {
  it("filters by title or code without changing catalogue data", () => {
    expect(
      filterAcademicSubjects(subjects, { query: " cs101 ", semester: null }),
    ).toEqual([subjects[0]]);
  });

  it("filters by the selected semester", () => {
    expect(
      filterAcademicSubjects(subjects, { query: "", semester: 2 }),
    ).toEqual([subjects[1]]);
  });

  it("returns an empty result for a non-matching query", () => {
    expect(
      filterAcademicSubjects(subjects, {
        query: "not-in-catalogue",
        semester: null,
      }),
    ).toEqual([]);
  });
});
