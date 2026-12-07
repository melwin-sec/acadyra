import { NextRequest, NextResponse } from "next/server";
import { syncAcadyraAccount } from "@/lib/auth/account";
import { AccountLinkConflictError } from "@/lib/auth/account-mapping";
import { validateAuthCallbackParams } from "@/lib/auth/callback";
import { getSiteOrigin } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function loginRedirect(errorCode: string) {
  const url = new URL("/login", getSiteOrigin());
  url.searchParams.set("error", errorCode);
  return NextResponse.redirect(url);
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

  const supabase = await createSupabaseServerClient("mutable");
  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(callbackParams.code);

  if (exchangeError) {
    return loginRedirect("callback");
  }

  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  const authId = claimsData?.claims?.sub;
  const { data, error: userError } = await supabase.auth.getUser();

  if (
    claimsError ||
    userError ||
    typeof authId !== "string" ||
    !data.user ||
    data.user.id !== authId ||
    !data.user.email_confirmed_at
  ) {
    await supabase.auth.signOut({ scope: "local" });
    return loginRedirect("callback");
  }

  try {
    await syncAcadyraAccount(data.user);
  } catch (error) {
    await supabase.auth.signOut({ scope: "local" });
    if (error instanceof AccountLinkConflictError) {
      return loginRedirect("account-link");
    }
    throw error;
  }

  return NextResponse.redirect(new URL(callbackParams.nextPath, getSiteOrigin()));
}
