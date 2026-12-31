import { describe, expect, it, vi } from "vitest";
import { authorizationOutcome, canConfirm, deletionRequest, readChallenge } from "./deletion-client";

const challenge = { nonce: "12345678-1234-1234-1234-123456789abc", googleNonce: "a".repeat(64), clientId: "synthetic.apps.googleusercontent.com" };

describe("deletion confirmation workflow", () => {
  it("accepts only a valid challenge and never selects a target from it", () => {
    expect(readChallenge(challenge)).toEqual(challenge);
    expect(readChallenge({ ...challenge, userId: "foreign" })).toEqual(challenge);
    for (const invalid of [null, {}, { ...challenge, nonce: "invalid" }, { ...challenge, googleNonce: "invalid" }, { ...challenge, clientId: "https://example.invalid" }]) expect(readChallenge(invalid)).toBeNull();
  });
  it("requires exact confirmation, proof and an unexpired window", () => {
    expect(canConfirm("DELETE", "proof", 1000, 999)).toBe(true);
    for (const text of ["", "delete", "DELETE "]) expect(canConfirm(text, "proof", 1000, 999)).toBe(false);
    expect(canConfirm("DELETE", null, 1000, 999)).toBe(false);
    expect(canConfirm("DELETE", "proof", 1000, 1000)).toBe(false);
  });
  it("never treats HTTP acceptance as verified removal and distinguishes uncertain responses", () => {
    expect(authorizationOutcome(202)).toBe("accepted");
    for (const status of [400,401,403,409]) expect(authorizationOutcome(status)).toBe("rejected");
    for (const status of [200,204,429,500,502,503,504]) expect(authorizationOutcome(status)).toBe("unknown");
  });
  it("uses only the same-origin bridge and owner consistency header", async () => {
    const mock = vi.fn(async () => new Response(null, { status: 202 }));
    vi.stubGlobal("fetch", mock);
    try {
      const signal = new AbortController().signal;
      const body = { action: "authorize", confirmation: "DELETE", nonce: challenge.nonce, googleIdToken: "a.b.c", receiptHash: "a".repeat(64) } as const;
      await deletionRequest("synthetic-owner", body, signal);
      expect(mock).toHaveBeenCalledExactlyOnceWith("/app/settings/deletion/authorize", {
        method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal,
        headers: { "Content-Type": "application/json", "X-Acadyra-Deletion-Owner": "synthetic-owner" },
        body: JSON.stringify(body),
      });
    } finally { vi.unstubAllGlobals(); }
  });
});
