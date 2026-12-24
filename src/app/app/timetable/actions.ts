"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import { readWeek, readTimings, readException, readDeleteException, validDate } from "@/lib/foundation-preview/timetable";
import type { Json } from "@/lib/foundation-preview/database.types";

const path=previewPath+"/timetable";
async function mutate(action:string,input:Json|null,form:FormData,notice:string) {
  const client=await previewClient(true);
  if (!await verifiedPreviewUser(client)) redirect(previewPath+"?error=login");
  const date=form.get("view_date");
  const back=path+"?"+(validDate(date)?"date="+date+"&":"");
  if(!input) redirect(back+"error=invalid");
  const result=await client.rpc("foundation_mutate",{p_action:action,p_args:input});
  if(result.error) {
    const code=result.error.code==="40001"?"stale":result.error.code==="23P01"?"overlap":result.error.code==="P0001"?"conflict":"save";
    redirect(back+"error="+code);
  }
  revalidatePath(previewPath, "layout");
  redirect(back+"notice="+notice);
}
export async function saveWeek(form:FormData) {await mutate("save_timetable",readWeek(form),form,"week");}
export async function saveTimings(form:FormData) {await mutate("set_period_timings",readTimings(form),form,"timings");}
export async function addException(form:FormData) {await mutate("add_exception",readException(form),form,"exception");}
export async function removeException(form:FormData) {await mutate("delete_exception",readDeleteException(form),form,"removed");}
