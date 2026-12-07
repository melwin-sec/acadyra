import { NextResponse, type NextRequest } from "next/server";
import {
  copySessionResponse,
  updateSupabaseSession,
} from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { response, claims } = await updateSupabaseSession(request);
  const pathname = request.nextUrl.pathname;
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
    "/app/:path*",
    "/onboarding/student",
    "/auth/callback",
    "/login",
    "/signup",
  ],
};
