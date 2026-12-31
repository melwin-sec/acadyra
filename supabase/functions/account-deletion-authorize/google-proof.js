// Shared verifier: the raw intent nonce is used for Supabase's ID-token
// exchange; Google must return its SHA-256 lowercase hexadecimal digest.
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const decode = value => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const json = value => JSON.parse(new TextDecoder().decode(decode(value)));
export async function googleNonce(nonce) {
  if (typeof nonce !== "string" || !uuid.test(nonce)) throw new Error("Invalid nonce");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
  return Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, "0")).join("");
}
export async function googleProof(token, audience, rawNonce, fetchKeys = fetch, now = Math.floor(Date.now()/1000)) {
  if (typeof audience !== "string" || !audience || typeof token !== "string" || token.length > 16000) throw new Error("Invalid proof");
  const expectedNonce = await googleNonce(rawNonce);
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some(p => !/^[A-Za-z0-9_-]+$/.test(p))) throw new Error("Invalid proof");
  const header = json(parts[0]);
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid || header.crit !== undefined) throw new Error("Invalid signature algorithm");
  const response = await fetchKeys("https://www.googleapis.com/oauth2/v3/certs", { redirect: "error", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Google keys unavailable");
  const keys = await response.json();
  const jwk = keys.keys.find(k => k.kid === header.kid && k.kty === "RSA" && k.use === "sig" && k.alg === "RS256");
  if (!jwk) throw new Error("Google key unavailable");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, decode(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]))) throw new Error("Invalid signature");
  const p = json(parts[1]);
  if (!["https://accounts.google.com","accounts.google.com"].includes(p.iss) ||
      p.aud !== audience || (p.azp !== undefined && p.azp !== audience) ||
      !Number.isSafeInteger(p.exp) || p.exp <= now ||
      !Number.isSafeInteger(p.iat) || p.iat > now || now-p.iat > 300 ||
      !Number.isSafeInteger(p.auth_time) || p.auth_time > p.iat || now-p.auth_time > 300 ||
      typeof p.sub !== "string" || !p.sub || p.sub.length > 255 || p.nonce !== expectedNonce) {
    throw new Error("Fresh Google authentication required");
  }
  return { sub: p.sub, nonce: rawNonce, authenticatedAt: new Date(p.auth_time*1000).toISOString() };
}
