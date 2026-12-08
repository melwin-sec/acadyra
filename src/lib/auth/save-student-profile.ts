import "server-only";

import { prisma } from "@/lib/prisma";
import { ACADYRA_INSTITUTION } from "@/lib/institution";
import { getSemesterCataloguePlan } from "@/lib/academic/subject-selection";
import { isSelectionPending } from "@/lib/academic/selection-rules";
import type { StudentProfileInput } from "./student-profile-input";

export class CseBranchUnavailableError extends Error {
  constructor() { super("The CSE department is not configured."); this.name = "CseBranchUnavailableError"; }
}
export class SemesterSubjectsUnavailableError extends Error {
  constructor(semester: number) { super(`Subjects are not available yet for CSE semester ${semester}.`); this.name = "SemesterSubjectsUnavailableError"; }
}
export interface SaveStudentProfileResult { profileId: string; subjectCount: number; needsSelection: boolean }

/** Save the profile and add only compulsory subjects; never delete prior rows. */
export async function saveStudentProfile(userId: string, input: StudentProfileInput): Promise<SaveStudentProfileResult> {
  const branch = await prisma.branch.findFirst({
    where: { code: { in: [...ACADYRA_INSTITUTION.department.branchCodeAliases] } },
    select: { id: true },
  });
  if (!branch) throw new CseBranchUnavailableError();
  const plan = await getSemesterCataloguePlan(branch.id, input.semester);
  if (plan.fixedSubjects.length === 0 && plan.groups.length === 0) throw new SemesterSubjectsUnavailableError(input.semester);

  const profileId = await prisma.$transaction(async (tx) => {
    const profile = await tx.studentProfile.upsert({
      where: { userId },
      create: { userId, branchId: branch.id, currentSemester: input.semester, studentGroup: input.group, admissionYear: input.admissionYear },
      update: { branchId: branch.id, currentSemester: input.semester, studentGroup: input.group, admissionYear: input.admissionYear },
      select: { id: true },
    });
    await tx.$queryRaw`SELECT id FROM student_profiles WHERE id = ${profile.id}::uuid FOR UPDATE`;
    await tx.user.update({ where: { id: userId }, data: { name: input.fullName } });
    let semester = await tx.studentSemester.findFirst({
      where: { studentProfileId: profile.id, semester: input.semester },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    if (!semester) semester = await tx.studentSemester.create({ data: { studentProfileId: profile.id, semester: input.semester, cycleKey: "personal" } });
    for (const subject of plan.fixedSubjects) {
      const existing = await tx.studentSubject.findFirst({ where: { studentSemesterId: semester.id, subjectCode: subject.code }, select: { id: true, status: true } });
      if (existing) {
        if (existing.status === "WITHDRAWN") await tx.studentSubject.update({ where: { id: existing.id }, data: { status: "REGISTERED" } });
      } else {
        await tx.studentSubject.create({ data: { studentSemesterId: semester.id, studentProfileId: profile.id, subjectCode: subject.code, subjectName: subject.name } });
      }
    }
    return profile.id;
  });
  return { profileId, subjectCount: plan.fixedSubjects.length, needsSelection: isSelectionPending(plan.groups, {}) };
}
