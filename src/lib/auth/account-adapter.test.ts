import { Prisma } from "@prisma/client";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../prisma";
import { AccountLinkConflictError } from "./account-mapping";
import { syncAcadyraAccount } from "./account";

vi.mock("server-only", () => ({}));
vi.mock("../prisma", () => ({
  prisma: {
    user: {
      upsert: vi.fn(),
    },
  },
}));

const upsert = vi.mocked(prisma.user.upsert);
const authUser = {
  id: "00000000-0000-4000-8000-000000000001",
  app_metadata: { provider: "email", providers: ["email"] },
  aud: "authenticated",
  created_at: "2026-01-01T00:00:00.000Z",
  email: "student@example.com",
  email_confirmed_at: "2026-01-01T00:00:00.000Z",
  user_metadata: { full_name: "Student" },
} satisfies SupabaseUser;

describe("Prisma account mapping adapter", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("translates Prisma unique-constraint errors into account-link conflicts", async () => {
    const uniqueError = new Prisma.PrismaClientKnownRequestError(
      "Unique constraint failed",
      {
        code: "P2002",
        clientVersion: "test",
        meta: { target: ["email"] },
      },
    );
    upsert.mockRejectedValueOnce(uniqueError);

    await expect(syncAcadyraAccount(authUser)).rejects.toBeInstanceOf(
      AccountLinkConflictError,
    );
  });

  it("rethrows database and network errors unchanged", async () => {
    const databaseError = new Error("database unavailable");
    upsert.mockRejectedValueOnce(databaseError);

    await expect(syncAcadyraAccount(authUser)).rejects.toBe(databaseError);
  });

  it("synchronizes the same confirmed identity through the same unique auth key", async () => {
    const account = { id: "account-id", authId: authUser.id, email: authUser.email, name: "Student", createdAt: new Date(0), updatedAt: new Date(0) };
    upsert.mockResolvedValue(account);
    expect(await syncAcadyraAccount(authUser)).toEqual(account);
    expect(await syncAcadyraAccount(authUser)).toEqual(account);
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(upsert).toHaveBeenNthCalledWith(1, expect.objectContaining({ where: { authId: authUser.id } }));
    expect(upsert).toHaveBeenNthCalledWith(2, expect.objectContaining({ where: { authId: authUser.id } }));
    expect(upsert).toHaveBeenLastCalledWith(expect.objectContaining({ update: { email: authUser.email } }));
  });
});
