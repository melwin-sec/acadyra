import { NextResponse, type NextRequest } from "next/server";
import { refreshPreview } from "@/lib/foundation-preview/refresh";
import { previewPath } from "@/lib/foundation-preview/config";
import {
  copySessionResponse,
  updateSupabaseSession,
} from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname === previewPath || pathname.startsWith(previewPath + "/")) return refreshPreview(request);
  const { response, claims } = await updateSupabaseSession(request);
  const isAuthenticated = typeof claims?.sub === "string";

  if (pathname.startsWith("/app") || pathname === "/onboarding/student") {
    if (!isAuthenticated) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set(
        "next",
        `${request.nextUrl.pathname}${request.nextUrl.search}`,
      );
      return copySessionResponse(NextResponse.redirect(loginUrl), response);
    }
  }

  if (
    isAuthenticated &&
    (pathname === "/login" || pathname === "/signup")
  ) {
    return copySessionResponse(
      NextResponse.redirect(new URL("/app/attendance", request.url)),
      response,
    );
  }

  return response;
}

export const config = {
  matcher: [
    "/foundation-preview/:path*",
    "/app/:path*",
    "/onboarding/student",
    "/auth/callback",
    "/login",
    "/signup",
  ],
};
