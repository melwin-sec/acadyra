import { NextRequest, NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { syncAcadyraAccount } from "@/lib/auth/account";
import { AccountLinkConflictError } from "@/lib/auth/account-mapping";
import { validateAuthCallbackParams } from "@/lib/auth/callback";
import { getSiteOrigin } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { authErrorCode, logAuthFailure } from "@/lib/auth/diagnostics";

function loginRedirect(errorCode: string) {
  // A relative Location remains same-origin even if the site URL is broken or
  // a request Host header is untrusted. It never reflects callback parameters.
  return new NextResponse(null, {
    status: 303,
    headers: { Location: `/login?error=${errorCode}`, "Cache-Control": "no-store" },
  });
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const callbackParams = validateAuthCallbackParams(
    requestUrl.searchParams.get("code"),
    requestUrl.searchParams.get("next"),
  );

  if (!callbackParams) {
    return loginRedirect("callback");
  }

  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  let siteOrigin: string;
  try {
    siteOrigin = getSiteOrigin();
    supabase = await createSupabaseServerClient("mutable");
  } catch (error) {
    unstable_rethrow(error);
    logAuthFailure("callback setup", error);
    return loginRedirect("unavailable");
  }

  async function clearSession() {
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) logAuthFailure("callback session cleanup", error);
    } catch (error) {
      logAuthFailure("callback session cleanup", error);
    }
  }

  try {
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(callbackParams.code);
    if (exchangeError) {
      logAuthFailure("callback exchange", exchangeError);
      const code = authErrorCode(exchangeError);
      const invalid = code === "bad_code_verifier" || code === "pkce_code_verifier_not_found" || code === "flow_state_expired" ||
        code === "flow_state_not_found" || code === "otp_expired";
      return loginRedirect(invalid ? "callback" : "unavailable");
    }

    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
    if (claimsError) {
      logAuthFailure("callback claim verification", claimsError);
      await clearSession();
      return loginRedirect("unavailable");
    }
    const { data, error: userError } = await supabase.auth.getUser();
    if (userError) {
      logAuthFailure("callback user verification", userError);
      await clearSession();
      return loginRedirect("unavailable");
    }
    if (typeof claimsData?.claims?.sub !== "string" || !data.user ||
        data.user.id !== claimsData.claims.sub || !data.user.email_confirmed_at) {
      await clearSession();
      return loginRedirect("callback");
    }

    await syncAcadyraAccount(data.user);
  } catch (error) {
    unstable_rethrow(error);
    await clearSession();
    if (error instanceof AccountLinkConflictError) {
      return loginRedirect("account-link");
    }
    logAuthFailure("callback", error);
    return loginRedirect("unavailable");
  }

  return NextResponse.redirect(new URL(callbackParams.nextPath, siteOrigin));
}
