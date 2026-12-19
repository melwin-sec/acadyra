import "./settings.css";
import {Suspense} from "react";
import {connection} from "next/server";
import {redirect} from "next/navigation";
import {previewClient,verifiedPreviewUser} from "@/lib/foundation-preview/server";
import {WorkspaceNav} from "../workspace-nav";
import {saveSettings} from "./actions";
import Link from "next/link";
const field="settings-field";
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
 return <main id="foundation-main" tabIndex={-1} className="settings-workspace">
 <WorkspaceNav current="settings"/><header className="settings-hero"><p className="settings-eyebrow">YOUR WORKSPACE</p><h1>Settings</h1><p>Manage your profile and academic preferences.</p></header>
 {query.error&&<p className="settings-feedback settings-error" role="alert">{query.error==="invalid"?"Check your profile fields.":"Could not confirm saved settings. Reload before retrying."}</p>}
 {query.notice==="saved"&&<p className="settings-feedback" role="status">Profile settings saved.</p>}
 <section className="settings-panel" aria-labelledby="settings-account"><h2 id="settings-account">Account</h2><p className="settings-muted">Signed in as</p><p className="settings-email">{user.email}</p><Link href="/app?mode=password" className="settings-secondary">Change password</Link></section>
 <form action={saveSettings} className="settings-panel settings-form"><h2>Student profile</h2><div className="settings-fields">
 <label className="block">Full name<input name="name" defaultValue={p.full_name} required minLength={2} maxLength={100} className={field}/></label>
 <label className="block">College (optional)<input name="college" defaultValue={p.college_name??""} maxLength={150} className={field}/></label>
 <label className="block">Admission year (optional)<input name="admission_year" type="number" min={2000} max={new Date().getUTCFullYear()+1} defaultValue={p.admission_year??""} className={field}/></label>
 </div><div className="settings-academic"><h2>Academic preferences</h2><label className="block">Default attendance target (%)<input name="target" type="number" min={75} max={100} step="0.01" defaultValue={p.default_attendance_target} required className={field}/></label>
 <p className="settings-muted">The default applies to new subjects. Existing subject targets and recorded attendance remain unchanged.</p>
 </div><button className="settings-primary">Save profile settings</button>
 </form>
 </main>;
}
export default function SettingsPage({searchParams}:{searchParams:Params}){
 return <Suspense fallback={<main id="foundation-main" aria-busy="true" className="p-6"><p role="status">Loading settings…</p></main>}><SettingsContent searchParams={searchParams}/></Suspense>;
}
