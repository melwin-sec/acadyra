import { describe, expect, it } from "vitest";
import { DELETION_ENABLED, validDeletionEvidence, INTENT_TTL_MS } from "./account-deletion-intent";
const intent = { userId: "student-a", sessionId: "old", createdAt: 1000, consumed: false };
const evidence = { userId: "student-a", sessionId: "new", provider: "google", authenticatedAt: 2000 };
describe("deletion evidence contract", () => {
  it("remains disabled", () => expect(DELETION_ENABLED).toBe(false));
  it("accepts matching fresh evidence and explicit confirmation", () => expect(validDeletionEvidence(intent, evidence, 3000, "DELETE")).toBe(true));
  it("rejects another identity, provider or reused session", () => {
    for (const change of [{ userId: "student-b" }, { provider: "email" }, { sessionId: "old" }])
      expect(validDeletionEvidence(intent, { ...evidence, ...change }, 3000, "DELETE")).toBe(false);
  });
  it("rejects consumed, expired, future and pre-intent evidence", () => {
    expect(validDeletionEvidence({ ...intent, consumed: true }, evidence, 3000, "DELETE")).toBe(false);
    expect(validDeletionEvidence(intent, evidence, 1001 + INTENT_TTL_MS, "DELETE")).toBe(false);
    expect(validDeletionEvidence(intent, { ...evidence, authenticatedAt: 4000 }, 3000, "DELETE")).toBe(false);
    expect(validDeletionEvidence(intent, { ...evidence, authenticatedAt: 999 }, 3000, "DELETE")).toBe(false);
    expect(validDeletionEvidence(intent, evidence, 3000, "delete")).toBe(false);
  });
});
