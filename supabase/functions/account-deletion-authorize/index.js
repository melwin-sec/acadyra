import postgres from "npm:postgres@3.4.7";
import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { googleNonce, googleProof, uuid } from "./google-proof.js";

// Independent, hard-coded gate. No environment variable activates deletion.
const ENABLED = false;

async function readBody(request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new Error("Invalid request");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Invalid request");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0, text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 20000) { await reader.cancel(); throw new Error("Invalid request"); }
      text += decoder.decode(value, { stream: true });
    }
    const body = JSON.parse(text + decoder.decode());
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid request");
    return body;
  } finally {
    reader.releaseLock();
  }
}

Deno.serve(async request => {
  if (!ENABLED) return new Response("Unavailable", { status: 503 });
  const origin = Deno.env.get("ACADYRA_DELETION_APP_ORIGIN");
  if (!origin || request.headers.get("Origin") !== origin) return new Response("Forbidden", { status: 403 });
  const headers = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Cache-Control": "no-store", "Vary": "Origin" };
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return new Response("Forbidden", { status: 403, headers });
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_ANON_KEY");
  const database = Deno.env.get("ACADYRA_DELETION_AUTHORIZER_DATABASE_URL");
  const audience = Deno.env.get("ACADYRA_DELETION_GOOGLE_CLIENT_ID");
  const bearer = request.headers.get("Authorization") || "";
  if (!url || !key || !database || !audience || !bearer.startsWith("Bearer ")) return new Response("Unavailable", { status: 503, headers });
  const sql = postgres(database, { max: 1, prepare: false, connect_timeout: 5 });
  let committing = false;
  try {
    const token = bearer.slice(7);
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: identity, error: identityError } = await client.auth.getUser(token);
    const { data: verified, error: claimsError } = await client.auth.getClaims(token);
    const user = identity?.user, claims = verified?.claims;
    if (identityError || claimsError || !user?.email_confirmed_at || user.is_anonymous || claims?.sub !== user.id ||
        typeof claims.session_id !== "string" || !uuid.test(claims.session_id)) throw new Error("Invalid session");
    const body = await readBody(request);
    if (body.action === "start" && Object.keys(body).length === 1) {
      const [result] = await sql`select foundation_private.start_google_deletion(${user.id}::uuid,${claims.session_id}::uuid) as nonce`;
      return Response.json({ nonce: result.nonce, googleNonce: await googleNonce(result.nonce), clientId: audience }, { headers });
    }
    if (body.action !== "authorize" || body.confirmation !== "DELETE" || Object.keys(body).length !== 5 || typeof body.receiptHash !== "string" || !/^[0-9a-f]{64}$/.test(body.receiptHash)) throw new Error("Confirmation required");
    const proof = await googleProof(body.googleIdToken, audience, body.nonce);
    // The proof is bound to the original authenticated session and linked
    // Google identity before exchanging it. Never switch browser cookies.
    await sql`select foundation_private.verify_google_deletion_proof(${user.id}::uuid,${claims.session_id}::uuid,${proof.sub},${proof.nonce}::uuid,${proof.authenticatedAt}::timestamptz)`;
    const freshClient = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: fresh, error: exchangeError } = await freshClient.auth.signInWithIdToken({
      provider: "google", token: body.googleIdToken, nonce: proof.nonce,
    });
    if (exchangeError || !fresh?.session || fresh.user?.id !== user.id) throw new Error("Reauthentication failed");
    const { data: freshVerified, error: freshError } = await freshClient.auth.getClaims(fresh.session.access_token);
    const next = freshVerified?.claims;
    if (freshError || next?.sub !== user.id || typeof next.session_id !== "string" ||
        !uuid.test(next.session_id) || next.session_id === claims.session_id) throw new Error("Fresh session required");
    committing = true;
    await sql`select foundation_private.authorize_google_deletion_with_receipt(${user.id}::uuid,${next.session_id}::uuid,${proof.sub},${proof.nonce}::uuid,${proof.authenticatedAt}::timestamptz,${body.receiptHash})`;
    return new Response(null, { status: 202, headers });
  } catch {
    return new Response("Deletion authorization unavailable", { status: committing ? 503 : 403, headers });
  } finally {
    await sql.end({ timeout: 5 });
  }
});
