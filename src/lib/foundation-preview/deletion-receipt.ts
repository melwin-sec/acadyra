export type ReceiptStatus = "pending" | "complete" | "unknown";
export function validReceipt(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}
function hex(bytes: Uint8Array): string {
  return Array.from(bytes, x => x.toString(16).padStart(2, "0")).join("");
}
export async function receiptHash(receipt: string): Promise<string> {
  if (!validReceipt(receipt)) throw new Error("Invalid receipt");
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(receipt))));
}
export async function createDeletionReceipt() {
  const receipt = hex(crypto.getRandomValues(new Uint8Array(32)));
  return { receipt, hash: await receiptHash(receipt) };
}
export function readReceiptStatus(value: unknown): ReceiptStatus {
  return value === "pending" || value === "complete" ? value : "unknown";
}
