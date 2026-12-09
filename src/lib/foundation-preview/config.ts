// Deliberately unavailable in production builds and hosted Vercel environments.
export function previewConfig(env: Record<string, string | undefined>) {
  if (env.NODE_ENV !== "development" || env.VERCEL || env.ACADYRA_FOUNDATION_PREVIEW !== "1") return null;
  const url = env.ACADYRA_FOUNDATION_URL;
  const key = env.ACADYRA_FOUNDATION_ANON_KEY;
  if (url !== "http://127.0.0.1:54321" && url !== "http://localhost:54321") return null;
  if (!key) return null;
  // Local legacy anon JWT or a publishable key only. Never accept a service-role key.
  if (!key.startsWith("sb_publishable_")) {
    try {
      const parts = key.split(".");
      if (parts.length !== 3 || JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")).role !== "anon") return null;
    } catch { return null; }
  }
  const origin = env.ACADYRA_FOUNDATION_ORIGIN ?? "http://localhost:3000";
  if (origin !== "http://localhost:3000" && origin !== "http://127.0.0.1:3000") return null;
  return { url, key, origin };
}
export const previewPath = "/foundation-preview";

export const previewCookieOptions = { name: "acadyra-foundation-preview", path: previewPath, httpOnly: true, sameSite: "lax" as const, secure: false };
export function hasPreviewSessionCookie(names: string[]) {
  return names.some(name => name === previewCookieOptions.name || /^acadyra-foundation-preview\.[0-9]+$/.test(name));
}
