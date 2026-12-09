import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ account: vi.fn() }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/auth/dal", () => ({ getAuthenticatedAccount: mocks.account }));

describe.skipIf(process.env.ACADYRA_RUN_DISPOSABLE_TESTS !== "1")("personal attendance on disposable PostgreSQL", () => {
  it("keeps two students isolated, reconciles baselines and preserves cancelled periods", async () => {
    const target = new URL(process.env.DATABASE_URL ?? "");
    const disposable = (target.port === "55441" && target.pathname === "/acadyra_test_simplify8_v4_1208") ||
      (target.port === "55432" && target.pathname === "/acadyra_test");
    if (target.hostname !== "127.0.0.1" || !disposable) {
      throw new Error("Integration test requires the dedicated disposable loopback database");
    }
    const { prisma } = await import("@/lib/prisma");
    const { saveStudentProfile } = await import("@/lib/auth/save-student-profile");
    const { getSemesterSubjectPlan, saveStudentSubjectSelections } = await import("@/lib/academic/subject-selection");
    const { createPersonalAttendanceRepository } = await import("./personal-api-repository");
    const timetable = await import("@/legacy-routes/api/v1/timetable/route");
    const { predictLeave } = await import("./leave-prediction");
    const { localToday } = await import("./attendance-date");
    try {
      const server = await prisma.$queryRaw<{ address: string; db: string }[]>`SELECT inet_server_addr()::text AS address, current_database() AS db`;
      expect(server[0]).toEqual({ address: "127.0.0.1/32", db: target.pathname.slice(1) });
      if (target.pathname === "/acadyra_test_simplify8_v4_1208") {
        const legacyUser = await prisma.user.findUniqueOrThrow({ where: { email: "fixture-1@example.invalid" }, include: { studentProfile: true } });
        const legacyRecord = await prisma.attendanceRecord.findFirstOrThrow({ where: { reportingUserId: legacyUser.id } });
        const legacyActor = { userId: legacyUser.id, studentProfileId: legacyUser.studentProfile!.id, currentSemester: 1 };
        const legacyRepository = createPersonalAttendanceRepository(prisma);
        const history = await legacyRepository.listRecords(legacyActor, { limit: 100, semester: 1 });
        expect(history.records.some((record) => record.id === legacyRecord.id && record.status === "present")).toBe(true);
        expect((await legacyRepository.getSummary(legacyActor, legacyRecord.subjectEnrollmentId, undefined, 1)).overall).toMatchObject({ attendedClasses: 4, totalRecordedClasses: 5 });
      }
      await prisma.branch.upsert({ where: { code: "CS" }, update: {}, create: { code: "CS", name: "Synthetic CSE branch" } });
      const users: { id: string }[] = [];
      const profiles: Awaited<ReturnType<typeof saveStudentProfile>>[] = [];
      for (let index = 0; index < 2; index += 1) {
        const id = randomUUID();
        const user = await prisma.user.create({ data: { authId: id, email: `${id}@example.invalid` } });
        users.push(user);
        profiles.push(await saveStudentProfile(user.id, { fullName: "Synthetic student", group: "A", semester: 1, admissionYear: 2024 }));
      }
      const actors = users.map((user, index) => ({ userId: user.id, studentProfileId: profiles[index].profileId, currentSemester: 1 }));
      const repository = createPersonalAttendanceRepository(prisma);
      const profile = await prisma.studentProfile.findUniqueOrThrow({ where: { id: profiles[0].profileId } });
      const plan = await getSemesterSubjectPlan(profile.id, profile.branchId!, 1);
      const choice = plan.groups.find((group) => group.options.length > 0)!;
      const chosen = Object.fromEntries(plan.groups.map((group) => [group.id, group.id === choice.id ? [choice.options[0].subjectId] : []]));
      await saveStudentSubjectSelections(users[0].id, 1, chosen);
      const chosenSubject = (await repository.listSubjects(actors[0], 1)).subjects.find((subject) => subject.subjectCode === choice.options[0].code)!;
      expect(chosenSubject).toBeDefined();
      const choiceRecord = await repository.createRecord(actors[0], { subjectEnrollmentId: chosenSubject.subjectEnrollmentId, sessionDate: "2026-02-02", startTime: "09:00", endTime: "10:00", status: "present" });
      const empty = Object.fromEntries(plan.groups.map((group) => [group.id, []]));
      await saveStudentSubjectSelections(users[0].id, 1, empty);
      expect((await repository.listSubjects(actors[0], 1)).subjects.find((subject) => subject.subjectEnrollmentId === chosenSubject.subjectEnrollmentId)?.active).toBe(false);
      await saveStudentSubjectSelections(users[0].id, 1, chosen);
      expect((await repository.listRecords(actors[0], { limit: 100, semester: 1 })).records.some((record) => record.id === choiceRecord.id)).toBe(true);
      const subjects = (await repository.listSubjects(actors[0], 1)).subjects;
      expect(subjects.length).toBeGreaterThanOrEqual(2);
      const first = subjects.find((subject) => subject.subjectCode === plan.fixedSubjects[0].code)!.subjectEnrollmentId;
      const second = subjects.find((subject) => subject.subjectCode === plan.fixedSubjects[1].code)!.subjectEnrollmentId;
      const third = subjects.find((subject) => subject.subjectCode === plan.fixedSubjects[2].code)!.subjectEnrollmentId;
      const entry = { subjectEnrollmentId: first, sessionDate: "2026-02-01", startTime: "09:00", endTime: "10:00", status: "present" as const };
      await expect(repository.createRecord(actors[1], entry)).rejects.toThrow();
      await prisma.studentAttendanceBaseline.create({ data: { studentSubjectId: first, attended: 3, conducted: 4, cutoffDate: new Date("2026-01-31T00:00:00Z") } });
      await expect(repository.createRecord(actors[0], { ...entry, sessionDate: "2026-01-31" })).rejects.toThrow();
      const recorded = await repository.createRecord(actors[0], entry);
      await expect(repository.createRecord(actors[0], entry)).rejects.toThrow();
      const cancelled = { subjectEnrollmentId: second, sessionDate: "2026-02-01", startTime: "10:00", endTime: "11:00", status: "cancelled" as const };
      await repository.createRecord(actors[0], cancelled);
      const bulk = await repository.createBulk!(actors[0], [{ ...cancelled, status: "absent" }, { ...cancelled, startTime: "11:00", endTime: "12:00", status: "absent" }]);
      expect(bulk).toHaveLength(1);
      const otherSubject = (await repository.listSubjects(actors[1], 1)).subjects[0].subjectEnrollmentId;
      await expect(repository.createBulk!(actors[0], [
        { ...entry, startTime: "12:00", endTime: "13:00" },
        { ...entry, subjectEnrollmentId: otherSubject, startTime: "13:00", endTime: "14:00" },
      ])).rejects.toThrow();
      expect(await prisma.studentAttendanceRecord.count({ where: { studentSubjectId: first, startTime: new Date("1970-01-01T12:00:00Z") } })).toBe(0);
      const summary = await repository.getSummary(actors[0], first, undefined, 1);
      expect(summary.overall).toMatchObject({ attendedClasses: 4, totalRecordedClasses: 5 });
      expect((await repository.getSummary(actors[0], second, undefined, 1)).overall).toMatchObject({ attendedClasses: 0, totalRecordedClasses: 1 });
      const { PrismaClient } = await import("@prisma/client");
      const { PrismaPg } = await import("@prisma/adapter-pg");
      const competing = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL!, max: 1 }) });
      try {
        const attempts = await Promise.allSettled([
          competing.studentAttendanceBaseline.create({ data: { studentSubjectId: third, attended: 3, conducted: 4, cutoffDate: new Date("2026-03-01T00:00:00Z") } }),
          repository.createRecord(actors[0], { subjectEnrollmentId: third, sessionDate: "2026-03-01", startTime: "09:00", endTime: "10:00", status: "absent" }),
        ]);
        expect(attempts.filter((result) => result.status === "fulfilled")).toHaveLength(1);
        const baselineCount = await prisma.studentAttendanceBaseline.count({ where: { studentSubjectId: third } });
        const recordCount = await prisma.studentAttendanceRecord.count({ where: { studentSubjectId: third } });
        expect(baselineCount + recordCount).toBe(1);
      } finally { await competing.$disconnect(); }
      mocks.account.mockResolvedValue({ studentProfile: { id: actors[0].studentProfileId, currentSemester: 1 } });
      const period = { kind: "period", subjectId: first, scheduleKey: "current", weekday: "MONDAY", startTime: "09:00", endTime: "10:00" };
      const request = (body: unknown, method = "POST") => new Request("http://localhost/api/v1/timetable", { method, body: JSON.stringify(body) });
      expect((await timetable.POST(request(period))).status).toBe(201);
      const list = await (await timetable.GET()).json();
      expect(list.data.entries).toHaveLength(1);
      const periodId = list.data.entries[0].id;
      mocks.account.mockResolvedValue({ studentProfile: { id: actors[1].studentProfileId, currentSemester: 1 } });
      expect((await timetable.DELETE(request({ kind: "period", id: periodId }, "DELETE"))).status).toBe(404);
      const today = localToday();
      const nextMonday = new Date(`${today}T00:00:00.000Z`);
      nextMonday.setUTCDate(nextMonday.getUTCDate() + ((8 - nextMonday.getUTCDay()) % 7 || 7));
      const leaveDate = nextMonday.toISOString().slice(0, 10);
      const forecast = predictLeave({ today, dates: [leaveDate], schedule: list.data.entries, exceptions: [], scheduleComplete: true, target: 75, subjects: [{ id: first, name: "Synthetic course", totals: { attended: 4, conducted: 5 } }] });
      expect(forecast[0].outcome).toBe("shortage");
      mocks.account.mockResolvedValue({ studentProfile: { id: actors[0].studentProfileId, currentSemester: 1 } });
      expect((await timetable.POST(request({ kind: "exception", subjectId: null, scheduleKey: "current", date: leaveDate, type: "CANCELLED", startTime: null, endTime: null }))).status).toBe(201);
      const withException = await (await timetable.GET()).json();
      expect(withException.data.exceptions).toHaveLength(1);
      expect(predictLeave({ today, dates: [leaveDate], schedule: withException.data.entries, exceptions: withException.data.exceptions, scheduleComplete: true, target: 75, subjects: [{ id: first, name: "Synthetic course", totals: { attended: 4, conducted: 5 } }] })[0].outcome).toBe("no-classes");
      expect((await repository.listRecords(actors[0], { limit: 100, from: "2026-02-03", to: "2026-02-03" })).records).toHaveLength(0);
      await expect(repository.updateRecord(actors[1], recorded.id, "absent")).rejects.toThrow();
      await expect(createPersonalAttendanceRepository(prisma, { isSelectionPending: async () => true }).createRecord(actors[0], { ...entry, startTime: "14:00", endTime: "15:00" })).rejects.toThrow();
      await repository.updateRecord(actors[0], recorded.id, "absent");
      const changes = await prisma.studentAttendanceChange.findMany({ where: { recordId: recorded.id } });
      expect(changes).toHaveLength(1);
      expect(changes[0].previous).toMatchObject({ status: "PRESENT" });
      await prisma.studentSubject.update({ where: { id: first }, data: { status: "WITHDRAWN" } });
      expect((await repository.listSubjects(actors[0], 1)).subjects.find((subject) => subject.subjectEnrollmentId === first)?.active).toBe(false);
      await saveStudentProfile(users[0].id, { fullName: "Synthetic student", group: "A", semester: 2, admissionYear: 2024 });
      expect((await repository.listSubjects({ ...actors[0], currentSemester: 2 }, 1)).subjects.some((subject) => subject.subjectEnrollmentId === first)).toBe(true);
      expect((await repository.listRecords({ ...actors[0], currentSemester: 2 }, { limit: 100, semester: 1 })).records.some((record) => record.id === recorded.id)).toBe(true);
      mocks.account.mockResolvedValue({ studentProfile: { id: actors[0].studentProfileId, currentSemester: 2 } });
      expect((await (await timetable.GET()).json()).data.exceptions).toHaveLength(0);
      expect((await repository.listRecords(actors[1], { limit: 100 })).records).toHaveLength(0);
    } finally {
      await prisma.$disconnect();
    }
  }, 30000);
});
