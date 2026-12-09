import { connection } from "next/server";
import { getAuthenticatedAccount } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { attendanceDateValue, isValidAttendanceDate, localToday } from "@/lib/attendance/attendance-date";
import { Weekday } from "@prisma/client";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const timeValue = (value: string) => new Date(`1970-01-01T${value}:00.000Z`);
const timeString = (value: Date) => `${String(value.getUTCHours()).padStart(2, "0")}:${String(value.getUTCMinutes()).padStart(2, "0")}`;
const dateString = (value: Date) => value.toISOString().slice(0, 10);

async function student() {
  const account = await getAuthenticatedAccount();
  if (!account?.studentProfile || account.studentProfile.currentSemester === null) return null;
  return { profileId: account.studentProfile.id, semester: account.studentProfile.currentSemester };
}

export async function GET() {
  await connection();
  try {
    const actor = await student();
    if (!actor) return reply({ error: "Sign in with a student profile." }, 401);
    const [subjects, entries, exceptions] = await Promise.all([
      prisma.studentSubject.findMany({ where: { studentProfileId: actor.profileId, semester: { semester: actor.semester }, status: { in: ["REGISTERED", "AUDIT"] } }, select: { id: true, subjectCode: true, subjectName: true }, orderBy: { subjectCode: "asc" } }),
      prisma.personalTimetableEntry.findMany({ where: { subject: { studentProfileId: actor.profileId, semester: { semester: actor.semester }, status: { in: ["REGISTERED", "AUDIT"] } } }, orderBy: [{ weekday: "asc" }, { startTime: "asc" }], take: 1001 }),
      prisma.personalTimetableException.findMany({ where: { studentProfileId: actor.profileId, OR: [{ semester: actor.semester }, { semester: null }] }, orderBy: { exceptionDate: "asc" }, take: 1001 }),
    ]);
    if (entries.length > 1000 || exceptions.length > 1000) return reply({ error: "Too many timetable entries to load safely." }, 409);
    return reply({ data: {
      subjects: subjects.map((item) => ({ id: item.id, code: item.subjectCode, name: item.subjectName })),
      entries: entries.map((item) => ({ id: item.id, subjectId: item.studentSubjectId, scheduleKey: item.scheduleKey, weekday: item.weekday, startTime: timeString(item.startTime), endTime: timeString(item.endTime) })),
      exceptions: exceptions.filter((item) => item.semester !== null || (item.legacyTimetableId && entries.some((entry) => entry.scheduleKey === item.legacyTimetableId))).map((item) => ({ id: item.id, date: dateString(item.exceptionDate), type: item.semester === null ? "UNRESOLVED" : item.type, subjectId: item.studentSubjectId, startTime: item.startTime ? timeString(item.startTime) : null, endTime: item.endTime ? timeString(item.endTime) : null, scheduleKey: item.legacyTimetableId ?? "current" })),
    } });
  } catch {
    return reply({ error: "Your timetable is temporarily unavailable." }, 503);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const actor = await student();
    if (!actor) return reply({ error: "Sign in with a student profile." }, 401);
    const value: unknown = await request.json().catch(() => null);
    if (!value || typeof value !== "object" || Array.isArray(value)) return reply({ error: "Invalid timetable request." }, 400);
    const body = value as Record<string, unknown>;
    const { kind, subjectId, scheduleKey, startTime, endTime } = body;
    if ((kind !== "period" && kind !== "exception") || typeof scheduleKey !== "string" || (scheduleKey !== "current" && !uuid.test(scheduleKey))) return reply({ error: "Invalid timetable request." }, 400);
    const hasSubject = typeof subjectId === "string" && uuid.test(subjectId);
    const hasTimes = typeof startTime === "string" && typeof endTime === "string" && time.test(startTime) && time.test(endTime) && startTime < endTime;
    if (kind === "period" && (!hasSubject || !hasTimes || typeof body.weekday !== "string" || !Object.values(Weekday).includes(body.weekday as Weekday) || Object.keys(body).some((key) => !["kind", "subjectId", "scheduleKey", "weekday", "startTime", "endTime"].includes(key)))) return reply({ error: "Enter a valid subject, weekday and period." }, 400);
    if (kind === "exception") {
      const date = body.date;
      const type = body.type;
      const today = localToday();
      const max = new Date(attendanceDateValue(today).getTime() + 90 * 86400000).toISOString().slice(0, 10);
      if (typeof date !== "string" || !isValidAttendanceDate(date) || date < today || date > max || (type !== "CANCELLED" && type !== "EXTRA") || (type === "EXTRA" && (!hasSubject || !hasTimes)) || (subjectId !== null && !hasSubject) || ((startTime !== null || endTime !== null) && !hasTimes) || (!hasSubject && hasTimes) || Object.keys(body).some((key) => !["kind", "subjectId", "scheduleKey", "date", "type", "startTime", "endTime"].includes(key))) return reply({ error: "Enter a valid exception within the next 90 days." }, 400);
    }
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM student_profiles WHERE id = ${actor.profileId}::uuid FOR UPDATE`;
      const profile = await tx.studentProfile.findUnique({ where: { id: actor.profileId }, select: { currentSemester: true } });
      if (profile?.currentSemester !== actor.semester) return "invalid";
      if (hasSubject) {
        const owned = await tx.studentSubject.findFirst({ where: { id: subjectId as string, studentProfileId: actor.profileId, semester: { semester: actor.semester }, status: { in: ["REGISTERED", "AUDIT"] } }, select: { id: true } });
        if (!owned) return "not-found";
      }
      if (scheduleKey !== "current") {
        const existing = await tx.personalTimetableEntry.findFirst({ where: { scheduleKey, subject: { studentProfileId: actor.profileId, semester: { semester: actor.semester } } }, select: { id: true } });
        if (!existing) return "not-found";
      }
      if (kind === "period") {
        const start = timeValue(startTime as string), end = timeValue(endTime as string);
        const collision = await tx.personalTimetableEntry.findFirst({ where: { scheduleKey, weekday: body.weekday as Weekday, startTime: { lt: end }, endTime: { gt: start }, subject: { studentProfileId: actor.profileId, semester: { semester: actor.semester }, status: { in: ["REGISTERED", "AUDIT"] } } }, select: { id: true } });
        if (collision) return "conflict";
        await tx.personalTimetableEntry.create({ data: { studentSubjectId: subjectId as string, scheduleKey, weekday: body.weekday as Weekday, startTime: start, endTime: end } });
      } else {
        const exceptionDate = attendanceDateValue(body.date as string);
        const start = hasTimes ? timeValue(startTime as string) : null, end = hasTimes ? timeValue(endTime as string) : null;
        const legacyTimetableId = scheduleKey === "current" ? null : scheduleKey;
        const previous = await tx.personalTimetableException.findFirst({ where: { studentProfileId: actor.profileId, studentSubjectId: hasSubject ? subjectId as string : null, semester: actor.semester, legacyTimetableId, exceptionDate, type: body.type as string, startTime: start, endTime: end }, select: { id: true } });
        if (previous) return "conflict";
        await tx.personalTimetableException.create({ data: { studentProfileId: actor.profileId, studentSubjectId: hasSubject ? subjectId as string : null, semester: actor.semester, legacyTimetableId, exceptionDate, type: body.type as string, startTime: start, endTime: end } });
      }
      return "saved";
    });
    if (result === "not-found") return reply({ error: "Subject or timetable not found." }, 404);
    if (result === "conflict") return reply({ error: "That period or exception overlaps an existing entry." }, 409);
    if (result !== "saved") return reply({ error: "Your semester changed; refresh and try again." }, 409);
    return reply({ data: { saved: true } }, 201);
  } catch {
    return reply({ error: "Could not save your timetable. Please try again." }, 503);
  }
}

export async function DELETE(request: Request) {
  await connection();
  try {
    const actor = await student();
    if (!actor) return reply({ error: "Sign in with a student profile." }, 401);
    const value: unknown = await request.json().catch(() => null);
    if (!value || typeof value !== "object" || Array.isArray(value)) return reply({ error: "Invalid timetable request." }, 400);
    const body = value as Record<string, unknown>;
    if ((body.kind !== "period" && body.kind !== "exception") || typeof body.id !== "string" || !uuid.test(body.id) || Object.keys(body).some((key) => key !== "kind" && key !== "id")) return reply({ error: "Invalid timetable request." }, 400);
    const result = body.kind === "period"
      ? await prisma.personalTimetableEntry.deleteMany({ where: { id: body.id, subject: { studentProfileId: actor.profileId, semester: { semester: actor.semester } } } })
      : await prisma.personalTimetableException.deleteMany({ where: { id: body.id, studentProfileId: actor.profileId, OR: [{ semester: actor.semester }, { semester: null }] } });
    return result.count ? reply({ data: { deleted: true } }) : reply({ error: "Timetable entry not found." }, 404);
  } catch {
    return reply({ error: "Could not update your timetable. Please try again." }, 503);
  }
}
