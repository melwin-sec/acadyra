import type { User } from "@supabase/supabase-js";
import type { previewClient } from "@/lib/foundation-preview/server";

export const SETUP_WINDOW_MS = 15 * 60 * 1000;

// Supabase's signed AMR timestamp records authentication, not token refresh.
// A URL flag or browser storage is never evidence of a fresh authentication.
export function freshSetupDeadline(claims: unknown, userId: string, now = Date.now()): number | null {
  if (!claims || typeof claims !== "object") return null;
  const record = claims as Record<string, unknown>;
  if (record.sub !== userId || typeof record.session_id !== "string" || !record.session_id || !Array.isArray(record.amr)) return null;
  let latest = 0;
  for (const value of record.amr as unknown[]) {
    if (!value || typeof value !== "object") continue;
    const method = value as Record<string, unknown>;
    if (method.method === "oauth" && typeof method.timestamp === "number" && Number.isSafeInteger(method.timestamp) && method.timestamp > 0) {
      latest = Math.max(latest, method.timestamp);
    }
  }
  const authenticatedAt = latest * 1000;
  if (!latest || authenticatedAt > now + 30_000 || authenticatedAt + SETUP_WINDOW_MS <= now) return null;
  return authenticatedAt + SETUP_WINDOW_MS;
}

// Caller has already verified the confirmed user with getUser. getClaims
// independently verifies the token signature; do not trust getSession/user_metadata.
export async function currentSetupDeadline(client: Awaited<ReturnType<typeof previewClient>>, user: User): Promise<number | null> {
  if (!user.identities?.some(identity => identity.provider === "google")) return null;
  try {
    const { data, error } = await client.auth.getClaims();
    return error || !data ? null : freshSetupDeadline(data.claims, user.id);
  } catch {
    return null;
  }
}
