"use server";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import { readProfile, readSemester } from "@/lib/foundation-preview/input";

function fail(code: string): never {
  redirect(previewPath + "?error=" + code);
}
export async function previewSignIn(form: FormData) {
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
export async function previewSignOut() {
  const client = await previewClient(true);
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) fail("retry");
  redirect(previewPath);
}
export async function previewSaveProfile(form: FormData) {
  const client = await previewClient(true);
  const user = await verifiedPreviewUser(client);
  if (!user) fail("login");
  const input = readProfile(form);
  if (!input) fail("profile");
  const existing = await client.from("profiles").select("id").eq("id", user.id).maybeSingle();
  if (existing.error) fail("retry");
  if (!existing.data) {
    const result = await client.from("profiles").insert({ id: user.id, ...input });
    if (result.error && result.error.code !== "23505") fail("retry");
  }
  redirect(previewPath);
}
export async function previewStartSemester(form: FormData) {
  const client = await previewClient(true);
  const user = await verifiedPreviewUser(client);
  if (!user) fail("login");
  const input = readSemester(form);
  if (!input) fail("selection");
  const branch = await client.from("branches").select("id").eq("id", input.branch_id).eq("code", "CSE").eq("is_active", true).maybeSingle();
  if (branch.error || !branch.data) fail("selection");
  // No archive id: the RPC refuses to replace an already active semester,
  // including simultaneous submissions. Never accept a student id from the form.
  const result = await client.rpc("foundation_mutate", { p_action: "start_semester", p_args: input });
  if (result.error) fail("selection");
  redirect(previewPath);
}
