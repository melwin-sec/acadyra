import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { WorkspaceNav } from "../workspace-nav";
import { previewConfig } from "@/lib/foundation-preview/config";
import { avatarFeatureEnabled } from "./avatar-contract";
import { ProfileAvatarEditor } from "./profile-avatar-editor";
import "./profile-avatar.css";
import "../settings/settings.css";

async function ProfileContent() {
  await connection();
  const client = await previewClient();
  const user = await verifiedPreviewUser(client);
  if (!user) redirect("/app");
  const [profile, semesters] = await Promise.all([
    client.from("profiles").select("full_name,college_name,admission_year,default_attendance_target").eq("id", user.id).maybeSingle(),
    client.from("student_semesters").select("id,semester,status", { count: "exact" }).eq("user_id", user.id).eq("status", "active"),
  ]);
  if (profile.error) return <main id="foundation-main" tabIndex={-1} className="settings-workspace"><p role="alert">Unable to load your profile.</p><Link href="/app">Dashboard</Link></main>;
  if (!profile.data) redirect("/app");
  const p = profile.data;
  const initial = Array.from(p.full_name.trim())[0]?.toUpperCase() || "S";
  const avatarEnabled = avatarFeatureEnabled(previewConfig(process.env), process.env);
  const identity = <div className="profile-identity"><p className="settings-eyebrow">STUDENT PROFILE</p><h1>{p.full_name}</h1><p className="settings-muted">{user.email}</p></div>;
  const semester = !semesters.error && semesters.count === semesters.data.length && semesters.data.length === 1 ? semesters.data[0] : null;
  return <main id="foundation-main" tabIndex={-1} className="settings-workspace">
    <WorkspaceNav current="profile" />
    <header className="settings-hero profile-hero">
      {avatarEnabled
        ? <ProfileAvatarEditor key={user.id} ownerId={user.id} initial={initial} readOnly>{identity}</ProfileAvatarEditor>
        : <><span className="profile-avatar" aria-hidden="true">{initial}</span>{identity}</>}
      <Link href="/app/profile/edit" className="settings-secondary">Edit profile</Link>
    </header>
    <section className="settings-panel" aria-labelledby="profile-academic">
      <h2 id="profile-academic">Academic overview</h2>
      <dl className="profile-facts">
        <div><dt>College</dt><dd>{p.college_name || "Not provided"}</dd></div>
        <div><dt>Admission year</dt><dd className="settings-numeric">{p.admission_year ?? "Not provided"}</dd></div>
        <div><dt>Active semester</dt><dd>{semester ? "Semester " + semester.semester : semesters.error || semesters.count !== semesters.data?.length || (semesters.data?.length ?? 0) > 1 ? "Unavailable" : "Not configured"}</dd></div>
        <div><dt>Default attendance target</dt><dd className="settings-numeric">{p.default_attendance_target}%</dd></div>
      </dl>
      <Link href="/app/subjects" className="settings-secondary">Manage subjects and semester</Link>
    </section>
    <section className="settings-panel" aria-labelledby="profile-preferences">
      <h2 id="profile-preferences">Account preferences</h2>
      <p className="settings-muted">Manage personal details, appearance, account access and academic defaults in Settings.</p>
      <Link href="/app/settings" className="settings-secondary">Open settings</Link>
    </section>
  </main>;
}
export default function ProfilePage() {
  return <ProfileContent />;
}
