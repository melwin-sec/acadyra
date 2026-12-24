import { WorkspaceLoading } from "../workspace-loading";
import "./settings.css";
import {Suspense} from "react";
import {connection} from "next/server";
import {redirect} from "next/navigation";
import {previewClient,verifiedPreviewUser} from "@/lib/foundation-preview/server";
import {WorkspaceNav} from "../workspace-nav";
import {saveSettings} from "./actions";
import {previewSignOut} from "../actions";
import ThemeControl from "../theme-control";
import Link from "next/link";
import { previewConfig } from "@/lib/foundation-preview/config";
import { emailAuthEnabled } from "@/lib/foundation-preview/lifecycle";
import { SettingsSubmitButton } from "./settings-submit-button";
const field="settings-field";
type Params=Promise<{error?:string;notice?:string}>;
async function SettingsContent({searchParams}:{searchParams:Params}){
 await connection();
 const client=await previewClient(),user=await verifiedPreviewUser(client);
 if(!user)redirect("/app");
 const query=await searchParams;
 const result=await client.from("profiles").select("full_name,college_name,admission_year,default_attendance_target").eq("id",user.id).maybeSingle();
 if(result.error)return <main id="foundation-main" tabIndex={-1} className="p-6"><p role="alert">Unable to load your settings.</p><Link href="/app">Dashboard</Link></main>;
 if(!result.data)redirect("/app");
 const p=result.data;
 const passwordAvailable=emailAuthEnabled(previewConfig(process.env));
 return <main id="foundation-main" tabIndex={-1} className="settings-workspace">
 <WorkspaceNav current="settings"/><header className="settings-hero"><p className="settings-eyebrow">YOUR WORKSPACE</p><h1>Settings</h1><p>Manage your account, appearance and academic preferences.</p><p className="settings-muted">Changes to academic defaults apply to new subjects.</p><Link href="/app/profile" className="settings-secondary">View student profile</Link></header>
 {query.error&&<p className="settings-feedback settings-error" role="alert">{query.error==="invalid"?"Check your profile fields.":"Could not confirm saved settings. Reload before retrying."}</p>}
 {query.notice==="saved"&&<p className="settings-feedback" role="status">Profile settings saved.</p>}
 <section className="settings-panel" aria-labelledby="settings-account"><h2 id="settings-account">Account</h2><p className="settings-muted">Signed in as</p><p className="settings-email">{user.email}</p>{passwordAvailable ? <Link href="/app?mode=password" className="settings-secondary">Change password</Link> : <p className="settings-muted">Password changes are unavailable under the current sign-in policy.</p>}</section>
 <section className="settings-panel settings-appearance" aria-labelledby="settings-appearance"><h2 id="settings-appearance">Appearance preferences</h2><p className="settings-muted">This preference is stored in your browser.</p><ThemeControl/></section>
 <form action={saveSettings} className="settings-panel settings-form"><h2>Personal details</h2><p className="settings-muted">Review your details and save to apply edits.</p><div className="settings-fields">
 <label className="block">Full name<input name="name" defaultValue={p.full_name} required minLength={2} maxLength={100} className={field}/></label>
 <label className="block">College (optional)<input name="college" defaultValue={p.college_name??""} maxLength={150} className={field}/></label>
 <label className="block">Admission year (optional)<input name="admission_year" type="number" min={2000} max={new Date().getUTCFullYear()+1} defaultValue={p.admission_year??""} className={field}/></label>
 </div><div className="settings-academic"><h2>Academic preferences</h2><label className="block">Default attendance target (%)<input name="target" type="number" min={75} max={100} step="0.01" defaultValue={p.default_attendance_target} required className={field}/></label>
 <p className="settings-muted">The default applies to new subjects. Existing subject targets and recorded attendance remain unchanged.</p>
 </div><div className="settings-save"><p className="settings-muted">Profile and academic preferences are saved together.</p><SettingsSubmitButton/></div>
 </form>
 <section className="settings-panel" aria-labelledby="settings-support"><h2 id="settings-support">Help and information</h2><nav aria-label="Account information" className="ux-stack"><Link className="ux-link" href="/help">Help Center</Link><Link className="ux-link" href="/contact">Contact and Support</Link><Link className="ux-link" href="/privacy">Privacy Policy</Link><Link className="ux-link" href="/terms">Terms of Service</Link></nav></section>
 <section className="settings-panel settings-danger" aria-labelledby="settings-deletion"><h2 id="settings-deletion">Danger zone</h2><h3>Delete account</h3><p>Account deletion is currently unavailable. No deletion request can be submitted here.</p><p className="settings-muted">When enabled, deletion will permanently remove your personal academic records and ACADYRA account. Shared academic catalogue entries will remain. It will not delete your Google account.</p><button type="button" disabled aria-describedby="deletion-unavailable" className="settings-secondary">Delete account</button><p id="deletion-unavailable" className="settings-muted">Security verification is required before this feature can be enabled. For account assistance, <Link href="/contact" className="ux-link">contact support</Link>.</p></section>
 <form action={previewSignOut}><button type="submit" className="foundation-signout">Sign out</button></form>
 </main>;
}
export default function SettingsPage({searchParams}:{searchParams:Params}){
 return <Suspense fallback={<WorkspaceLoading message="Loading settings…"/>}><SettingsContent searchParams={searchParams}/></Suspense>;
}
