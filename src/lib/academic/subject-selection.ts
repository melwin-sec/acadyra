import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  CatalogueIncompleteError,
  classifySemesterSubjects,
  type CatalogueGroup,
} from "./catalogue-classification";
import {
  buildSemesterHistory,
  type EnrollmentHistoryStatus,
  type SemesterHistoryEntry,
} from "./enrollment-history";
import {
  isSelectionPending,
  planEnrollmentWrites,
  validateSelections,
  type SelectionGroup,
  type SelectionMap,
  type SelectionOption,
} from "./selection-rules";
import {
  ensureAttendanceTerm,
  ensureCourseOffering,
  ensureStudentEnrollment,
  ensureTermRegistration,
} from "./attendance-enrollment";

export { CatalogueIncompleteError };

export class StudentProfileRequiredError extends Error {
  constructor() {
    super("Set up your student profile before choosing subjects.");
    this.name = "StudentProfileRequiredError";
  }
}

export class SelectionSemesterLockedError extends Error {
  constructor() {
    super("Only your current semester's subject selections can be changed.");
    this.name = "SelectionSemesterLockedError";
  }
}

export class SelectionValidationError extends Error {
  constructor(
    message: string,
    readonly groupId?: string,
  ) {
    super(message);
    this.name = "SelectionValidationError";
  }
}

export interface SemesterCataloguePlan {
  semester: number;
  fixedSubjects: SelectionOption[];
  groups: SelectionGroup[];
  /** Catalogue gaps that did not block the plan but must be shown. */
  warnings: string[];
}

export interface SemesterSubjectPlan extends SemesterCataloguePlan {
  selected: SelectionMap;
}

const subjectSelect = {
  id: true,
  code: true,
  name: true,
  provisional: true,
} satisfies Prisma.SubjectSelect;

async function findPublishedCurriculumId(
  branchId: string,
): Promise<string | null> {
  const curriculum = await prisma.curriculum.findFirst({
    where: { branchId, status: "PUBLISHED" },
    orderBy: { version: "desc" },
    select: { id: true },
  });
  return curriculum?.id ?? null;
}

/**
 * Published choice groups for one semester, in the raw shape the classifier
 * validates. Groups are never filtered out here: an empty published group is a
 * declared catalogue gap and a malformed one must fail classification.
 */
async function loadSemesterGroups(
  curriculumId: string,
  semester: number,
): Promise<CatalogueGroup[]> {
  const rows = await prisma.curriculumChoiceGroup.findMany({
    where: {
      curriculumId,
      semester,
      publicationStatus: "PUBLISHED",
    },
    orderBy: [{ code: "asc" }],
    select: {
      id: true,
      code: true,
      name: true,
      kind: true,
      semester: true,
      minimumSelections: true,
      maximumSelections: true,
      options: {
        where: { publicationStatus: "PUBLISHED" },
        select: { subjectId: true, sourceCode: true },
      },
    },
  });

  return rows;
}

/**
 * Everything the catalogue says about one semester: the subjects every student
 * takes, and the groups a student chooses from.
 *
 * Classification is fail-closed: when the published choice data is missing or
 * inconsistent this throws instead of treating unlisted subjects as compulsory.
 */
export async function getSemesterCataloguePlan(
  branchId: string,
  semester: number,
): Promise<SemesterCataloguePlan> {
  const curriculumId = await findPublishedCurriculumId(branchId);
  const subjects = await prisma.subject.findMany({
    where: { branchId, semester },
    orderBy: { code: "asc" },
    select: subjectSelect,
  });

  if (!curriculumId) {
    if (subjects.length === 0) {
      return { semester, fixedSubjects: [], groups: [], warnings: [] };
    }
    throw new CatalogueIncompleteError(
      `No published CSE curriculum is available, so semester ${semester} subjects cannot be classified. Publish the catalogue revision before students continue.`,
    );
  }

  const groups = await loadSemesterGroups(curriculumId, semester);
  const result = classifySemesterSubjects({ semester, subjects, groups });
  if (!result.ok) {
    throw new CatalogueIncompleteError(result.message);
  }

  return {
    semester,
    fixedSubjects: result.fixedSubjects,
    groups: result.groups,
    warnings: result.warnings,
  };
}

/** Adds the student's own current selections to the catalogue plan. */
export async function getSemesterSubjectPlan(
  profileId: string,
  branchId: string,
  semester: number,
): Promise<SemesterSubjectPlan> {
  const plan = await getSemesterCataloguePlan(branchId, semester);
  const enrolled = await prisma.subjectEnrollment.findMany({
    where: {
      status: { in: ["REGISTERED", "AUDIT"] },
      termRegistration: {
        studentEnrollment: { studentProfileId: profileId },
      },
      courseOffering: { subject: { semester } },
    },
    select: { courseOffering: { select: { subjectId: true } } },
  });
  const enrolledSubjectIds = new Set(
    enrolled.map((row) => row.courseOffering.subjectId),
  );

  const selected: SelectionMap = {};
  for (const group of plan.groups) {
    selected[group.id] = group.options
      .filter((option) => enrolledSubjectIds.has(option.subjectId))
      .map((option) => option.subjectId);
  }

  return { ...plan, selected };
}

/** True when the student still has to complete a required choice. */
export async function hasPendingSubjectSelection(
  profileId: string,
  branchId: string,
  semester: number,
): Promise<boolean> {
  const plan = await getSemesterSubjectPlan(profileId, branchId, semester);
  return isSelectionPending(plan.groups, plan.selected);
}

