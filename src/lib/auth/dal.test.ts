import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ claims: vi.fn(), lookup: vi.fn(), redirect: vi.fn((path: string) => { throw new Error(`NEXT_REDIRECT:${path}`); }) }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: mocks.lookup } } }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ auth: { getClaims: mocks.claims } }) }));
import { requireStudentAccount } from "./dal";

describe("student route protection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "verified-auth-id" } }, error: null });
  });
  it("sends a newly verified account to onboarding", async () => {
    mocks.lookup.mockResolvedValue({ id: "new-account", studentProfile: null });
    await expect(requireStudentAccount()).rejects.toThrow("NEXT_REDIRECT:/onboarding/student");
    expect(mocks.lookup).toHaveBeenCalledWith(expect.objectContaining({ where: { authId: "verified-auth-id" } }));
  });
  it("allows an existing enrolled student to reach attendance", async () => {
    const account = { id: "existing-account", studentProfile: { enrollments: [{ registrations: [{ subjectEnrollments: [{ id: "enrollment" }] }] }] } };
    mocks.lookup.mockResolvedValue(account);
    await expect(requireStudentAccount()).resolves.toEqual(account);
  });
  it("redirects unauthenticated requests to sign in", async () => {
    mocks.claims.mockResolvedValue({ data: null, error: null });
    await expect(requireStudentAccount()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mocks.lookup).not.toHaveBeenCalled();
  });
});
