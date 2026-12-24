"use server";
import { revalidatePath } from "next/cache";
import {redirect} from "next/navigation";
import {previewClient,verifiedPreviewUser} from "@/lib/foundation-preview/server";
import {previewPath} from "@/lib/foundation-preview/config";
import {readMarks,readBaseline,readCorrection} from "@/lib/foundation-preview/attendance";
import {validDate} from "@/lib/foundation-preview/timetable";
import type {Json} from "@/lib/foundation-preview/database.types";
const path=previewPath+"/attendance";
async function mutate(action:string,input:Json|null,form:FormData,notice:string){
 const client=await previewClient(true);
 if(!await verifiedPreviewUser(client))redirect(previewPath+"?error=login");
 const date=form.get("view_date");
 const back=path+"?"+(validDate(date)?"date="+date+"&":"");
 if(!input)redirect(back+"error=invalid");
 const result=await client.rpc("foundation_mutate",{p_action:action,p_args:input});
 if(result.error){
  const code=result.error.code==="23P01"?"overlap":result.error.code==="40001"?"stale":result.error.code==="P0001"?"conflict":"save";
  redirect(back+"error="+code);
 }
 revalidatePath(previewPath, "layout");
 redirect(back+"notice="+notice);
}
export async function markDay(form:FormData){await mutate("mark_attendance",readMarks(form),form,"marked");}
export async function saveBaseline(form:FormData){await mutate("save_baseline",readBaseline(form),form,"baseline");}
export async function correctMark(form:FormData){await mutate("correct_attendance",readCorrection(form,false),form,"corrected");}
export async function voidMark(form:FormData){await mutate("void_attendance",readCorrection(form,true),form,"voided");}
