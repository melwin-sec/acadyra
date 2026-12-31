"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { readPersonalDetails } from "@/lib/foundation-preview/settings";

export type EditProfileState = { error: string };
export async function savePersonalDetails(_state: EditProfileState, form: FormData): Promise<EditProfileState> {
  const client = await previewClient(true);
  const user = await verifiedPreviewUser(client);
  if (!user) redirect("/app");
  if (form.get("expected_owner") !== user.id) return { error: "Your session changed. Reopen Edit profile before saving." };
  const input = readPersonalDetails(form);
  if (!input) return { error: "Check your personal details and try again." };
  const saved = await client.from("profiles").update(input).eq("id", user.id).select("id").maybeSingle();
  if (saved.error || !saved.data) return { error: "Could not confirm the save. Check your connection before retrying." };
  revalidatePath("/app", "layout");
  redirect("/app/profile");
}
