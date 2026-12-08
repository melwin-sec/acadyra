import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  account: vi.fn(),
  tx: {
    $queryRaw: vi.fn(),
    studentProfile: { findUnique: vi.fn() },
    studentSubject: { findFirst: vi.fn(), findMany: vi.fn() },
    personalTimetableEntry: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
    personalTimetableException: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
  },
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/auth/dal", () => ({ getAuthenticatedAccount: mocks.account }));
vi.mock("@/lib/prisma", () => ({ prisma: { ...mocks.tx, $transaction: (run: (tx: typeof mocks.tx) => unknown) => run(mocks.tx) } }));
import { DELETE, GET, POST } from "./route";

const subjectId = "123e4567-e89b-42d3-a456-426614174011";
const period = { kind: "period", subjectId, scheduleKey: "current", weekday: "MONDAY", startTime: "09:00", endTime: "10:00" };
function request(body: unknown, method = "POST") { return new Request("http://localhost/api/v1/timetable", { method, body: JSON.stringify(body) }); }

describe("personal timetable API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.account.mockResolvedValue({ studentProfile: { id: "owner", currentSemester: 1 } });
    mocks.tx.studentProfile.findUnique.mockResolvedValue({ currentSemester: 1 });
    mocks.tx.studentSubject.findFirst.mockResolvedValue({ id: subjectId });
    mocks.tx.personalTimetableEntry.findFirst.mockResolvedValue(null);
    mocks.tx.personalTimetableEntry.deleteMany.mockResolvedValue({ count: 0 });
    mocks.tx.personalTimetableException.deleteMany.mockResolvedValue({ count: 0 });
  });
  it("rejects unauthenticated access", async () => {
    mocks.account.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect((await POST(request(period))).status).toBe(401);
  });
  it("rejects another student's subject", async () => {
    mocks.tx.studentSubject.findFirst.mockResolvedValue(null);
    expect((await POST(request(period))).status).toBe(404);
    expect(mocks.tx.studentSubject.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: subjectId, studentProfileId: "owner" }) }));
    expect(mocks.tx.personalTimetableEntry.create).not.toHaveBeenCalled();
  });
  it("rejects overlapping periods", async () => {
    mocks.tx.personalTimetableEntry.findFirst.mockResolvedValue({ id: "existing" });
    expect((await POST(request(period))).status).toBe(409);
    expect(mocks.tx.personalTimetableEntry.create).not.toHaveBeenCalled();
  });
  it("scopes deletion to the authenticated student", async () => {
    expect((await DELETE(request({ kind: "period", id: subjectId }, "DELETE"))).status).toBe(404);
    expect(mocks.tx.personalTimetableEntry.deleteMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ subject: expect.objectContaining({ studentProfileId: "owner" }) }) }));
  });
  it("rejects invalid period times", async () => {
    expect((await POST(request({ ...period, startTime: "12:00", endTime: "09:00" }))).status).toBe(400);
    expect(mocks.tx.personalTimetableEntry.create).not.toHaveBeenCalled();
  });
});
