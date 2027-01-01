import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewConfig } from "@/lib/foundation-preview/config";
import { WorkspaceNav } from "../../workspace-nav";
import { avatarFeatureEnabled } from "../avatar-contract";
import { ProfileAvatarEditor } from "../profile-avatar-editor";
import { PersonalDetailsForm } from "./personal-details-form";
import "../profile-avatar.css";
import "../../settings/settings.css";
import "./edit-profile.css";

export default async function EditProfilePage() {
  await connection();
  const client = await previewClient();
  const user = await verifiedPreviewUser(client);
  if (!user) redirect("/app");
  const [profile, semesters] = await Promise.all([
    client.from("profiles").select("full_name,college_name,admission_year").eq("id", user.id).maybeSingle(),
    client.from("student_semesters").select("semester,branch_id", { count: "exact" }).eq("user_id", user.id).eq("status", "active"),
  ]);
  if (profile.error) return <main id="foundation-main" tabIndex={-1} className="settings-workspace"><WorkspaceNav current="profile"/><p role="alert">Unable to load your profile.</p><Link href="/app/profile">Return to Profile</Link></main>;
  if (!profile.data) redirect("/app");
  const p = profile.data;
  const semester = !semesters.error && semesters.count === 1 && semesters.data.length === 1 ? semesters.data[0] : null;
  const branch = semester ? await client.from("branches").select("name,catalogue_metadata->>programme").eq("id", semester.branch_id).maybeSingle() : null;
  // Select only the programme scalar, not the potentially large catalogue metadata document.
  const academic = branch && !branch.error ? branch.data : null;
  const programme = academic && "programme" in academic && typeof academic.programme === "string" ? academic.programme : null;
  const initial = Array.from(p.full_name.trim())[0]?.toUpperCase() || "S";
  return <main id="foundation-main" tabIndex={-1} className="settings-workspace edit-profile-workspace">
    <WorkspaceNav current="profile" />
    <h1 className="sr-only">Edit profile</h1>
    <section className="edit-photo-section" aria-label="Manage profile photo">
      {avatarFeatureEnabled(previewConfig(process.env), process.env)
        ? <ProfileAvatarEditor key={user.id} ownerId={user.id} initial={initial}>{null}</ProfileAvatarEditor>
        : <><span className="profile-avatar" aria-hidden="true">{initial}</span><p className="settings-muted">Photo editing is currently unavailable.</p></>}
    </section>
    <PersonalDetailsForm key={JSON.stringify([user.id, p.full_name, p.college_name, p.admission_year])} ownerId={user.id} name={p.full_name} college={p.college_name ?? ""} admissionYear={p.admission_year?.toString() ?? ""} maxYear={new Date().getUTCFullYear()+1}
      degree={programme ?? "Unavailable"} branch={academic?.name ?? "Unavailable"} semester={semester ? "Semester " + semester.semester : "Unavailable"} email={user.email ?? "Unavailable"} />
  </main>;
}