/** Semesters the student has ever been enrolled in, newest first. */
export async function getStudentSemesters(profileId: string): Promise<number[]> {
  const rows = await prisma.subjectEnrollment.findMany({
    where: {
      termRegistration: {
        studentEnrollment: { studentProfileId: profileId },
      },
    },
    select: { courseOffering: { select: { subject: { select: { semester: true } } } } },
  });
  const semesters = new Set<number>();
  for (const row of rows) {
    const semester = row.courseOffering.subject.semester;
    if (typeof semester === "number") semesters.add(semester);
  }
  return [...semesters].sort((left, right) => right - left);
}

export type HistoricalEnrollment = SemesterHistoryEntry;

/**
 * The subjects the student was actually enrolled in during a semester, taken
 * from enrollment rows rather than the current catalogue. A withdrawn subject
 * is kept when attendance was recorded for it, so past attendance is never
 * orphaned by a later catalogue change.
 */
export async function getStudentSemesterEnrollments(
  profileId: string,
  semester: number,
): Promise<HistoricalEnrollment[]> {
  const rows = await prisma.subjectEnrollment.findMany({
    where: {
      termRegistration: {
        studentEnrollment: { studentProfileId: profileId },
      },
      courseOffering: { subject: { semester } },
    },
    select: {
      status: true,
      _count: { select: { attendanceRecords: true } },
      courseOffering: {
        select: {
          subject: { select: { id: true, code: true, name: true } },
        },
      },
    },
    orderBy: { courseOffering: { subject: { code: "asc" } } },
  });

  return buildSemesterHistory(
    rows.map((row) => ({
      status: row.status as EnrollmentHistoryStatus,
      attendanceCount: row._count.attendanceRecords,
      subject: row.courseOffering.subject,
    })),
  );
}

export interface SaveSelectionsResult {
  selectedCount: number;
  withdrawnCount: number;
}

/**
 * Validates and persists a student's choice-group selections for one semester.
 *
 * Only the authenticated student's own current semester is writable. Enrollment
 * rows are never deleted: a deselected subject is withdrawn so its attendance
 * history and its course session relationships stay intact.
 */
export async function saveStudentSubjectSelections(
  userId: string,
  semester: number,
  selections: SelectionMap,
): Promise<SaveSelectionsResult> {
  const profile = await prisma.studentProfile.findUnique({
    where: { userId },
    select: { id: true, branchId: true, currentSemester: true },
  });
  if (!profile?.branchId) throw new StudentProfileRequiredError();
  if (profile.currentSemester !== semester) {
    throw new SelectionSemesterLockedError();
  }

  const plan = await getSemesterSubjectPlan(profile.id, profile.branchId, semester);
  if (plan.groups.length === 0) {
    throw new SelectionValidationError(
      "This semester has no selectable subject groups.",
    );
  }

  const validation = validateSelections(plan.groups, selections);
  if (!validation.ok) {
    throw new SelectionValidationError(validation.message, validation.groupId);
  }

  const groupSubjectIds = plan.groups.flatMap((group) =>
    group.options.map((option) => option.subjectId),
  );

  return prisma.$transaction(async (tx) => {
    const academicTermId = await ensureAttendanceTerm(tx);
    const studentEnrollmentId = await ensureStudentEnrollment(
      tx,
      userId,
      profile.id,
      profile.branchId!,
    );
    const termRegistrationId = await ensureTermRegistration(
      tx,
      studentEnrollmentId,
      academicTermId,
    );

    const existing = await tx.subjectEnrollment.findMany({
      where: {
        termRegistrationId,
        courseOffering: {
          academicTermId,
          subjectId: { in: groupSubjectIds },
        },
      },
      select: {
        id: true,
        status: true,
        courseOffering: { select: { subjectId: true } },
      },
    });

    const changes = planEnrollmentWrites(
      plan.groups,
      selections,
      existing.map((row) => ({
        id: row.id,
        status: row.status,
        subjectId: row.courseOffering.subjectId,
      })),
    );

    let selectedCount = 0;
    let withdrawnCount = 0;

    for (const subjectId of changes.activate) {
      const withdrawn = existing.find(
        (row) =>
          row.courseOffering.subjectId === subjectId &&
          row.status === "WITHDRAWN",
      );
      if (withdrawn) {
        // Re-select a previously dropped subject on its existing row so the
        // attendance already recorded against it stays attached.
        await tx.subjectEnrollment.update({
          where: { id: withdrawn.id },
          data: { status: "REGISTERED" },
        });
      } else {
        const courseOfferingId = await ensureCourseOffering(
          tx,
          academicTermId,
          subjectId,
        );
        await tx.subjectEnrollment.upsert({
          where: {
            termRegistrationId_courseOfferingId: {
              termRegistrationId,
              courseOfferingId,
            },
          },
          create: {
            termRegistrationId,
            courseOfferingId,
            academicTermId,
            status: "REGISTERED",
          },
          update: { status: "REGISTERED" },
        });
      }
      selectedCount += 1;
    }

    for (const enrollmentId of changes.withdrawEnrollmentIds) {
      await tx.subjectEnrollment.update({
        where: { id: enrollmentId },
        data: { status: "WITHDRAWN" },
      });
      withdrawnCount += 1;
    }

    return { selectedCount, withdrawnCount };
  });
}
