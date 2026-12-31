import { beforeAll, describe, expect, it } from "vitest";
import { googleNonce, googleProof } from "../../../supabase/functions/account-deletion-authorize/google-proof.js";

const now = 1800000000;
const audience = "synthetic.apps.googleusercontent.com";
const nonce = "12345678-1234-1234-1234-123456789abc";
let keys: CryptoKeyPair;
let jwk: JsonWebKey;
let hashedNonce: string;
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
beforeAll(async () => {
  keys = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  jwk = await crypto.subtle.exportKey("jwk", keys.publicKey);
  hashedNonce = await googleNonce(nonce);
});
const fetchKeys = async () => Response.json({ keys: [{ ...jwk, kid: "synthetic", use: "sig", alg: "RS256" }] });
async function token(overrides: Record<string, unknown> = {}, headerOverrides: Record<string, unknown> = {}) {
  const unsigned = b64({ alg: "RS256", kid: "synthetic", ...headerOverrides }) + "." + b64({
    iss: "https://accounts.google.com", aud: audience, sub: "synthetic-student",
    exp: now + 60, iat: now - 5, auth_time: now - 10, nonce: hashedNonce, ...overrides,
  });
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", keys.privateKey, new TextEncoder().encode(unsigned));
  return unsigned + "." + Buffer.from(signature).toString("base64url");
}
describe("signed Google account deletion proof", () => {
  it("accepts a valid signed token with the SHA-256 nonce", async () => {
    expect(hashedNonce).toMatch(/^[0-9a-f]{64}$/);
    await expect(googleProof(await token(), audience, nonce, fetchKeys, now)).resolves.toEqual({
      sub: "synthetic-student", nonce, authenticatedAt: new Date((now-10)*1000).toISOString(),
    });
  });
  it("rejects invalid issuer, audience, stale or missing authentication, and wrong nonce", async () => {
    for (const invalid of [{ iss: "https://example.invalid" }, { aud: "other" }, { azp: "other" },
      { exp: now }, { iat: now + 1 }, { iat: now - 301 }, { auth_time: undefined },
      { auth_time: now - 301 }, { auth_time: now }, { sub: "" }, { nonce }, { nonce: "0".repeat(64) }]) {
      await expect(googleProof(await token(invalid), audience, nonce, fetchKeys, now)).rejects.toThrow();
    }
  });
  it("rejects tampered signature, algorithm, unknown key and unavailable key service", async () => {
    const signed = await token();
    const [h, p, s] = signed.split(".");
    const altered = h + "." + p + "." + (s[0] === "A" ? "B" : "A") + s.slice(1);
    await expect(googleProof(altered, audience, nonce, fetchKeys, now)).rejects.toThrow();
    await expect(googleProof(await token({}, { alg: "none" }), audience, nonce, fetchKeys, now)).rejects.toThrow();
    await expect(googleProof(await token({}, { kid: "unknown" }), audience, nonce, fetchKeys, now)).rejects.toThrow();
    await expect(googleProof(signed, audience, nonce, async () => new Response(null, { status: 503 }), now)).rejects.toThrow();
  });
});
