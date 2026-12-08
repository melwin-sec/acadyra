"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { syncAcadyraAccount } from "@/lib/auth/account";
import { AccountLinkConflictError } from "@/lib/auth/account-mapping";
import { safeLocalRedirect } from "@/lib/auth/redirect";
import { validateSignIn, validateSignUp } from "@/lib/auth/validation";
import { getSiteOrigin } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAuthenticatedAccount } from "@/lib/auth/dal";
import { validateStudentProfileInput } from "@/lib/auth/student-profile-input";
import {
  CseBranchUnavailableError,
  SemesterSubjectsUnavailableError,
  saveStudentProfile,
} from "@/lib/auth/save-student-profile";
import { CatalogueIncompleteError } from "@/lib/academic/catalogue-classification";
import { authErrorCode, logAuthFailure } from "@/lib/auth/diagnostics";

export type AuthActionState = {
  error?: string;
  message?: string;
};

export type StudentOnboardingState = {
  error?: string;
  success?: boolean;
  /** Route to open after a successful save (e.g. the subject-selection step). */
  next?: string;
};

const invalidCredentialsMessage = "Unable to sign in with those credentials.";
const temporarySignInMessage =
  "Sign-in is temporarily unavailable. Please try again.";
const accountLinkMessage =
  "This email is already associated with an ACADYRA account. Contact support to resolve the account link.";

type ConfirmedAuthUserResult =
  | { kind: "confirmed"; user: SupabaseUser }
  | { kind: "not-confirmed" }
  | { kind: "unavailable" };

const logAuthActionFailure = logAuthFailure;

function isInvalidCredentialsError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "invalid_credentials"
  );
}

/**
 * Supabase reports a failed connection (cold TCP connect, DNS, reset) as a
 * retryable fetch error. A single retry reuses the now-warm connection and
 * avoids surfacing a spurious "temporarily unavailable" message.
 */
function isRetryableAuthError(error: unknown): boolean {
  return error instanceof Error && error.name === "AuthRetryableFetchError";
}

async function clearLocalSession(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
): Promise<void> {
  try {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) logAuthActionFailure("session cleanup", error);
  } catch (error) {
    logAuthActionFailure("session cleanup", error);
  }
}

async function getConfirmedAuthUser(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
): Promise<ConfirmedAuthUserResult> {
  try {
    const { data: claimsData, error: claimsError } =
      await supabase.auth.getClaims();
    const authId = claimsData?.claims?.sub;

    if (claimsError) {
      logAuthActionFailure("claim verification", claimsError);
      return { kind: "unavailable" };
    }
    if (typeof authId !== "string") return { kind: "not-confirmed" };

    const { data, error } = await supabase.auth.getUser();
    if (error) {
      logAuthActionFailure("user verification", error);
      return { kind: "unavailable" };
    }
    if (!data.user || data.user.id !== authId || !data.user.email_confirmed_at) {
      return { kind: "not-confirmed" };
    }

    return { kind: "confirmed", user: data.user };
  } catch (error) {
    logAuthActionFailure("verification", error);
    return { kind: "unavailable" };
  }
}

const signInAttempts = 2;

