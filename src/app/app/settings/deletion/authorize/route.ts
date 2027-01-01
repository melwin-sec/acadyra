import { connection } from "next/server";
import { previewConfig } from "@/lib/foundation-preview/config";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { DELETION_ENABLED } from "@/lib/foundation-preview/account-deletion-intent";
import { readDeletionAuthorization } from "@/lib/foundation-preview/deletion-authorization-request";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Vary": "Cookie, Origin",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex",
};
function failure(status: number, error: string) {
  return Response.json({ error }, { status, headers });
}

export async function POST(request: Request): Promise<Response> {
  await connection();
  // Release requires separately reviewed provider configuration, worker
  // provisioning and destructive isolated tests. No environment opt-in.
  if (!DELETION_ENABLED) return failure(503, "unavailable");
  const config = previewConfig(process.env);
  if (!config || request.headers.get("host") !== new URL(config.origin).host ||
      request.headers.get("origin") !== config.origin) return failure(403, "origin");
  try {
    const body = await readDeletionAuthorization(request);
    if (!body) return failure(400, "invalid_request");
    const client = await previewClient(true);
    const user = await verifiedPreviewUser(client);
    if (!user) return failure(401, "sign_in_required");
    if (request.headers.get("X-Acadyra-Deletion-Owner") !== user.id) return failure(409, "session_changed");
    const { data, error } = await client.auth.getSession();
    const session = data.session;
    if (error || !session?.access_token || session.user.id !== user.id) return failure(401, "sign_in_required");

    // The authorizer independently verifies the access token and linked
    // provider identity. No service credential or replacement session is
    // returned to the browser, and no request field selects the target.
    const result = await fetch(config.url + "/functions/v1/account-deletion-authorize", {
      method: "POST",
      headers: { "Authorization": "Bearer " + session.access_token, apikey: config.key,
        "Content-Type": "application/json", Origin: config.origin },
      body: JSON.stringify(body), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
    });
    if (body.action === "authorize" && result.status === 202) return new Response(null, { status: 202, headers });
    if (body.action === "start" && result.status === 200) {
      const challenge = await result.json();
      if (typeof challenge.nonce !== "string" || !/^[0-9a-f-]{36}$/.test(challenge.nonce) ||
          typeof challenge.googleNonce !== "string" || !/^[0-9a-f]{64}$/.test(challenge.googleNonce) ||
          typeof challenge.clientId !== "string" || !/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(challenge.clientId))
        return failure(503, "unavailable");
      return Response.json({ nonce: challenge.nonce, googleNonce: challenge.googleNonce, clientId: challenge.clientId }, { headers });
    }
    return failure(result.status === 403 ? 403 : 503, "authorization_unavailable");
  } catch {
    return failure(503, "authorization_unavailable");
  }
}
