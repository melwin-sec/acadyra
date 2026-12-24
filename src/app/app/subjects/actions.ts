"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import { readCustomSubject, readSubjectPreferences, readReplacement, readRollover } from "@/lib/foundation-preview/subject-input";
import type { Json } from "@/lib/foundation-preview/database.types";

const path = previewPath + "/subjects";
function failure(code: string): never { redirect(path+"?error="+code); }
async function session() {
  const client = await previewClient(true);
  const user = await verifiedPreviewUser(client);
  if (!user) redirect(previewPath+"?error=login");
  return {client,user};
}
async function mutate(action: string, input: Json | null, notice: string) {
  const {client} = await session();
  if (!input) failure("invalid");
  // The database independently validates the verified caller, active semester,
  // subject ownership and all writes under the student's transaction lock.
  const result = await client.rpc("foundation_mutate",{p_action:action,p_args:input});
  if (result.error) failure("save");
  revalidatePath(previewPath, "layout");
  redirect(path+"?notice="+notice);
}
export async function addSubject(form: FormData) {
  await mutate("add_custom_subject",readCustomSubject(form),"added");
}
export async function savePreferences(form: FormData) {
  await mutate("set_subject_preferences",readSubjectPreferences(form),"preferences");
}
export async function replaceSubject(form: FormData) {
  await mutate("replace_choice",readReplacement(form),"replaced");
}
export async function advanceSemester(form: FormData) {
  const {client,user} = await session();
  const input = readRollover(form);
  if (!input) failure("invalid");
  const active = await client.from("student_semesters").select("id,semester,branch_id").eq("user_id",user.id).eq("status","active").maybeSingle();
  if (active.error || !active.data || active.data.id !== input.archive_semester_id || active.data.branch_id !== input.branch_id || input.semester !== active.data.semester+1) failure("stale");
  const branch = await client.from("branches").select("id").eq("id",input.branch_id).eq("code","CSE").eq("is_active",true).maybeSingle();
  if (branch.error || !branch.data) failure("invalid");
  const result = await client.rpc("foundation_mutate",{p_action:"start_semester",p_args:input});
  if (result.error) failure("save");
  revalidatePath(previewPath, "layout");
  redirect(path+"?notice=advanced");
}
