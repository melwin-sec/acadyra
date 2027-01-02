import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { NextResponse, type NextRequest } from "next/server";
import { previewConfig, previewCookieOptions, previewPath, hasPreviewSessionCookie, resumeCookieName, resumeCookieOptions } from "./config";

export async function refreshPreview(request: NextRequest) {
  const config = previewConfig(process.env);
  // Public root remains indexable and independent of the auth service.
  // A hint only chooses the entry route; /app independently verifies identity.
  if (request.nextUrl.pathname === "/") {
    const response = config && request.headers.get("host") === new URL(config.origin).host &&
      (request.method === "GET" || request.method === "HEAD") &&
      request.cookies.get(resumeCookieName(config))?.value === "1"
      ? NextResponse.redirect(config.origin + previewPath, 307)
      : NextResponse.next();
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  if (!config) return new NextResponse(request.nextUrl.pathname===previewPath+"/callback"?"Authentication unavailable. Request a new link after configuration.":"ACADYRA is being prepared. The student workspace is temporarily unavailable.", { status: 503, headers: {"Cache-Control":"no-store","Referrer-Policy":"no-referrer","Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex"} });
  // Keep the browser on one configured loopback origin; never trust a Host header for email redirects.
  if (request.headers.get("host") !== new URL(config.origin).host) return new NextResponse(null, { status: 404 });
  let response = NextResponse.next({ request });
  const hintName = resumeCookieName(config);
  const hasHint = request.cookies.get(hintName)?.value === "1";
  const probe = request.nextUrl.pathname === previewPath + "/session-status" && request.method === "GET";
  let verified = false;
  if (request.nextUrl.pathname !== previewPath + "/callback" && hasPreviewSessionCookie(request.cookies.getAll().map(c => c.name),config)) {
    const client = createServerClient<Database>(config.url, config.key, {
      auth: { flowType: "pkce" },
      cookieOptions: previewCookieOptions(config),
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values, headers) {
          for (const {name,value} of values) request.cookies.set(name,value);
          const next = NextResponse.next({ request });
          for (const cookie of response.cookies.getAll()) next.cookies.set(cookie);
          for (const {name,value,options} of values) next.cookies.set(name,value,options);
          for (const [name,value] of Object.entries(headers ?? {})) next.headers.set(name,value);
          response = next;
        },
      },
    });
    // Ask Auth to resolve the stored session (including refresh when expired),
    // then verify its user. Never authorize from the untrusted cookie session.
    // The refreshed cookie is forwarded to the page AND returned to the browser.
    try {
      const { error } = await client.auth.getSession();
      if (!error) {
        const result = await client.auth.getUser();
        verified = !result.error && !!result.data.user?.email_confirmed_at && !result.data.user.is_anonymous;
      }
    } catch { /* Page/actions independently verify getUser and fail closed. */ }
  }
  if (request.method === "GET" && request.nextUrl.pathname !== previewPath + "/callback") {
    if (verified && !hasHint) response.cookies.set(hintName, "1", resumeCookieOptions(config));
    else if (hasHint && !hasPreviewSessionCookie(request.cookies.getAll().map(c => c.name), config))
      // Keep both expiry representations. Some clients/intermediaries do not
      // apply Max-Age=0 alone consistently. This clears only the navigation
      // preference, never an authentication cookie.
      response.cookies.set(hintName, "", {...resumeCookieOptions(config), maxAge:0, expires:new Date(0)});
  }
  // Legacy /app-scoped cookies cannot be seen on /. A same-origin GET can
  // discover a verified existing session without returning tokens or data.
  if (probe) {
    const status = new NextResponse(null, {status: verified ? 204 : 401, headers:{
      "Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex"
    }});
    for (const cookie of response.cookies.getAll()) status.cookies.set(cookie);
    return status;
  }
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag","noindex");
  // Native (pre-hydration) form POSTs under no-referrer can carry Origin: null,
  // which Next.js correctly rejects as a cross-origin Server Action request.
  // Ordinary preview pages keep same-origin referrers only. The callback
  // still suppresses every referrer, including during its code-bearing redirect.
  response.headers.set("Referrer-Policy", request.nextUrl.pathname === previewPath + "/callback" ? "no-referrer" : "same-origin");
  return response;
}
