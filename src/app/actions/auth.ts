"use server";

import { redirect } from "next/navigation";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { syncAcadyraAccount } from "@/lib/auth/account";
import { AccountLinkConflictError } from "@/lib/auth/account-mapping";
import { createOwnStudentProfile } from "@/lib/auth/onboarding";
import { safeLocalRedirect } from "@/lib/auth/redirect";
import { validateSignIn, validateSignUp } from "@/lib/auth/validation";
import { getSiteOrigin } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthActionState = {
  error?: string;
  message?: string;
};

const invalidCredentialsMessage = "Unable to sign in with those credentials.";
const accountLinkMessage =
  "This email is already associated with an ACADYRA account. Contact support to resolve the account link.";

async function getConfirmedAuthUser(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
): Promise<SupabaseUser | null> {
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  const authId = claimsData?.claims?.sub;

  if (claimsError || typeof authId !== "string") {
    return null;
  }

  const { data, error } = await supabase.auth.getUser();
  if (
    error ||
    !data.user ||
    data.user.id !== authId ||
    !data.user.email_confirmed_at
  ) {
    return null;
  }

  return data.user;
}

export async function signIn(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = validateSignIn(formData);
  if (!parsed.success) return { error: parsed.message };

  const supabase = await createSupabaseServerClient("mutable");
  const { error } = await supabase.auth.signInWithPassword(parsed.value);

  if (error) {
    return { error: invalidCredentialsMessage };
  }

  const authUser = await getConfirmedAuthUser(supabase);
  if (!authUser) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: invalidCredentialsMessage };
  }

  try {
    await syncAcadyraAccount(authUser);
  } catch (error) {
    await supabase.auth.signOut({ scope: "local" });
    if (error instanceof AccountLinkConflictError) {
      return { error: accountLinkMessage };
    }
    throw error;
  }

  redirect(safeLocalRedirect(formData.get("next"), "/app"));
}

export async function signUp(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = validateSignUp(formData);
  if (!parsed.success) return { error: parsed.message };

  const supabase = await createSupabaseServerClient("mutable");
  const callbackUrl = new URL("/auth/callback", getSiteOrigin());
  callbackUrl.searchParams.set("next", "/onboarding/student");

  const { data, error } = await supabase.auth.signUp({
    email: parsed.value.email,
    password: parsed.value.password,
    options: {
      emailRedirectTo: callbackUrl.toString(),
      data: parsed.value.displayName
        ? { full_name: parsed.value.displayName }
        : {},
    },
  });

  if (error) {
    return {
      error: "Unable to create the account. Check the details and try again.",
    };
  }

  if (data.session) {
    const authUser = await getConfirmedAuthUser(supabase);
    if (!authUser) {
      await supabase.auth.signOut({ scope: "local" });
      return {
        message: "Check your email to confirm the account before signing in.",
      };
    }

    try {
      await syncAcadyraAccount(authUser);
    } catch (error) {
      await supabase.auth.signOut({ scope: "local" });
      if (error instanceof AccountLinkConflictError) {
        return { error: accountLinkMessage };
      }
      throw error;
    }

    redirect("/onboarding/student");
  }

  return {
    message: "Check your email to confirm your account, then sign in.",
  };
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient("mutable");
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    throw new Error("Unable to sign out. Please try again.");
  }

  redirect("/login");
}

export async function createStudentProfile(): Promise<void> {
  const supabase = await createSupabaseServerClient("mutable");
  const authUser = await getConfirmedAuthUser(supabase);

  if (!authUser) {
    redirect("/login");
  }

  await createOwnStudentProfile(authUser.id);
  redirect("/app");
}
