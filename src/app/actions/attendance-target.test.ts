import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ account: vi.fn(), update: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/auth/dal", () => ({ requireAuthenticatedAccount: mocks.account }));
vi.mock("@/lib/prisma", () => ({ prisma: { studentProfile: { update: mocks.update } } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { saveAttendanceTarget } from "./attendance-target";

describe("attendance target", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.account.mockResolvedValue({ id: "user-1", studentProfile: { id: "profile-1" } }); });
  it("rejects a target outside the allowed range", async () => {
    const data = new FormData(); data.set("target", "74");
    expect(await saveAttendanceTarget({}, data)).toHaveProperty("error");
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("saves only the authenticated user's target", async () => {
    const data = new FormData(); data.set("target", "90");
    expect(await saveAttendanceTarget({}, data)).toEqual({ success: true });
    expect(mocks.update).toHaveBeenCalledWith({ where: { userId: "user-1" }, data: { attendanceTarget: 90 } });
    expect(mocks.revalidate).toHaveBeenCalledWith("/app/timetable");
  });
});
