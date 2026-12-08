import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  createClient: vi.fn(),
  getSiteOrigin: vi.fn(),
  validateSignUp: vi.fn(),
  getClaims: vi.fn(),
  getUser: vi.fn(),
  signOut: vi.fn(),
  syncAcadyraAccount: vi.fn(),
  requireAuthenticatedAccount: vi.fn(),
  saveStudentProfile: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message.startsWith("NEXT_REDIRECT:")) throw error;
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/auth/save-student-profile", () => ({
  saveStudentProfile: mocks.saveStudentProfile,
  CseBranchUnavailableError: class CseBranchUnavailableError extends Error {},
  SemesterSubjectsUnavailableError: class SemesterSubjectsUnavailableError extends Error {},
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: mocks.createClient,
}));
vi.mock("@/lib/auth/account", () => ({
  syncAcadyraAccount: mocks.syncAcadyraAccount,
}));
vi.mock("@/lib/auth/account-mapping", () => ({
  AccountLinkConflictError: class AccountLinkConflictError extends Error {},
}));
vi.mock("@/lib/auth/dal", () => ({
  requireAuthenticatedAccount: mocks.requireAuthenticatedAccount,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));
vi.mock("@/lib/auth/redirect", () => ({
  safeLocalRedirect: (value: unknown, fallback = "/app/attendance") =>
    typeof value === "string" && value.startsWith("/app") ? value : fallback,
}));
vi.mock("@/lib/auth/validation", () => ({
  validateSignIn: (formData: FormData) => ({
    success: true,
    value: {
      email: formData.get("email"),
      password: formData.get("password"),
    },
  }),
  validateSignUp: mocks.validateSignUp,
}));
vi.mock("@/lib/supabase/config", () => ({
  getSiteOrigin: mocks.getSiteOrigin,
}));

import { completeStudentOnboarding, signIn, signUp } from "./auth";

function signInForm() {
  const form = new FormData();
  form.set("email", "student@example.com");
  form.set("password", "correct-password");
  return form;
}

describe("signIn server action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createClient.mockResolvedValue({ auth: { signInWithPassword: mocks.signInWithPassword, signUp: mocks.signUp, getClaims: mocks.getClaims, getUser: mocks.getUser, signOut: mocks.signOut } });
    mocks.signOut.mockResolvedValue({ error: null });
  });

  it("returns a normal form error for invalid credentials", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      error: { code: "invalid_credentials" },
    });

    await expect(signIn({}, signInForm())).resolves.toEqual({
      error: "Unable to sign in with those credentials.",
    });
    expect(mocks.getClaims).not.toHaveBeenCalled();
  });

  it("returns a recoverable error when post-login verification is unavailable", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    mocks.getClaims.mockRejectedValue(new Error("provider unavailable"));

    await expect(signIn({}, signInForm())).resolves.toEqual({
      error: "Sign-in is temporarily unavailable. Please try again.",
    });
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("returns a recoverable error when account synchronization fails", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: "auth-user-id" } },
      error: null,
    });
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id: "auth-user-id",
          email_confirmed_at: "2026-01-01T00:00:00.000Z",
        },
      },
      error: null,
    });
    mocks.syncAcadyraAccount.mockRejectedValue(new Error("database unavailable"));

    await expect(signIn({}, signInForm())).resolves.toEqual({
      error: "Sign-in is temporarily unavailable. Please try again.",
    });
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("retries once when the auth connection fails before a session exists", async () => {
    const retryableError = Object.assign(new Error("fetch failed"), {
      name: "AuthRetryableFetchError",
    });
    mocks.signInWithPassword
      .mockRejectedValueOnce(retryableError)
      .mockResolvedValueOnce({ error: null });
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: "auth-user-id" } },
      error: null,
    });
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id: "auth-user-id",
          email_confirmed_at: "2026-01-01T00:00:00.000Z",
        },
      },
      error: null,
    });
    mocks.syncAcadyraAccount.mockResolvedValue({});

    await expect(signIn({}, signInForm())).rejects.toThrow(
      "NEXT_REDIRECT:/app/attendance",
    );
    expect(mocks.signInWithPassword).toHaveBeenCalledTimes(2);
  });

  it("does not retry a non-retryable sign-in failure", async () => {
    mocks.signInWithPassword.mockRejectedValue(
      Object.assign(new Error("boom"), { name: "AuthUnknownError" }),
    );

    await expect(signIn({}, signInForm())).resolves.toEqual({
      error: "Sign-in is temporarily unavailable. Please try again.",
    });
    expect(mocks.signInWithPassword).toHaveBeenCalledTimes(1);
  });

  it("redirects only after verified authentication and account synchronization", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: "auth-user-id" } },
      error: null,
    });
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id: "auth-user-id",
          email_confirmed_at: "2026-01-01T00:00:00.000Z",
        },
      },
      error: null,
    });
    mocks.syncAcadyraAccount.mockResolvedValue({});
    await expect(signIn({}, signInForm())).rejects.toThrow(
      "NEXT_REDIRECT:/app/attendance",
    );
    expect(mocks.syncAcadyraAccount).toHaveBeenCalledWith(
      expect.objectContaining({ id: "auth-user-id" }),
    );
    expect(mocks.redirect).toHaveBeenCalledWith("/app/attendance");
  });
});

