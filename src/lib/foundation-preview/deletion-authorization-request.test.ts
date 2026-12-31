import { describe, expect, it } from "vitest";
import { parseDeletionAuthorization, readDeletionAuthorization, MAX_DELETION_REQUEST_BYTES } from "./deletion-authorization-request";
const valid = { action: "authorize", confirmation: "DELETE", nonce: "12345678-1234-1234-1234-123456789abc", googleIdToken: "a.b.c", receiptHash: "a".repeat(64) };
describe("deletion authorization requests", () => {
  it("accepts only the two explicit actions", () => {
    expect(parseDeletionAuthorization({ action: "start" })).toEqual({ action: "start" });
    expect(parseDeletionAuthorization(valid)).toEqual(valid);
    for (const invalid of [null, [], { action: "start", userId: "other" }, { ...valid, userId: "other" },
      { ...valid, receiptHash: undefined }, { ...valid, receiptHash: "bad" }, { ...valid, confirmation: "delete" }, { ...valid, nonce: "invalid" }, { ...valid, googleIdToken: "invalid" },
      { ...valid, googleIdToken: "a".repeat(16001) + ".b.c" }]) {
      expect(parseDeletionAuthorization(invalid)).toBeNull();
    }
  });
  it("rejects oversized, malformed and non-JSON request bodies", async () => {
    const request = (body: string, type = "application/json") => new Request("https://example.invalid", {
      method: "POST", headers: { "Content-Type": type }, body,
    });
    expect(await readDeletionAuthorization(request(JSON.stringify(valid)))).toEqual(valid);
    expect(await readDeletionAuthorization(request("{"))).toBeNull();
    expect(await readDeletionAuthorization(request(" ".repeat(MAX_DELETION_REQUEST_BYTES + 1)))).toBeNull();
    expect(await readDeletionAuthorization(request(JSON.stringify(valid), "text/plain"))).toBeNull();
  });
});
