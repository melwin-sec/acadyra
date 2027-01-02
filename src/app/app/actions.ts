"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewConfig, previewPath, resumeCookieName, resumeCookieOptions } from "@/lib/foundation-preview/config";
import { readProfile, readSemester } from "@/lib/foundation-preview/input";
import { currentSetupDeadline } from "./setup-session";
import { callbackUrl, emailAuthEnabled, googleAuthEnabled, googleAuthorizeUrl, readEmail, readNewPassword } from "@/lib/foundation-preview/lifecycle";

function fail(code: string): never {
  redirect(previewPath + "?error=" + code);
}
function requireLocalEmailAuth() {
  if (!emailAuthEnabled(previewConfig(process.env))) fail("google_only");
}
export async function previewSignIn(form: FormData) {
  requireLocalEmailAuth();
  const client = await previewClient(true);
  const email = form.get("email"), password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string" || email.length > 254 || password.length > 256 || !email.trim() || !password) fail("login");
  const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error || !await verifiedPreviewUser(client)) {
    await client.auth.signOut({ scope: "local" });
    fail("login");
  }
  redirect(previewPath);
}
type SetupClient = Awaited<ReturnType<typeof previewClient>>;
type SetupUser = NonNullable<Awaited<ReturnType<typeof verifiedPreviewUser>>>;

// Only an incomplete account can restart here. Completed students' sessions
// remain untouched, even if an old onboarding form is submitted.
async function resetIncompleteSession(client: SetupClient, user: SetupUser) {
  const active = await client.from("student_semesters").select("id").eq("user_id", user.id).eq("status", "active").maybeSingle();
  if (active.error) fail("retry");
  if (active.data) fail("signout");
  const logout = await client.auth.signOut({ scope: "local" });
  if (logout.error) fail("retry");
}
async function requireSetupContinuation(client: SetupClient, user: SetupUser) {
  const config = previewConfig(process.env);
  if (emailAuthEnabled(config)) return previewPath;
  if (!googleAuthEnabled(config, process.env) || !await currentSetupDeadline(client, user)) fail("setup_expired");
  return previewPath + "?setup=1";
}
function failSetup(path: string, code: string): never {
  redirect(path + (path.includes("?") ? "&" : "?") + "error=" + code);
}
export async function previewRestartSetup() {
  const client = await previewClient(true);
  const user = await verifiedPreviewUser(client);
  if (user) await resetIncompleteSession(client, user);
  redirect(previewPath);
}

export async function previewGoogleSignIn() {
  const config = previewConfig(process.env);
  if (!config || !googleAuthEnabled(config, process.env)) fail("google");
  const client = await previewClient(true);
  const user = await verifiedPreviewUser(client);
  if (user) await resetIncompleteSession(client, user);
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(config.origin, "google"), skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
  });
  const target = !error && googleAuthorizeUrl(data.url, config);
  if (!target) fail("google");
  redirect(target);
}
export async function previewSignOut() {
  const client = await previewClient(true);
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) fail("retry");
  const config = previewConfig(process.env);
  if (config) (await cookies()).set(resumeCookieName(config), "", {...resumeCookieOptions(config), maxAge:0});
  redirect(previewPath);
}
export async function previewSaveProfile(form: FormData) {
  const client = await previewClient(true);
  const user = await verifiedPreviewUser(client);
  if (!user) fail("login");
  const continuation = await requireSetupContinuation(client, user);
  const input = readProfile(form);
  if (!input) failSetup(continuation, "profile");
  const existing = await client.from("profiles").select("id").eq("id", user.id).maybeSingle();
  if (existing.error) failSetup(continuation, "retry");
  if (!existing.data) {
    const result = await client.from("profiles").insert({ id: user.id, ...input });
    if (result.error && result.error.code !== "23505") failSetup(continuation, "retry");
  }
  revalidatePath(previewPath, "layout");
  redirect(continuation);
}
export async function previewStartSemester(form: FormData) {
  const client = await previewClient(true);
  const user = await verifiedPreviewUser(client);
  if (!user) fail("login");
  const continuation = await requireSetupContinuation(client, user);
  const input = readSemester(form);
  if (!input) failSetup(continuation, "selection");
  const branch = await client.from("branches").select("id").eq("id", input.branch_id).eq("code", "CSE").eq("is_active", true).maybeSingle();
  if (branch.error || !branch.data) failSetup(continuation, "selection");
  // No archive id: the RPC refuses to replace an already active semester,
  // including simultaneous submissions. Never accept a student id from the form.
  const result = await client.rpc("foundation_mutate", { p_action: "start_semester", p_args: input });
  if (result.error) failSetup(continuation, "selection");
  revalidatePath(previewPath, "layout");
  redirect(previewPath);
}

export async function previewRegister(form: FormData) {
  requireLocalEmailAuth();
  const client = await previewClient(true);
  const config = previewConfig(process.env);
  if (!config) fail("retry");
  if (await verifiedPreviewUser(client)) fail("signout");
  const email = readEmail(form), password = readNewPassword(form);
  if (!email || !password) redirect(previewPath + "?mode=register&error=credentials");
  const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: callbackUrl(config.origin,"confirm") } });
  // Confirmation is required on the local test project. Do not onboard via auto-confirm.
  if (data.session) {
    await client.auth.signOut({ scope: "local" });
    fail("confirmation_config");
  }
  // Do not distinguish whether a particular email already exists.
  if (error && error.status && error.status >= 500) fail("retry");
  redirect(previewPath + "?notice=register");
}
export async function previewRecover(form: FormData) {
  requireLocalEmailAuth();
  const client = await previewClient(true);
  const config = previewConfig(process.env);
  if (!config) fail("retry");
  if (await verifiedPreviewUser(client)) fail("signout");
  const email = readEmail(form);
  if (!email) redirect(previewPath + "?mode=recover&error=credentials");
  const { error } = await client.auth.resetPasswordForEmail(email,{ redirectTo:callbackUrl(config.origin,"recovery") });
  if (error && error.status && error.status >= 500) fail("retry");
  redirect(previewPath + "?notice=recover");
}
export async function previewUpdatePassword(form: FormData) {
  requireLocalEmailAuth();
  const client = await previewClient(true);
  // A recovered or normally signed-in user can update only their own password.
  if (!await verifiedPreviewUser(client)) fail("login");
  const password = readNewPassword(form);
  if (!password) redirect(previewPath + "?mode=password&error=credentials");
  const { error } = await client.auth.updateUser({password});
  if (error) redirect(previewPath + "?mode=password&error=password");
  const logout = await client.auth.signOut({scope:"global"});
  if (logout.error) redirect(previewPath + "?error=password_saved");
  redirect(previewPath + "?notice=password");
}
