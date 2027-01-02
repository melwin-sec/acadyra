import { connection } from "next/server";
import { previewConfig } from "@/lib/foundation-preview/config";
import { AVATAR_OWNER_HEADER, avatarFeatureEnabled } from "../avatar-contract";
import { acquireAvatarRequest } from "@/lib/foundation-preview/avatar-admission";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { AVATAR_BUCKET, AVATAR_MAX_BYTES, AvatarInputError, avatarContentType, normalizeAvatar, readAvatarBody } from "@/lib/foundation-preview/avatar-image";

// Cache Components uses the default Node.js runtime; no runtime export is allowed.

const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "Vary": "Cookie",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex",
};

function failure(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: privateHeaders });
}
function busy(): Response {
  return Response.json({ error: "busy" }, { status: 429, headers: { ...privateHeaders, "Retry-After": "1" } });
}
function empty(): Response {
  return new Response(null, { status: 204, headers: privateHeaders });
}

async function context(request: Request, mutation: boolean) {
  const config = previewConfig(process.env);
  // Local CI can exercise the full feature; hosted rollout requires AVT-05.
  if (!config || !avatarFeatureEnabled(config, process.env)) return failure(404, "unavailable");
  if (request.headers.get("host") !== new URL(config.origin).host) return failure(404, "unavailable");
  if (mutation && request.headers.get("origin") !== config.origin) return failure(403, "origin");
  const client = await previewClient(true);
  const user = await verifiedPreviewUser(client);
  if (!user) return failure(401, "sign_in_required");
  // Optional consistency precondition, never an authorization source or target.
  // Prevent a retained editor from reading/writing another account after a cookie switch.
  const expectedOwner = request.headers.get(AVATAR_OWNER_HEADER);
  if (expectedOwner !== null && expectedOwner !== user.id) return failure(409, "session_changed");
  const profile = await client.from("profiles").select("id").eq("id", user.id).maybeSingle();
  if (profile.error) return failure(503, "unavailable");
  if (!profile.data || profile.data.id !== user.id) return failure(403, "profile_required");
  // Only the verified user controls the key. Request URL, body and metadata
  // cannot select a different account.
  return { bucket: client.storage.from(AVATAR_BUCKET), key: user.id + "/avatar.jpg", uid: user.id };
}

export async function GET(request: Request): Promise<Response> {
  await connection();
  let release: (() => void) | null = null;
  try {
    const ctx = await context(request, false);
    if (ctx instanceof Response) return ctx;
    release = acquireAvatarRequest(ctx.uid);
    if (!release) return busy();
    const { data, error } = await ctx.bucket.download(ctx.key, {}, { cache: "no-store" });
    if (error || !data) {
      // Confirm absence through the owner-scoped list; don't classify a
      // Storage outage or missing bucket as a missing photo.
      const list = await ctx.bucket.list(ctx.uid, { limit: 2, search: "avatar.jpg" });
      return !list.error && list.data && !list.data.some(object => object.name === "avatar.jpg")
        ? failure(404, "no_avatar") : failure(503, "unavailable");
    }
    if (!data.size || data.size > AVATAR_MAX_BYTES) return failure(422, "invalid_avatar");
    // Ordinary Storage clients can upload declared JPEG MIME directly. Decode
    // and sanitize on retrieval too, so those bytes are never served verbatim.
    const variant = new URL(request.url).searchParams.get("size") === "shortcut" ? "shortcut" : "full";
    const output = await normalizeAvatar(Buffer.from(await data.arrayBuffer()), "image/jpeg", variant);
    return new Response(new Uint8Array(output), {
      headers: { ...privateHeaders, "Content-Type": "image/jpeg" },
    });
  } catch (error) {
    return error instanceof AvatarInputError ? failure(422, "invalid_avatar") : failure(503, "unavailable");
  } finally {
    release?.();
  }
}

export async function POST(request: Request): Promise<Response> {
  await connection();
  let release: (() => void) | null = null;
  try {
    const ctx = await context(request, true);
    if (ctx instanceof Response) return ctx;
    release = acquireAvatarRequest(ctx.uid);
    if (!release) return busy();
    const mime = avatarContentType(request.headers.get("content-type"));
    if (!mime) return failure(415, "unsupported_image");
    const image = await normalizeAvatar(await readAvatarBody(request), mime);
    const { error } = await ctx.bucket.upload(ctx.key, image, { upsert: true, contentType: "image/jpeg", cacheControl: "0" });
    return error ? failure(503, "unavailable") : empty();
  } catch (error) {
    return error instanceof AvatarInputError ? failure(error.status, "invalid_image") : failure(503, "unavailable");
  } finally {
    release?.();
  }
}

export async function DELETE(request: Request): Promise<Response> {
  await connection();
  let release: (() => void) | null = null;
  try {
    const ctx = await context(request, true);
    if (ctx instanceof Response) return ctx;
    release = acquireAvatarRequest(ctx.uid);
    if (!release) return busy();
    const { error } = await ctx.bucket.remove([ctx.key]);
    return error ? failure(503, "unavailable") : empty();
  } catch {
    return failure(503, "unavailable");
  } finally {
    release?.();
  }
}
