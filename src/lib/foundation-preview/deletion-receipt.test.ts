import { describe, expect, it } from "vitest";
import { createDeletionReceipt, receiptHash, validReceipt, readReceiptStatus } from "./deletion-receipt";
import { createHash } from "node:crypto";

describe("private deletion receipt", () => {
  it("generates independent 256-bit capabilities and stores only their digest", async () => {
    const a = await createDeletionReceipt(), b = await createDeletionReceipt();
    expect(validReceipt(a.receipt)).toBe(true);
    expect(validReceipt(a.hash)).toBe(true);
    expect(a.receipt).not.toBe(b.receipt);
    expect(a.hash).not.toBe(a.receipt);
    expect(a.hash).toBe(createHash("sha256").update(a.receipt,"utf8").digest("hex"));
    expect(await receiptHash(a.receipt)).toBe(a.hash);
  });
  it("rejects malformed receipts and does not treat unknown states as completion", async () => {
    for (const value of [null, "", "a".repeat(63), "a".repeat(65), "A".repeat(64), "../status", "x".repeat(64)]) {
      expect(validReceipt(value)).toBe(false);
    }
    await expect(receiptHash("bad")).rejects.toThrow("Invalid receipt");
    expect(readReceiptStatus("complete")).toBe("complete");
    expect(readReceiptStatus("pending")).toBe("pending");
    for (const state of [null, {}, "accepted", "records-purged", "auth-removed", "failed"]) expect(readReceiptStatus(state)).toBe("unknown");
  });
});
