import { describe, expect, it, vi } from "vitest";
import {
  mapVerifiedAuthIdentity,
  type AccountMappingStore,
} from "./account-mapping";

const verifiedIdentity = {
  id: "00000000-0000-4000-8000-000000000001",
  email: " STUDENT@example.com ",
  email_confirmed_at: "2026-01-01T00:00:00.000Z",
  user_metadata: { full_name: "Student" },
};

describe("verified Supabase identity mapping", () => {
  it("upserts by authId using only confirmed Auth identity data", async () => {
    const upsertByAuthId = vi.fn(async ({ authId, email, name }) => ({
      id: "00000000-0000-4000-8000-000000000002",
      authId,
      email,
      name,
    }));
    const store: AccountMappingStore = { upsertByAuthId };

    const account = await mapVerifiedAuthIdentity(verifiedIdentity, store);

    expect(upsertByAuthId).toHaveBeenCalledWith({
      authId: verifiedIdentity.id,
      email: "student@example.com",
      name: "Student",
    });
    expect(account.authId).toBe(verifiedIdentity.id);
  });

  it("rejects unconfirmed identities without querying by email", async () => {
    const upsertByAuthId = vi.fn();
    const store: AccountMappingStore = { upsertByAuthId };

    await expect(
      mapVerifiedAuthIdentity(
        { ...verifiedIdentity, email_confirmed_at: null },
        store,
      ),
    ).rejects.toThrow("A verified Supabase identity is required.");
    expect(upsertByAuthId).not.toHaveBeenCalled();
  });

  it("preserves database errors for the database adapter to classify", async () => {
    const databaseError = new Error("database unavailable");
    const upsertByAuthId = vi.fn().mockRejectedValue(databaseError);
    const store: AccountMappingStore = { upsertByAuthId };

    await expect(
      mapVerifiedAuthIdentity(verifiedIdentity, store),
    ).rejects.toBe(databaseError);
    expect(upsertByAuthId).toHaveBeenCalledTimes(1);
  });
});
