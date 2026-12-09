import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { NextResponse, type NextRequest } from "next/server";
import { previewConfig, previewCookieOptions, previewPath, hasPreviewSessionCookie } from "./config";

export async function refreshPreview(request: NextRequest) {
  const config = previewConfig(process.env);
  if (!config) return new NextResponse(null, { status: 404 });
  // Keep the browser on one configured loopback origin; never trust a Host header for email redirects.
  if (request.headers.get("host") !== new URL(config.origin).host) return new NextResponse(null, { status: 404 });
  let response = NextResponse.next({ request });
  if (request.nextUrl.pathname !== previewPath + "/callback" && hasPreviewSessionCookie(request.cookies.getAll().map(c => c.name))) {
    const client = createServerClient<Database>(config.url, config.key, {
      auth: { flowType: "pkce" },
      cookieOptions: previewCookieOptions,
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
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
