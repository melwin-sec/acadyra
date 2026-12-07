import "server-only";

import type { Prisma } from "@prisma/client";

/**
 * The attendance tracker uses one internal term, one enrollment and one
 * registration per student. Its dates are storage placeholders only; no
 * attendance validation depends on them.
 */
export const ATTENDANCE_TERM_CODE = "ATTENDANCE-TRACKING";

export async function ensureAttendanceTerm(
  tx: Prisma.TransactionClient,
): Promise<string> {
  const term = await tx.academicTerm.upsert({
    where: { code: ATTENDANCE_TERM_CODE },
    create: {
      code: ATTENDANCE_TERM_CODE,
      name: "Personal attendance tracking",
      startsOn: new Date("1970-01-01T00:00:00.000Z"),
      endsOn: new Date("9999-12-31T00:00:00.000Z"),
    },
    update: {},
    select: { id: true },
  });
  return term.id;
}

export async function ensureStudentEnrollment(
  tx: Prisma.TransactionClient,
  userId: string,
  profileId: string,
  branchId: string,
): Promise<string> {
  const enrollment = await tx.studentEnrollment.upsert({
    where: {
      studentProfileId_admissionNo: {
        studentProfileId: profileId,
        admissionNo: `self-${userId}`,
      },
    },
    create: {
      studentProfileId: profileId,
      branchId,
      admissionNo: `self-${userId}`,
      // When this attendance profile was created, not an academic semester
      // start: attendance dates are never bounded by it.
      startDate: new Date(),
      status: "ACTIVE",
    },
    update: { branchId, status: "ACTIVE" },
    select: { id: true },
  });
  return enrollment.id;
}

export async function ensureTermRegistration(
  tx: Prisma.TransactionClient,
  studentEnrollmentId: string,
  academicTermId: string,
): Promise<string> {
  const registration = await tx.studentTermRegistration.upsert({
    where: {
      studentEnrollmentId_academicTermId: {
        studentEnrollmentId,
        academicTermId,
      },
    },
    create: { studentEnrollmentId, academicTermId },
    update: { status: "REGISTERED" },
    select: { id: true },
  });
  return registration.id;
}

export async function ensureCourseOffering(
  tx: Prisma.TransactionClient,
  academicTermId: string,
  subjectId: string,
): Promise<string> {
  const offering = await tx.courseOffering.findFirst({
    where: { academicTermId, subjectId, section: null },
    select: { id: true },
  });
  if (offering) return offering.id;

  const created = await tx.courseOffering.create({
    data: { academicTermId, subjectId },
    select: { id: true },
  });
  return created.id;
}
