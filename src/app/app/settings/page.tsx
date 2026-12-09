import {Suspense} from "react";
import {connection} from "next/server";
import {redirect} from "next/navigation";
import {previewClient,verifiedPreviewUser} from "@/lib/foundation-preview/server";
import {WorkspaceNav} from "../workspace-nav";
import {saveSettings} from "./actions";
import Link from "next/link";
const field="w-full rounded-lg border p-2";
type Params=Promise<{error?:string;notice?:string}>;
async function SettingsContent({searchParams}:{searchParams:Params}){
 await connection();
 const client=await previewClient(),user=await verifiedPreviewUser(client);
 if(!user)redirect("/app");
 const query=await searchParams;
 const result=await client.from("profiles").select("full_name,college_name,admission_year,default_attendance_target").eq("id",user.id).maybeSingle();
 if(result.error)return <main id="foundation-main" className="p-6"><p role="alert">Unable to load your settings.</p><Link href="/app">Dashboard</Link></main>;
 if(!result.data)redirect("/app");
 const p=result.data;
 return <main id="foundation-main" tabIndex={-1} className="mx-auto max-w-3xl space-y-6 px-4 py-8">
 <WorkspaceNav current="settings"/><h1 className="text-2xl font-semibold">Settings</h1>
 {query.error&&<p role="alert">{query.error==="invalid"?"Check your profile fields.":"Could not confirm saved settings. Reload before retrying."}</p>}
 {query.notice==="saved"&&<p role="status">Profile settings saved.</p>}
 <p className="text-sm">Account: {user.email}</p>
 <form action={saveSettings} className="space-y-4 rounded-xl border p-4">
 <label className="block">Full name<input name="name" defaultValue={p.full_name} required minLength={2} maxLength={100} className={field}/></label>
 <label className="block">College (optional)<input name="college" defaultValue={p.college_name??""} maxLength={150} className={field}/></label>
 <label className="block">Admission year (optional)<input name="admission_year" type="number" min={2000} max={new Date().getUTCFullYear()+1} defaultValue={p.admission_year??""} className={field}/></label>
 <label className="block">Default attendance target (%)<input name="target" type="number" min={75} max={100} step="0.01" defaultValue={p.default_attendance_target} required className={field}/></label>
 <p className="text-sm">The default applies to new subjects. Existing subject targets and recorded attendance remain unchanged.</p>
 <button className="rounded-lg border px-4 py-2">Save profile settings</button>
 </form><Link href="/app?mode=password" className="underline">Change password</Link>
 </main>;
}
export default function SettingsPage({searchParams}:{searchParams:Params}){
 return <Suspense fallback={<main id="foundation-main" aria-busy="true" className="p-6"><p role="status">Loading settings…</p></main>}><SettingsContent searchParams={searchParams}/></Suspense>;
}
