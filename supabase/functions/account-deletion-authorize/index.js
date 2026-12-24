import postgres from "npm:postgres@3.4.7";
import { createClient } from "npm:@supabase/supabase-js@2.120.1";

// Independent, hard-coded gate. No environment variable activates deletion.
const ENABLED = false;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const decode = value => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const json = value => JSON.parse(new TextDecoder().decode(decode(value)));

async function googleProof(token, audience) {
  if (typeof token !== "string" || token.length > 16000) throw new Error("Invalid proof");
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some(p => !/^[A-Za-z0-9_-]+$/.test(p))) throw new Error("Invalid proof");
  const header = json(parts[0]);
  if (header.alg !== "RS256" || typeof header.kid !== "string") throw new Error("Invalid signature algorithm");
  const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", { redirect: "error", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Google keys unavailable");
  const keys = await response.json();
  const jwk = keys.keys.find(k => k.kid === header.kid && k.kty === "RSA" && k.use === "sig" && k.alg === "RS256");
  if (!jwk) throw new Error("Google key unavailable");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, decode(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]))) throw new Error("Invalid signature");
  const p = json(parts[1]);
  const now = Math.floor(Date.now()/1000);
  if (!["https://accounts.google.com","accounts.google.com"].includes(p.iss) ||
      p.aud !== audience || (p.azp !== undefined && p.azp !== audience) ||
      !Number.isSafeInteger(p.exp) || p.exp <= now ||
      !Number.isSafeInteger(p.iat) || p.iat > now || now-p.iat > 300 ||
      !Number.isSafeInteger(p.auth_time) || p.auth_time > p.iat || now-p.auth_time > 300 ||
      typeof p.sub !== "string" || !p.sub || typeof p.nonce !== "string" || !uuid.test(p.nonce)) {
    throw new Error("Fresh Google authentication required");
  }
  return { sub: p.sub, nonce: p.nonce, authenticatedAt: new Date(p.auth_time*1000).toISOString() };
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
  try {
    const token = bearer.slice(7);
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: identity, error: identityError } = await client.auth.getUser(token);
    const { data: verified, error: claimsError } = await client.auth.getClaims(token);
    const user = identity?.user, claims = verified?.claims;
    if (identityError || claimsError || !user?.email_confirmed_at || user.is_anonymous || claims?.sub !== user.id ||
        typeof claims.session_id !== "string" || !uuid.test(claims.session_id)) throw new Error("Invalid session");
    const bodyText = await request.text();
    if (bodyText.length > 20000) throw new Error("Invalid request");
    const body = JSON.parse(bodyText);
    if (body.action === "start") {
      const [result] = await sql`select foundation_private.start_google_deletion(${user.id}::uuid,${claims.session_id}::uuid) as nonce`;
      return Response.json({ nonce: result.nonce }, { headers });
    }
    if (body.action !== "authorize" || body.confirmation !== "DELETE") throw new Error("Confirmation required");
    const proof = await googleProof(body.googleIdToken, audience);
    await sql`select foundation_private.authorize_google_deletion(${user.id}::uuid,${claims.session_id}::uuid,${proof.sub},${proof.nonce}::uuid,${proof.authenticatedAt}::timestamptz)`;
    return new Response(null, { status: 202, headers });
  } catch {
    return new Response("Deletion authorization unavailable", { status: 403, headers });
  } finally {
    await sql.end({ timeout: 5 });
  }
});
