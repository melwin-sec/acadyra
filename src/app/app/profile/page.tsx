import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { WorkspaceNav } from "../workspace-nav";
import { previewConfig } from "@/lib/foundation-preview/config";
import { avatarFeatureEnabled } from "./avatar-contract";
import { ProfileAvatarEditor } from "./profile-avatar-editor";
import { ProfileFacts } from "./profile-facts";
import "./profile-avatar.css";
import "../settings/settings.css";
import "./minimal-profile.css";

async function ProfileContent() {
  await connection();
  const client = await previewClient();
  const user = await verifiedPreviewUser(client);
  if (!user) redirect("/app");
  const [profile, semesters] = await Promise.all([
    client.from("profiles").select("full_name,college_name,admission_year").eq("id", user.id).maybeSingle(),
    client.from("student_semesters").select("semester,branch_id", { count: "exact" }).eq("user_id", user.id).eq("status", "active"),
  ]);
  if (profile.error) return <main id="foundation-main" tabIndex={-1} className="settings-workspace"><WorkspaceNav current="profile"/><p role="alert">Unable to load your profile.</p><Link href="/app">Dashboard</Link></main>;
  if (!profile.data) redirect("/app");
  const p = profile.data;
  const initial = Array.from(p.full_name.trim())[0]?.toUpperCase() || "S";
  const avatarEnabled = avatarFeatureEnabled(previewConfig(process.env), process.env);
  const semester = !semesters.error && semesters.count === 1 && semesters.data.length === 1 ? semesters.data[0] : null;
  const semesterUnavailable = Boolean(semesters.error || semesters.count !== semesters.data?.length || (semesters.data?.length ?? 0) > 1);
  const branch = semester ? await client.from("branches").select("name,catalogue_metadata->>programme").eq("id", semester.branch_id).maybeSingle() : null;
  const academic = branch && !branch.error ? branch.data : null;
  const programme = academic && "programme" in academic && typeof academic.programme === "string" ? academic.programme : null;
  const identity = <div className="profile-identity"><h1>{p.full_name}</h1>{user.email && <p className="settings-muted">{user.email}</p>}</div>;
  return <main id="foundation-main" tabIndex={-1} className="settings-workspace minimal-profile">
    <WorkspaceNav current="profile" />
    <section className="minimal-profile-identity" aria-label="Student identity">
      {avatarEnabled
        ? <ProfileAvatarEditor key={user.id} ownerId={user.id} initial={initial} readOnly>{identity}</ProfileAvatarEditor>
        : <><span className="profile-avatar" aria-hidden="true">{initial}</span>{identity}</>}
      <Link href="/app/profile/edit" prefetch={false} className="settings-secondary minimal-profile-edit">Edit profile</Link>
    </section>
    <ProfileFacts degree={programme} branch={academic?.name ?? null} college={p.college_name} admissionYear={p.admission_year} semester={semester ? "Semester " + semester.semester : null} unavailable={semesterUnavailable || Boolean(semester && (!academic || !programme))} />
  </main>;
}
export default function ProfilePage() {
  return <ProfileContent />;
}
