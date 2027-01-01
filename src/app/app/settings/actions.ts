"use server";
import { revalidatePath } from "next/cache";
import {redirect} from "next/navigation";
import {previewClient,verifiedPreviewUser} from "@/lib/foundation-preview/server";
import {readAttendancePreference} from "@/lib/foundation-preview/settings";
const path="/app/settings";
export async function saveSettings(form:FormData){
 const client=await previewClient(true);
 const user=await verifiedPreviewUser(client);
 if(!user)redirect("/app");
 if(form.get("expected_owner")!==user.id)redirect(path+"?error=save");
 const input=readAttendancePreference(form);
 if(!input)redirect(path+"?error=invalid");
 const saved=await client.from("profiles").update(input).eq("id",user.id).select("id").maybeSingle();
 if(saved.error||!saved.data)redirect(path+"?error=save");
 revalidatePath("/app", "layout");
 redirect(path+"?notice=saved");
}