describe("signUp server action", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.redirect.mockImplementation((path: string) => { throw new Error(`NEXT_REDIRECT:${path}`); });
    mocks.validateSignUp.mockReturnValue({ success: true, value: { email: "student@example.invalid", password: "password-for-testing", displayName: "Student" } });
    mocks.getSiteOrigin.mockReturnValue("https://acadyra.test");
    mocks.createClient.mockResolvedValue({ auth: { signUp: mocks.signUp, getClaims: mocks.getClaims, getUser: mocks.getUser, signOut: mocks.signOut } });
    mocks.signOut.mockResolvedValue({ error: null });
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("requests confirmation through the local PKCE callback", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    expect(await signUp({}, new FormData())).toEqual({ message: "If sign-up can be completed, check your email for next steps. Open the confirmation link in this browser." });
    expect(mocks.signUp).toHaveBeenCalledWith(expect.objectContaining({ options: expect.objectContaining({ emailRedirectTo: "https://acadyra.test/auth/callback" }) }));
    expect(mocks.syncAcadyraAccount).not.toHaveBeenCalled();
  });

  it.each(["missing", "invalid"])("handles %s site configuration", async () => {
    mocks.getSiteOrigin.mockImplementation(() => { throw new Error("private configuration detail"); });
    expect(await signUp({}, new FormData())).toEqual({ error: "Sign-up is temporarily unavailable. Please try again later." });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("handles client initialization and thrown provider errors", async () => {
    mocks.createClient.mockRejectedValueOnce(new Error("private provider detail"));
    expect(await signUp({}, new FormData())).toHaveProperty("error");
    mocks.signUp.mockRejectedValue(new Error("private provider detail"));
    expect(await signUp({}, new FormData())).toEqual({ error: "Sign-up is temporarily unavailable. Please try again later." });
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("private provider detail");
  });

  it.each(["signup_disabled", "email_provider_disabled", "provider_disabled"])("handles disabled sign-up %s", async (code) => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: { code } });
    expect(await signUp({}, new FormData())).toEqual({ error: "Sign-up is currently unavailable. Please contact support." });
  });

  it("handles a provider failure without exposing its details", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: { code: "unexpected_failure" } });
    expect(await signUp({}, new FormData())).toEqual({ error: "Sign-up is temporarily unavailable. Please try again later." });
  });

  it("handles rate limits and SMTP delivery failures", async () => {
    mocks.signUp.mockResolvedValueOnce({ data: { session: null }, error: { code: "over_email_send_rate_limit", status: 429 } });
    expect(await signUp({}, new FormData())).toEqual({ error: "Too many sign-up attempts. Please wait and try again." });
    mocks.signUp.mockResolvedValueOnce({ data: { session: null }, error: { code: "email_address_not_authorized" } });
    expect(await signUp({}, new FormData())).toEqual({ error: "Confirmation email delivery is unavailable. Please try again later." });
  });

  it("does not reveal whether the email already exists", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: { code: "user_already_exists" } });
    expect(await signUp({}, new FormData())).toEqual({ message: "If sign-up can be completed, check your email for next steps. Open the confirmation link in this browser." });
  });

  it("redirects a verified immediate session only after synchronization", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: {} }, error: null });
    mocks.getClaims.mockResolvedValue({ data: { claims: { sub: "auth-id" } }, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "auth-id", email_confirmed_at: "2026-01-01" } }, error: null });
    mocks.syncAcadyraAccount.mockResolvedValue({});
    await expect(signUp({}, new FormData())).rejects.toThrow("NEXT_REDIRECT:/onboarding/student");
    expect(mocks.syncAcadyraAccount).toHaveBeenCalledOnce();
  });
});

