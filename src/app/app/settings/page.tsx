import "./settings.css";
import "./minimal-settings.css";
import "../profile/profile-avatar.css";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { WorkspaceNav } from "../workspace-nav";
import { saveSettings } from "./actions";
import ThemeControl from "../theme-control";
import Link from "next/link";
import { previewConfig } from "@/lib/foundation-preview/config";
import { emailAuthEnabled } from "@/lib/foundation-preview/lifecycle";
import { avatarFeatureEnabled } from "../profile/avatar-contract";
import { ProfileAvatarEditor } from "../profile/profile-avatar-editor";
import { SettingsSubmitButton } from "./settings-submit-button";
import { ConfirmSignOut } from "./confirm-sign-out";
import { DELETION_ENABLED } from "@/lib/foundation-preview/account-deletion-intent";
import { DeleteAccount } from "./deletion/delete-account";
import packageInfo from "../../../../package.json";

const support = [
  { href: "/help", label: "Help Center", path: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm-3-14a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 4h.01" },
  { href: "/contact", label: "Contact and Support", path: "M21 11a9 9 0 0 1-9 9H3l2-4a9 9 0 1 1 16-5Z" },
  { href: "/privacy", label: "Privacy Policy", path: "m12 3 8 3v6c0 4-3 7-8 9-5-2-8-5-8-9V6l8-3Z" },
  { href: "/terms", label: "Terms of Service", path: "M6 3h9l3 3v15H6zM9 11h6m-6 4h6" },
] as const;
type Params = Promise<{error?:string;notice?:string}>;
async function SettingsContent({searchParams}:{searchParams:Params}){
 await connection();
 const client=await previewClient(),user=await verifiedPreviewUser(client);
 if(!user)redirect("/app");
 const query=await searchParams;
 const result=await client.from("profiles").select("full_name,default_attendance_target").eq("id",user.id).maybeSingle();
 if(result.error)return <main id="foundation-main" tabIndex={-1} className="settings-workspace"><WorkspaceNav current="settings"/><p role="alert">Unable to load your settings.</p><Link href="/app">Dashboard</Link></main>;
 if(!result.data)redirect("/app");
 const p=result.data;
 const initial=Array.from(p.full_name.trim())[0]?.toUpperCase()||"S";
 const profileLink=<Link href="/app/profile" prefetch={false} className="minimal-settings-profile" aria-label="View student profile"><span><strong>{p.full_name}</strong><span className="settings-muted">View profile</span></span><span aria-hidden="true">›</span></Link>;
 const passwordAvailable=emailAuthEnabled(previewConfig(process.env));
 return <main id="foundation-main" tabIndex={-1} className="settings-workspace minimal-settings">
 <WorkspaceNav current="settings"/>
 <h1 className="sr-only">Settings</h1>
 <section className="minimal-settings-account" aria-label="Student account">
 {avatarFeatureEnabled(previewConfig(process.env), process.env) ? <ProfileAvatarEditor key={user.id} ownerId={user.id} initial={initial} readOnly>{profileLink}</ProfileAvatarEditor> : <><span className="profile-avatar" aria-hidden="true">{initial}</span>{profileLink}</>}
 </section>
 {query.error&&<p className="settings-feedback settings-error" role="alert">{query.error==="invalid"?"Check your attendance target.":"Could not confirm saved settings. Reload before retrying."}</p>}
 {query.notice==="saved"&&<p className="settings-feedback" role="status">Attendance preference saved.</p>}
 <section className="minimal-settings-section" aria-labelledby="settings-appearance"><h2 id="settings-appearance">Appearance</h2><ThemeControl/><p className="settings-muted">This preference is stored in your browser when storage is available.</p></section>
 <form action={saveSettings} className="minimal-settings-section settings-form"><input type="hidden" name="expected_owner" value={user.id}/>
 <h2>Academic preferences</h2><div className="minimal-settings-target"><label>Default attendance target (%)<input name="target" type="number" min={75} max={100} step="0.01" defaultValue={p.default_attendance_target} required className="settings-field"/></label><SettingsSubmitButton/></div>
 <p className="settings-muted">The default applies to new subjects. Existing subject targets and recorded attendance remain unchanged.</p></form>
 <section className="minimal-settings-section" aria-labelledby="settings-semester"><h2 id="settings-semester">Academic management</h2><nav aria-label="Semester management" className="minimal-settings-links"><Link href="/app/subjects?manage=semester" prefetch={false}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m2 9 10-5 10 5-10 5-10-5Zm4 2v6c4 3 8 3 12 0v-6m4-2v7"/></svg><span>Manage semester</span><span aria-hidden="true">›</span></Link></nav></section>
 <section className="minimal-settings-section" aria-labelledby="settings-support"><h2 id="settings-support">Help and information</h2><nav aria-label="Account information" className="minimal-settings-links">{support.map(item=><Link key={item.href} href={item.href}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.path}/></svg><span>{item.label}</span><span aria-hidden="true">›</span></Link>)}</nav></section>
 <section className="minimal-settings-section" aria-labelledby="settings-account"><h2 id="settings-account">Account</h2>
 {passwordAvailable ? <Link href="/app?mode=password" className="settings-secondary">Change password</Link> : null}
 <ConfirmSignOut/>
 {DELETION_ENABLED && <DeleteAccount key={user.id} ownerId={user.id}/>}
 </section>
 <footer className="minimal-settings-footer"><strong>Acadyra</strong><span>Version {packageInfo.version}</span></footer>
 </main>;
}
export default function SettingsPage({searchParams}:{searchParams:Params}){
 return <SettingsContent searchParams={searchParams}/>;
}
