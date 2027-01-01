export const MAX_DELETION_REQUEST_BYTES = 20_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export type DeletionAuthorizationRequest = { action: "start" } | { action: "authorize"; confirmation: "DELETE"; nonce: string; googleIdToken: string; receiptHash: string };

export function parseDeletionAuthorization(value: unknown): DeletionAuthorizationRequest | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  const keys = Object.keys(body);
  if (body.action === "start" && keys.length === 1) return { action: "start" };
  if (body.action !== "authorize" || keys.length !== 5 || body.confirmation !== "DELETE" ||
      typeof body.receiptHash !== "string" || !/^[0-9a-f]{64}$/.test(body.receiptHash) ||
      typeof body.nonce !== "string" || !UUID.test(body.nonce) ||
      typeof body.googleIdToken !== "string" || body.googleIdToken.length > 16000 ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(body.googleIdToken)) return null;
  return { action: "authorize", confirmation: "DELETE", nonce: body.nonce, googleIdToken: body.googleIdToken, receiptHash: body.receiptHash };
}

export async function readDeletionAuthorization(request: Request): Promise<DeletionAuthorizationRequest | null> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return null;
  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_DELETION_REQUEST_BYTES)) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0, text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_DELETION_REQUEST_BYTES) { await reader.cancel(); return null; }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return parseDeletionAuthorization(JSON.parse(text));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