describe("student onboarding action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("requires the CSE attendance-profile fields", async () => {
    const form = new FormData();
    form.set("fullName", "Student");
    form.set("group", "A");

    await expect(completeStudentOnboarding({}, form)).resolves.toEqual({
      error: "Select a semester between 1 and 8.",
    });
    expect(mocks.saveStudentProfile).not.toHaveBeenCalled();
  });

  it("preserves the authentication redirect during profile submission", async () => {
    mocks.requireAuthenticatedAccount.mockRejectedValue(new Error("NEXT_REDIRECT:/login"));
    const form = new FormData();
    form.set("fullName", "Student");
    form.set("group", "A");
    form.set("semester", "3");
    form.set("admissionYear", "2024");
    await expect(completeStudentOnboarding({}, form)).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("returns a recoverable profile error when account lookup fails", async () => {
    mocks.requireAuthenticatedAccount.mockRejectedValue(new Error("private database error"));
    const form = new FormData();
    form.set("fullName", "Student");
    form.set("group", "A");
    form.set("semester", "3");
    form.set("admissionYear", "2024");
    await expect(completeStudentOnboarding({}, form)).resolves.toEqual({ error: "Your attendance profile could not be saved. Please try again." });
  });

  it("rejects an unsupported group without writing", async () => {
    const form = new FormData();
    form.set("fullName", "Student");
    form.set("group", "ECE");
    form.set("semester", "3");

    await expect(completeStudentOnboarding({}, form)).resolves.toEqual({
      error: "Select your CSE group (A or B).",
    });
    expect(mocks.saveStudentProfile).not.toHaveBeenCalled();
  });

  it("saves the profile for the authenticated account", async () => {
    mocks.requireAuthenticatedAccount.mockResolvedValue({ id: "acadyra-user-id" });
    mocks.saveStudentProfile.mockResolvedValue({
      profileId: "profile-id",
      subjectCount: 6,
      needsSelection: false,
    });
    const form = new FormData();
    form.set("fullName", "Student");
    form.set("group", "B");
    form.set("semester", "5");
    form.set("admissionYear", "2024");

    await expect(completeStudentOnboarding({}, form)).resolves.toEqual({
      success: true,
      next: "/app/attendance",
    });
    expect(mocks.saveStudentProfile).toHaveBeenCalledWith("acadyra-user-id", {
      fullName: "Student",
      group: "B",
      semester: 5,
      admissionYear: 2024,
    });
  });

  it("sends the student to the subject-selection step when the semester has choices", async () => {
    mocks.requireAuthenticatedAccount.mockResolvedValue({ id: "acadyra-user-id" });
    mocks.saveStudentProfile.mockResolvedValue({
      profileId: "profile-id",
      subjectCount: 6,
      needsSelection: true,
    });
    const form = new FormData();
    form.set("fullName", "Student");
    form.set("group", "A");
    form.set("semester", "4");
    form.set("admissionYear", "2024");

    await expect(completeStudentOnboarding({}, form)).resolves.toEqual({
      success: true,
      next: "/onboarding/subjects",
    });
  });
});