async function signInWithPassword(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  credentials: Parameters<
    Awaited<ReturnType<typeof createSupabaseServerClient>>["auth"]["signInWithPassword"]
  >[0],
) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const result = await supabase.auth.signInWithPassword(credentials);
      if (
        !result.error ||
        !isRetryableAuthError(result.error) ||
        attempt >= signInAttempts
      ) {
        return result;
      }
    } catch (error) {
      if (!isRetryableAuthError(error) || attempt >= signInAttempts) {
        throw error;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

export async function signIn(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = validateSignIn(formData);
  if (!parsed.success) return { error: parsed.message };

  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try {
    supabase = await createSupabaseServerClient("mutable");
  } catch (error) {
    logAuthActionFailure("client initialization", error);
    return { error: temporarySignInMessage };
  }

  let error: unknown;
  try {
    ({ error } = await signInWithPassword(supabase, parsed.value));
  } catch (failure) {
    logAuthActionFailure("password sign-in", failure);
    return { error: temporarySignInMessage };
  }

  if (error) {
    if (isInvalidCredentialsError(error)) {
      return { error: invalidCredentialsMessage };
    }
    logAuthActionFailure("password sign-in", error);
    return { error: temporarySignInMessage };
  }

  const confirmedUser = await getConfirmedAuthUser(supabase);
  if (confirmedUser.kind !== "confirmed") {
    await clearLocalSession(supabase);
    return {
      error:
        confirmedUser.kind === "unavailable"
          ? temporarySignInMessage
          : invalidCredentialsMessage,
    };
  }

  try {
    await syncAcadyraAccount(confirmedUser.user);
  } catch (error) {
    await clearLocalSession(supabase);
    if (error instanceof AccountLinkConflictError) {
      return { error: accountLinkMessage };
    }
    logAuthActionFailure("account synchronization", error);
    return { error: temporarySignInMessage };
  }

  redirect(safeLocalRedirect(formData.get("next"), "/app/attendance"));
}

export async function signUp(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = validateSignUp(formData);
  if (!parsed.success) return { error: parsed.message };

  const confirmationMessage = "If sign-up can be completed, check your email for next steps. Open the confirmation link in this browser.";
  const unavailableMessage = "Sign-up is temporarily unavailable. Please try again later.";
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  let callbackUrl: URL;
  try {
    callbackUrl = new URL("/auth/callback", getSiteOrigin());
  } catch (error) {
    unstable_rethrow(error);
    logAuthFailure("signup site configuration", error);
    return { error: unavailableMessage };
  }
  try {
    supabase = await createSupabaseServerClient("mutable");
  } catch (error) {
    unstable_rethrow(error);
    logAuthFailure("signup client initialization", error);
    return { error: unavailableMessage };
  }

  let result: Awaited<ReturnType<typeof supabase.auth.signUp>>;
  try {
    result = await supabase.auth.signUp({
      email: parsed.value.email,
      password: parsed.value.password,
      options: {
        emailRedirectTo: callbackUrl.toString(),
        data: parsed.value.displayName ? { full_name: parsed.value.displayName } : {},
      },
    });
  } catch (error) {
    unstable_rethrow(error);
    logAuthFailure("signup request", error);
    return { error: unavailableMessage };
  }

  const { data, error } = result;

  if (error) {
    const code = authErrorCode(error);
    if (code === "email_exists" || code === "user_already_exists") return { message: confirmationMessage };
    logAuthFailure("signup request", error);
    if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || error.status === 429) {
      return { error: "Too many sign-up attempts. Please wait and try again." };
    }
    if (code === "signup_disabled" || code === "email_provider_disabled" || code === "provider_disabled") {
      return { error: "Sign-up is currently unavailable. Please contact support." };
    }
    if (code === "weak_password") return { error: "Choose a stronger password and try again." };
    if (code === "email_address_not_authorized") return { error: "Confirmation email delivery is unavailable. Please try again later." };
    return { error: unavailableMessage };
  }

  if (data.session) {
    const confirmedUser = await getConfirmedAuthUser(supabase);
    if (confirmedUser.kind !== "confirmed") {
      await clearLocalSession(supabase);
      return {
        ...(confirmedUser.kind === "unavailable"
          ? { error: temporarySignInMessage }
          : {
              message: "Check your email to confirm the account before signing in.",
            }),
      };
    }

    try {
      await syncAcadyraAccount(confirmedUser.user);
    } catch (error) {
      await clearLocalSession(supabase);
      if (error instanceof AccountLinkConflictError) {
        return { error: accountLinkMessage };
      }
      logAuthActionFailure("account synchronization", error);
      return { error: temporarySignInMessage };
    }

    redirect("/onboarding/student");
  }

  return { message: confirmationMessage };
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient("mutable");
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    throw new Error("Unable to sign out. Please try again.");
  }

  redirect("/login");
}

async function saveProfileFromForm(
  formData: FormData,
  mode: "onboarding" | "settings",
): Promise<StudentOnboardingState> {
  const parsed = validateStudentProfileInput(formData);
  if (!parsed.success) return { error: parsed.message };

  try {
    const account = await requireAuthenticatedAccount();
    const previousSemester = account.studentProfile?.currentSemester ?? null;
    const result = await saveStudentProfile(account.id, parsed.value);
    revalidatePath("/app/attendance");
    revalidatePath("/app/settings");
    revalidatePath("/app/subjects");
    revalidatePath("/app/timetable");

    if (mode === "onboarding") {
      return {
        success: true,
        next: result.needsSelection ? "/onboarding/subjects" : "/app/attendance",
      };
    }

    return {
      success: true,
      ...(result.needsSelection && previousSemester !== parsed.value.semester
        ? { next: "/app/subjects" }
        : {}),
    };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof SemesterSubjectsUnavailableError) {
      return {
        error:
          "CSE subjects for this semester are not set up yet. Ask the person running ACADYRA to load the curriculum.",
      };
    }
    if (error instanceof CatalogueIncompleteError) {
      // Fail closed with the actual reason: the student must not be enrolled in
      // a guessed set of subjects.
      return { error: error.message };
    }
    if (error instanceof CseBranchUnavailableError) {
      return { error: "The CSE department is not configured. Contact support." };
    }
    logAuthActionFailure("student profile", error);
    return { error: "Your attendance profile could not be saved. Please try again." };
  }
}

export async function completeStudentOnboarding(
  _previousState: StudentOnboardingState,
  formData: FormData,
): Promise<StudentOnboardingState> {
  return saveProfileFromForm(formData, "onboarding");
}

export async function updateStudentProfile(
  _previousState: StudentOnboardingState,
  formData: FormData,
): Promise<StudentOnboardingState> {
  return saveProfileFromForm(formData, "settings");
}
