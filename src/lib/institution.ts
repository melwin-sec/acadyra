/**
 * ACADYRA is scoped to one college and one department. These values are the
 * single source of truth for the attendance tracker; changing college or
 * department support starts here.
 */
export const ACADYRA_INSTITUTION = {
  college: {
    name: "Mangalam College of Engineering",
  },
  department: {
    name: "Computer Science and Engineering",
    code: "CSE",
    branchCode: "CS",
    branchCodeAliases: ["CS", "CSE"],
  },
  programme: {
    name: "B.Tech",
    code: "BTECH",
  },
  regulation: {
    name: "KTU B.Tech Curriculum 2024",
    code: "KTU-2024",
  },
  groups: ["A", "B"],
  semesters: [1, 2, 3, 4, 5, 6, 7, 8],
  /**
   * Attendance dates are calendar dates in the college's local time zone.
   * They are stored as date-only values and never converted across zones.
   */
  timeZone: "Asia/Kolkata",
} as const;

export type StudentGroup = (typeof ACADYRA_INSTITUTION.groups)[number];

export function isStudentGroup(value: unknown): value is StudentGroup {
  return (
    typeof value === "string" &&
    (ACADYRA_INSTITUTION.groups as readonly string[]).includes(value)
  );
}

export function isSupportedSemester(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    (ACADYRA_INSTITUTION.semesters as readonly number[]).includes(value)
  );
}
