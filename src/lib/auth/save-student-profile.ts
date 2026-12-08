import "server-only";

import { prisma } from "@/lib/prisma";
import { ACADYRA_INSTITUTION } from "@/lib/institution";
import {
  ATTENDANCE_TERM_CODE,
  ensureAttendanceTerm,
  ensureCourseOffering,
  ensureStudentEnrollment,
  ensureTermRegistration,
} from "@/lib/academic/attendance-enrollment";
import { getSemesterCataloguePlan } from "@/lib/academic/subject-selection";
import { isSelectionPending } from "@/lib/academic/selection-rules";
import type { StudentProfileInput } from "./student-profile-input";

export { ATTENDANCE_TERM_CODE };

export class CseBranchUnavailableError extends Error {
  constructor() {
    super("The CSE department is not configured.");
    this.name = "CseBranchUnavailableError";
  }
}

export class SemesterSubjectsUnavailableError extends Error {
  constructor(semester: number) {
    super(`Subjects are not available yet for CSE semester ${semester}.`);
    this.name = "SemesterSubjectsUnavailableError";
  }
}

export interface SaveStudentProfileResult {
  profileId: string;
  subjectCount: number;
  /** True when the semester has choice groups the student still has to fill in. */
  needsSelection: boolean;
}

/**
 * Persists the attendance-only student profile and enrolls the semester's fixed
 * subjects. Choice subjects (common-slot and elective groups) are enrolled only
 * through an explicit student selection. Previously enrolled subjects and their
 * attendance are never removed when the semester changes.
 */
export async function saveStudentProfile(
  userId: string,
  input: StudentProfileInput,
): Promise<SaveStudentProfileResult> {
  const branch = await prisma.branch.findFirst({
    where: { code: { in: [...ACADYRA_INSTITUTION.department.branchCodeAliases] } },
    select: { id: true, code: true },
  });
  if (!branch) throw new CseBranchUnavailableError();

  const plan = await getSemesterCataloguePlan(branch.id, input.semester);
  if (plan.fixedSubjects.length === 0 && plan.groups.length === 0) {
    throw new SemesterSubjectsUnavailableError(input.semester);
  }

  const profileId = await prisma.$transaction(async (tx) => {
    const profile = await tx.studentProfile.upsert({
      where: { userId },
      create: {
        userId,
        branchId: branch.id,
        currentSemester: input.semester,
        admissionYear: input.admissionYear,
        studentGroup: input.group,
      },
      update: {
        branchId: branch.id,
        currentSemester: input.semester,
        admissionYear: input.admissionYear,
        studentGroup: input.group,
      },
      select: { id: true },
    });

    await tx.user.update({ where: { id: userId }, data: { name: input.fullName } });

    const academicTermId = await ensureAttendanceTerm(tx);
    const studentEnrollmentId = await ensureStudentEnrollment(
      tx,
      userId,
      profile.id,
      branch.id,
    );
    const termRegistrationId = await ensureTermRegistration(
      tx,
      studentEnrollmentId,
      academicTermId,
    );

    for (const subject of plan.fixedSubjects) {
      const courseOfferingId = await ensureCourseOffering(
        tx,
        academicTermId,
        subject.subjectId,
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
        // Re-register a subject that was previously withdrawn from the same
        // semester; the enrollment row (and any history on it) is reused.
        update: { status: "REGISTERED" },
      });
    }

    return profile.id;
  });

  return {
    profileId,
    subjectCount: plan.fixedSubjects.length,
    // An unresolved 0/0 catalogue slot must not send a student to a selection
    // step they cannot complete.
    needsSelection: isSelectionPending(plan.groups, {}),
  };
}
