import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { NextResponse, type NextRequest } from "next/server";
import { previewConfig, previewCookieOptions, previewPath, hasPreviewSessionCookie } from "./config";

export async function refreshPreview(request: NextRequest) {
  const config = previewConfig(process.env);
  if (!config) return new NextResponse(request.nextUrl.pathname===previewPath+"/callback"?"Authentication unavailable. Request a new link after configuration.":"ACADYRA is being prepared. The student workspace is temporarily unavailable.", { status: 503, headers: {"Cache-Control":"no-store","Referrer-Policy":"no-referrer","Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex"} });
  // Keep the browser on one configured loopback origin; never trust a Host header for email redirects.
  if (request.headers.get("host") !== new URL(config.origin).host) return new NextResponse(null, { status: 404 });
  let response = NextResponse.next({ request });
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
      if (!error) await client.auth.getUser();
    } catch { /* Page/actions independently verify getUser and fail closed. */ }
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
