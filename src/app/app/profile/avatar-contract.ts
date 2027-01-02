import type { NativeConfig } from "@/lib/foundation-preview/config";

export const AVATAR_ENDPOINT = "/app/profile/avatar";
export const AVATAR_SHORTCUT_ENDPOINT = AVATAR_ENDPOINT + "?size=shortcut";
export const AVATAR_OWNER_HEADER = "X-Acadyra-Avatar-Owner";
export const PHOTO_SIDE = 512;
export const PHOTO_BYTES = 256 * 1024;
export const PHOTO_SOURCE_BYTES = 12 * 1024 * 1024;
export const PHOTO_SOURCE_PIXELS = 24_000_000;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export function avatarFeatureEnabled(config: Pick<NativeConfig, "mode"> | null, env: Record<string, string | undefined>): boolean {
  return Boolean(config && (config.mode === "local" || env.ACADYRA_AVATARS_ENABLED === "1"));
}
