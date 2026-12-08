import "server-only";

import { prisma } from "@/lib/prisma";
import { ACADYRA_INSTITUTION } from "@/lib/institution";
import { CatalogueIncompleteError } from "./catalogue-classification";
import { classifyCseSemester } from "./file-catalogue";
import { buildSemesterHistory, type SemesterHistoryEntry } from "./enrollment-history";
import { isSelectionPending, planEnrollmentWrites, validateSelections, type SelectionGroup, type SelectionMap, type SelectionOption } from "./selection-rules";

export { CatalogueIncompleteError };

export class StudentProfileRequiredError extends Error {
  constructor() { super("Set up your student profile before choosing subjects."); this.name = "StudentProfileRequiredError"; }
}
export class SelectionSemesterLockedError extends Error {
  constructor() { super("Only your current semester's subject selections can be changed."); this.name = "SelectionSemesterLockedError"; }
}
export class SelectionValidationError extends Error {
  constructor(message: string, readonly groupId?: string) { super(message); this.name = "SelectionValidationError"; }
}

export interface SemesterCataloguePlan {
  semester: number;
  fixedSubjects: SelectionOption[];
  groups: SelectionGroup[];
  warnings: string[];
}
export interface SemesterSubjectPlan extends SemesterCataloguePlan { selected: SelectionMap }

/** The checked-in transcription supplies choices; it never needs a database curriculum. */
export async function getSemesterCataloguePlan(branchId: string, semester: number): Promise<SemesterCataloguePlan> {
  const branch = await prisma.branch.findUnique({ where: { id: branchId }, select: { code: true } });
  if (!branch || !ACADYRA_INSTITUTION.department.branchCodeAliases.some((code) => code === branch.code)) {
    return { semester, fixedSubjects: [], groups: [], warnings: [] };
  }
  const result = classifyCseSemester(semester);
  if (!result.ok) throw new CatalogueIncompleteError(result.message);
  return { semester, fixedSubjects: result.fixedSubjects, groups: result.groups, warnings: result.warnings };
}

export async function getSemesterSubjectPlan(profileId: string, branchId: string, semester: number): Promise<SemesterSubjectPlan> {
  const plan = await getSemesterCataloguePlan(branchId, semester);
  const current = await prisma.studentSemester.findFirst({
    where: { studentProfileId: profileId, semester },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { subjects: { where: { status: { in: ["REGISTERED", "AUDIT"] } }, select: { subjectCode: true } } },
  });
  const enrolled = new Set(current?.subjects.map((subject) => subject.subjectCode) ?? []);
  const selected: SelectionMap = {};
  for (const group of plan.groups) selected[group.id] = group.options.filter((option) => enrolled.has(option.subjectId)).map((option) => option.subjectId);
  return { ...plan, selected };
}

export async function hasPendingSubjectSelection(profileId: string, branchId: string, semester: number): Promise<boolean> {
  const plan = await getSemesterSubjectPlan(profileId, branchId, semester);
  return isSelectionPending(plan.groups, plan.selected);
}

export async function getStudentSemesters(profileId: string): Promise<number[]> {
  const rows = await prisma.studentSemester.findMany({ where: { studentProfileId: profileId }, select: { semester: true } });
  return [...new Set(rows.map((row) => row.semester))].sort((a, b) => b - a);
}

export type HistoricalEnrollment = SemesterHistoryEntry;
export async function getStudentSemesterEnrollments(profileId: string, semester: number): Promise<HistoricalEnrollment[]> {
  const rows = await prisma.studentSubject.findMany({
    where: { studentProfileId: profileId, semester: { semester } },
    select: { id: true, subjectCode: true, subjectName: true, status: true, _count: { select: { records: true } } },
    orderBy: { subjectCode: "asc" },
  });
  return buildSemesterHistory(rows.map((row) => ({
    status: row.status, attendanceCount: row._count.records,
    subject: { id: row.id, code: row.subjectCode, name: row.subjectName },
  })));
}

export interface SaveSelectionsResult { selectedCount: number; withdrawnCount: number }
export async function saveStudentSubjectSelections(userId: string, semester: number, selections: SelectionMap): Promise<SaveSelectionsResult> {
  const profile = await prisma.studentProfile.findUnique({ where: { userId }, select: { id: true, branchId: true, currentSemester: true } });
  if (!profile?.branchId) throw new StudentProfileRequiredError();
  if (profile.currentSemester !== semester) throw new SelectionSemesterLockedError();
  const plan = await getSemesterCataloguePlan(profile.branchId, semester);
  if (plan.groups.length === 0) throw new SelectionValidationError("This semester has no selectable subject groups.");
  const validation = validateSelections(plan.groups, selections);
  if (!validation.ok) throw new SelectionValidationError(validation.message, validation.groupId);
  const options = new Map(plan.groups.flatMap((group) => group.options).map((option) => [option.subjectId, option]));

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM student_profiles WHERE id = ${profile.id}::uuid FOR UPDATE`;
    const lockedProfile = await tx.studentProfile.findUnique({ where: { id: profile.id }, select: { currentSemester: true } });
    if (lockedProfile?.currentSemester !== semester) throw new SelectionSemesterLockedError();
    let current = await tx.studentSemester.findFirst({ where: { studentProfileId: profile.id, semester }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    if (!current) current = await tx.studentSemester.create({ data: { studentProfileId: profile.id, semester, cycleKey: "personal" } });
    const existing = await tx.studentSubject.findMany({ where: { studentSemesterId: current.id, subjectCode: { in: [...options.keys()] } }, select: { id: true, status: true, subjectCode: true } });
    const changes = planEnrollmentWrites(plan.groups, selections, existing.map((row) => ({ id: row.id, status: row.status, subjectId: row.subjectCode })));
    for (const code of changes.activate) {
      const previous = existing.find((row) => row.subjectCode === code && row.status === "WITHDRAWN");
      if (previous) await tx.studentSubject.update({ where: { id: previous.id }, data: { status: "REGISTERED" } });
      else {
        const option = options.get(code)!;
        await tx.studentSubject.upsert({
          where: { studentSemesterId_subjectCode_sectionKey: { studentSemesterId: current.id, subjectCode: code, sectionKey: "n:" } },
          create: { studentSemesterId: current.id, studentProfileId: profile.id, subjectCode: code, subjectName: option.name },
          update: { status: "REGISTERED" },
        });
      }
    }
    for (const id of changes.withdrawEnrollmentIds) await tx.studentSubject.update({ where: { id }, data: { status: "WITHDRAWN" } });
    return { selectedCount: changes.activate.length, withdrawnCount: changes.withdrawEnrollmentIds.length };
  });
}
