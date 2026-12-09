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
  return { url, key };
}
export const previewPath = "/foundation-preview";
