import { connection } from "next/server";
import { DELETION_ENABLED } from "@/lib/foundation-preview/account-deletion-intent";
import { previewConfig } from "@/lib/foundation-preview/config";
import { validReceipt, readReceiptStatus } from "@/lib/foundation-preview/deletion-receipt";

const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex", "Cross-Origin-Resource-Policy": "same-origin" };
const unknown = (status: number) => Response.json({ status: "unknown" }, { status, headers });

export async function POST(request: Request): Promise<Response> {
  await connection();
  if (!DELETION_ENABLED) return unknown(503);
  const config = previewConfig(process.env);
  const token = process.env.ACADYRA_DELETION_STATUS_TOKEN;
  if (!config || !token || token.length < 32 || request.headers.get("host") !== new URL(config.origin).host ||
      request.headers.get("origin") !== config.origin || request.headers.get("content-type") !== "text/plain") return unknown(403);
  const reader = request.body?.getReader();
  if (!reader) return unknown(400);
  try {
    let size = 0, code = "";
    const decoder = new TextDecoder("utf-8", { fatal: true });
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 64) { await reader.cancel(); return unknown(400); }
      code += decoder.decode(value, { stream: true });
    }
    code += decoder.decode();
    if (!validReceipt(code)) return unknown(400);
    const response = await fetch(config.url + "/functions/v1/account-deletion-status", {
      method: "POST", headers: { Authorization: "Bearer " + token, apikey: config.key, "Content-Type": "text/plain" },
      body: code, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return unknown(503);
    const result = await response.json();
    return Response.json({ status: readReceiptStatus(result.status) }, { headers });
  } catch { return unknown(503); }
  finally { reader.releaseLock(); }
}
