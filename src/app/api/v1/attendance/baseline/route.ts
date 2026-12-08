import { connection } from "next/server";
import { getAuthenticatedAccount } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { attendanceDateValue, isFutureAttendanceDate, isValidAttendanceDate } from "@/lib/attendance/attendance-date";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  await connection();
  const account = await getAuthenticatedAccount();
  if (!account?.studentProfile) return reply({ error: { message: "Sign in with a student profile." } }, 401);
  let value: unknown;
  try { value = await request.json(); } catch { return reply({ error: { message: "Invalid request." } }, 400); }
  if (!value || typeof value !== "object" || Array.isArray(value)) return reply({ error: { message: "Invalid request." } }, 400);
  const body = value as Record<string, unknown>;
  const { subjectEnrollmentId, attended, conducted, cutoffDate } = body;
  if (Object.keys(body).some((key) => !["subjectEnrollmentId", "attended", "conducted", "cutoffDate"].includes(key)) ||
    typeof subjectEnrollmentId !== "string" || !uuid.test(subjectEnrollmentId) ||
    typeof attended !== "number" || !Number.isInteger(attended) || attended < 0 ||
    typeof conducted !== "number" || !Number.isInteger(conducted) || conducted < attended || conducted > 1000000 ||
    typeof cutoffDate !== "string" || !isValidAttendanceDate(cutoffDate) || isFutureAttendanceDate(cutoffDate)) {
    return reply({ error: { message: "Enter valid totals and a cutoff date that is not in the future." } }, 400);
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM student_subjects WHERE id = ${subjectEnrollmentId}::uuid AND student_profile_id = ${account.studentProfile!.id}::uuid FOR UPDATE`;
      const owned = await tx.studentSubject.findFirst({
        where: { id: subjectEnrollmentId, studentProfileId: account.studentProfile!.id },
        select: { id: true },
      });
      if (!owned) return "not-found";
      const cutoff = attendanceDateValue(cutoffDate);
      const overlap = await tx.studentAttendanceRecord.findFirst({
        where: { studentSubjectId: subjectEnrollmentId, sessionDate: { lte: cutoff } },
        select: { id: true },
      });
      if (overlap) return "overlap";
      const current = await tx.studentAttendanceBaseline.findUnique({ where: { studentSubjectId: subjectEnrollmentId } });
      if (current) {
        await tx.studentAttendanceChange.create({ data: {
          baselineId: current.id, kind: "BASELINE", actorUserId: account.id,
          previous: { attended: current.attended, conducted: current.conducted, cutoffDate: current.cutoffDate.toISOString().slice(0, 10) },
          next: { attended, conducted, cutoffDate },
        } });
      }
      await tx.studentAttendanceBaseline.upsert({
        where: { studentSubjectId: subjectEnrollmentId },
        create: { studentSubjectId: subjectEnrollmentId, attended, conducted, cutoffDate: cutoff },
        update: { attended, conducted, cutoffDate: cutoff },
      });
      return "saved";
    });
    if (result === "not-found") return reply({ error: { message: "Subject enrollment not found." } }, 404);
    if (result === "overlap") return reply({ error: { message: "Existing attendance on or before this cutoff overlaps your baseline. Choose an earlier cutoff." } }, 409);
    return reply({ data: { saved: true } });
  } catch {
    return reply({ error: { message: "Could not save your baseline. Please try again." } }, 500);
  }
}
