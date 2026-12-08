import "server-only";

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { logAuthFailure } from "@/lib/auth/diagnostics";
import { getSupabasePublicConfig } from "./config";

const forwardedCacheHeaders = ["cache-control", "expires", "pragma"] as const;
const invalidSessionErrorNames = new Set([
  "AuthInvalidJwtError",
  "AuthInvalidTokenResponseError",
  "AuthSessionMissingError",
]);
const invalidSessionErrorCodes = new Set([
  "bad_jwt",
  "refresh_token_already_used",
  "refresh_token_not_found",
  "session_expired",
  "session_not_found",
  "user_not_found",
]);

function isInvalidSessionError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  if (invalidSessionErrorNames.has(error.name)) {
    return true;
  }

  return (
    "code" in error &&
    typeof error.code === "string" &&
    invalidSessionErrorCodes.has(error.code)
  );
}

function isRetryableAuthError(error: unknown): boolean {
  return error instanceof Error && error.name === "AuthRetryableFetchError";
}

function logVerificationFailure(error: unknown): void {
  logAuthFailure("session verification", error);
}

async function clearInvalidSession(
  supabase: ReturnType<typeof createServerClient>,
): Promise<void> {
  let error: unknown;

  try {
    ({ error } = await supabase.auth.signOut({ scope: "local" }));
  } catch {
    throw new Error("Unable to clear the invalid Supabase session");
  }

  if (error && !isInvalidSessionError(error) && !isRetryableAuthError(error)) {
    throw new Error("Unable to clear the invalid Supabase session");
  }
}

export async function updateSupabaseSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  let supabase: ReturnType<typeof createServerClient>;
  try {
    const { url, publishableKey } = getSupabasePublicConfig();
    supabase = createServerClient(url, publishableKey, {
      auth: { flowType: "pkce" },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }

          response = NextResponse.next({ request });

          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }

          for (const [name, value] of Object.entries(headers)) {
            response.headers.set(name, value);
          }
        },
      },
    });
  } catch (error) {
    logAuthFailure("proxy initialization", error);
    return { response, claims: null };
  }

  let result: Awaited<ReturnType<typeof supabase.auth.getClaims>>;

  try {
    result = await supabase.auth.getClaims();
  } catch (error) {
    if (isInvalidSessionError(error)) {
      await clearInvalidSession(supabase);
    } else {
      logVerificationFailure(error);
    }
    return { response, claims: null };
  }

  const { data, error } = result;

  if (error) {
    if (!isInvalidSessionError(error)) {
      logVerificationFailure(error);
      return { response, claims: null };
    }

    await clearInvalidSession(supabase);
    return { response, claims: null };
  }

  if (!data) {
    return { response, claims: null };
  }

  return { response, claims: data.claims };
}

export function copySessionResponse(
  destination: NextResponse,
  source: NextResponse,
) {
  for (const cookie of source.cookies.getAll()) {
    destination.cookies.set(cookie);
  }

  for (const name of forwardedCacheHeaders) {
    const value = source.headers.get(name);
    if (value) {
      destination.headers.set(name, value);
    }
  }

  return destination;
}
