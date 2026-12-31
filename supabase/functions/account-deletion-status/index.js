import postgres from "npm:postgres@3.4.7";

// Independently disabled until isolated end-to-end verification and release.
const ENABLED = false;
const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
Deno.serve(async request => {
  if (!ENABLED) return new Response("Unavailable", { status: 503, headers });
  const secret = Deno.env.get("ACADYRA_DELETION_STATUS_TOKEN");
  const database = Deno.env.get("ACADYRA_DELETION_STATUS_DATABASE_URL");
  if (!secret || secret.length < 32 || !database || request.method !== "POST" ||
      request.headers.get("Authorization") !== "Bearer " + secret) return new Response("Forbidden", { status: 403, headers });
  if (request.headers.get("content-type") !== "text/plain") return new Response("Invalid receipt", { status: 400, headers });
  const reader = request.body?.getReader();
  if (!reader) return new Response("Invalid receipt", { status: 400, headers });
  let raw = "";
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 64) { await reader.cancel(); return new Response("Invalid receipt", { status: 400, headers }); }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
  } catch { return new Response("Invalid receipt", { status: 400, headers }); }
  finally { reader.releaseLock(); }
  if (!/^[0-9a-f]{64}$/.test(raw)) return new Response("Invalid receipt", { status: 400, headers });
  const h = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw))), x => x.toString(16).padStart(2,"0")).join("");
  const sql = postgres(database, { max: 1, prepare: false, connect_timeout: 5 });
  try {
    const [row] = await sql`select foundation_private.deletion_receipt_status(${h}) as status`;
    const status = row?.status === "pending" || row?.status === "complete" ? row.status : "unknown";
    return Response.json({ status }, { headers });
  } catch { return new Response("Unavailable", { status: 503, headers }); }
  finally { await sql.end({ timeout: 5 }); }
});
