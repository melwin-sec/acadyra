import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  account: vi.fn(),
  tx: {
    $queryRaw: vi.fn(async () => []),
    studentSubject: { findFirst: vi.fn() },
    studentAttendanceRecord: { findFirst: vi.fn() },
    studentAttendanceBaseline: { findUnique: vi.fn(), upsert: vi.fn() },
    studentAttendanceChange: { create: vi.fn() },
  },
}));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
vi.mock("@/lib/auth/dal", () => ({ getAuthenticatedAccount: mocks.account }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: (fn: (tx: typeof mocks.tx) => unknown) => fn(mocks.tx) } }));

import { POST } from "./route";

const enrollmentId = "123e4567-e89b-42d3-a456-426614174002";
function request(body: unknown) {
  return new Request("http://localhost/api/v1/attendance/baseline", { method: "POST", body: JSON.stringify(body) });
}
const baseline = { subjectEnrollmentId: enrollmentId, attended: 40, conducted: 50, cutoffDate: "2020-01-01" };

describe("student attendance baseline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.account.mockResolvedValue({ id: "user-1", studentProfile: { id: "profile-1" } });
    mocks.tx.studentSubject.findFirst.mockResolvedValue({ id: enrollmentId });
    mocks.tx.studentAttendanceRecord.findFirst.mockResolvedValue(null);
    mocks.tx.studentAttendanceBaseline.findUnique.mockResolvedValue(null);
  });

  it("rejects another student's enrollment", async () => {
    mocks.tx.studentSubject.findFirst.mockResolvedValue(null);
    expect((await POST(request(baseline))).status).toBe(404);
    expect(mocks.tx.studentSubject.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ studentProfileId: "profile-1" }) }));
    expect(mocks.tx.studentAttendanceBaseline.upsert).not.toHaveBeenCalled();
  });

  it("rejects overlap and invalid totals before saving", async () => {
    mocks.tx.studentAttendanceRecord.findFirst.mockResolvedValue({ id: "record" });
    expect((await POST(request(baseline))).status).toBe(409);
    expect(mocks.tx.studentAttendanceBaseline.upsert).not.toHaveBeenCalled();
    expect((await POST(request({ ...baseline, attended: 51 }))).status).toBe(400);
  });

  it("keeps the previous baseline when correcting it", async () => {
    const cutoff = new Date("2019-12-01T00:00:00.000Z");
    mocks.tx.studentAttendanceBaseline.findUnique.mockResolvedValue({ id: "baseline-1", attended: 20, conducted: 25, cutoffDate: cutoff });
    expect((await POST(request(baseline))).status).toBe(200);
    expect(mocks.tx.studentAttendanceChange.create).toHaveBeenCalledWith({ data: { baselineId: "baseline-1", kind: "BASELINE", actorUserId: "user-1", previous: { attended: 20, conducted: 25, cutoffDate: "2019-12-01" }, next: { attended: 40, conducted: 50, cutoffDate: "2020-01-01" } } });
    expect(mocks.tx.studentAttendanceBaseline.upsert).toHaveBeenCalledOnce();
  });
});
