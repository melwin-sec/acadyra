import { describe, expect, it, vi } from "vitest";
import {
  createStudentProfileForAuthIdentity,
  type StudentProfileStore,
} from "./student-profile";

describe("student profile ownership", () => {
  it("derives profile ownership from the account mapped to the verified auth ID", async () => {
    const findAccountByAuthId = vi.fn(async () => ({
      id: "acadyra-user-id",
    }));
    const upsertProfileByUserId = vi.fn(async (userId: string) => ({
      id: "student-profile-id",
      userId,
    }));
    const store: StudentProfileStore = {
      findAccountByAuthId,
      upsertProfileByUserId,
    };

    const profile = await createStudentProfileForAuthIdentity(
      "verified-supabase-auth-id",
      store,
    );

    expect(findAccountByAuthId).toHaveBeenCalledWith(
      "verified-supabase-auth-id",
    );
    expect(upsertProfileByUserId).toHaveBeenCalledWith("acadyra-user-id");
    expect(profile.userId).toBe("acadyra-user-id");
  });

  it("does not create a profile when the verified identity has no mapped account", async () => {
    const upsertProfileByUserId = vi.fn();
    const store: StudentProfileStore = {
      findAccountByAuthId: vi.fn(async () => null),
      upsertProfileByUserId,
    };

    await expect(
      createStudentProfileForAuthIdentity("unknown-auth-id", store),
    ).rejects.toThrow("The authenticated ACADYRA account was not found.");
    expect(upsertProfileByUserId).not.toHaveBeenCalled();
  });
});
