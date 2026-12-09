import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import { groupCourses } from "@/lib/foundation-preview/input";
import { previewSignIn, previewSignOut, previewSaveProfile, previewStartSemester, previewRegister, previewRecover, previewUpdatePassword } from "./actions";

const button = "rounded-lg bg-brand-indigo px-4 py-2 text-white font-medium";
const field = "w-full rounded-lg border border-current/20 bg-transparent p-2";
const messages: Record<string, string> = {
  login: "Sign-in failed. Use a confirmed local test account.",
  profile: "Enter a name between 2 and 100 characters.",
  selection: "Subject setup could not be completed. Check the selections and try again.",
  retry: "The local database is temporarily unavailable. Try again.",
  callback: "This email link is invalid, expired, or was opened in another browser. Request a new link.",
  signout: "Sign out of the current account before starting another authentication flow.",
  credentials: "Enter a valid email and, where required, matching passwords of 12–128 characters.",
  confirmation_config: "The local Auth server must require email confirmation. Ask the developer to correct its configuration.",
  password: "Password update failed. Request a fresh recovery link and try again.",
  password_saved: "Password saved, but session revocation could not be verified. Sign out and try signing in again.",
};
const labels: Record<string,string> = { science: "Science subject", wellness: "Wellness subject", hmc: "Humanities subject" };
type Params = Promise<{ semester?: string; error?: string; mode?: string; notice?: string }>;

async function PreviewContent({ searchParams }: { searchParams: Params }) {
  await connection();
  const client = await previewClient();
  const query = await searchParams;
  const user = await verifiedPreviewUser(client);
  const semester = typeof query.semester === "string" && /^[1-5]$/.test(query.semester) ? Number(query.semester) : 1;
  let content;
  if (user && query.mode === "password") {
    content = <form action={previewUpdatePassword} className="space-y-4">
      <h2 className="text-xl font-semibold">Set a new password</h2>
      <label className="block">New password<input className={field} name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <label className="block">Confirm new password<input className={field} name="confirmation" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <button className={button}>Save password and sign out</button>
    </form>;
  } else if (!user && query.mode === "register") {
    content = <form action={previewRegister} className="space-y-4">
      <h2 className="text-xl font-semibold">Register a local test account</h2>
      <label className="block">Email<input className={field} name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <label className="block">Password<input className={field} name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <label className="block">Confirm password<input className={field} name="confirmation" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <button className={button}>Request confirmation email</button>
    </form>;
  } else if (!user && query.mode === "recover") {
    content = <form action={previewRecover} className="space-y-4">
      <h2 className="text-xl font-semibold">Reset your password</h2>
      <label className="block">Email<input className={field} name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <button className={button}>Request recovery email</button>
    </form>;
  } else if (!user) {
    content = <form action={previewSignIn} className="space-y-4">
      <h2 className="text-xl font-semibold">Sign in</h2>
      <p>Use a confirmed synthetic account from the disposable local Supabase project.</p>
      <label className="block">Email<input className={field} name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <label className="block">Password<input className={field} name="password" type="password" autoComplete="current-password" required maxLength={256}/></label>
      <button className={button}>Sign in</button>
    </form>;
  } else {
    const profile = await client.from("profiles").select("id,full_name").eq("id",user.id).maybeSingle();
    if (profile.error) content = <p role="alert">Unable to load your profile. Refresh and try again.</p>;
    else if (!profile.data) {
      content = <form action={previewSaveProfile} className="space-y-4">
        <h2 className="text-xl font-semibold">Create your student profile</h2>
        <label className="block">Full name<input className={field} name="name" autoComplete="name" minLength={2} maxLength={100} required/></label>
        <button className={button}>Continue</button>
      </form>;
    } else {
      const active = await client.from("student_semesters").select("id,semester").eq("user_id",user.id).eq("status","active").maybeSingle();
      if (active.error) content = <p role="alert">Unable to load your semester. Refresh and try again.</p>;
      else if (active.data) {
        const subjects = await client.from("student_subjects").select("id,name,code").eq("user_id",user.id).eq("student_semester_id",active.data.id).eq("status","active").order("name");
        content = <section className="space-y-3">
          <h2 className="text-xl font-semibold">Welcome, {profile.data.full_name}</h2>
          <p>Semester {active.data.semester} is active. Your profile and subject list are saved.</p>
          {subjects.error ? <p role="alert">Unable to load your subjects.</p> : <ul className="space-y-2">{subjects.data?.map(s => <li key={s.id}>{s.name} {s.code && <small>({s.code})</small>}</li>)}</ul>}
          <Link className="inline-block rounded-lg border border-current/40 px-4 py-2 font-medium" href={previewPath+"/subjects"}>Manage subjects</Link>
          <Link className="inline-block rounded-lg border border-current/40 px-4 py-2 font-medium" href={previewPath+"/timetable"}>Manage timetable</Link>
          <Link className="inline-block rounded-lg border border-current/40 px-4 py-2 font-medium" href={previewPath+"/attendance"}>Manage attendance</Link>
          <p className="text-sm">The existing attendance dashboard is not connected to this database.</p>
        </section>;
      } else {
        const branch = await client.from("branches").select("id,name").eq("code","CSE").eq("is_active",true).maybeSingle();
        if (branch.error || !branch.data) content = <p role="alert">CSE test catalogue is unavailable. No semester has been created.</p>;
        else {
          const rows = await client.from("curriculum").select("id,semester,allocation_type,selection_slot,minimum_selections,maximum_selections,subjects(code,name)").eq("branch_id",branch.data.id).eq("semester",semester).eq("is_active",true).order("selection_slot").order("id");
          const plan = rows.error ? null : groupCourses(rows.data);
          content = <section className="space-y-4">
            <h2 className="text-xl font-semibold">Academic setup</h2>
            <p>{branch.data.name} — KTU 2024 candidate catalogue</p>
            <form action={previewPath} method="get" className="flex flex-wrap items-end gap-3">
              <label>Semester<select name="semester" defaultValue={semester} className={field}>{[1,2,3,4,5].map(n => <option key={n} value={n}>S{n}</option>)}</select></label>
              <button className={button}>Load subjects</button>
            </form>
            <p className="text-sm">S6–S8 are unavailable until catalogue verification is complete.</p>
            {!plan ? <p role="alert">Subject choices are unavailable. Nothing has been saved.</p> : <form action={previewStartSemester} className="space-y-5">
              <input type="hidden" name="branch" value={branch.data.id}/>
              <input type="hidden" name="semester" value={semester}/>
              <h3 className="font-semibold">Compulsory subjects</h3>
              <ul className="space-y-1">{plan.fixed.map(row => <li key={row.id}>{row.subjects?.name} ({row.subjects?.code})</li>)}</ul>
              {plan.groups.map(group => <fieldset key={group.slot} className="space-y-2 rounded-lg border border-current/20 p-3">
                <legend className="font-semibold">{labels[group.slot] ?? group.slot} — select one</legend>
                <select className={field} name="choice" aria-label={labels[group.slot] ?? group.slot} defaultValue="" required>
                  <option value="" disabled>Select your assigned subject</option>
                  {group.courses.map(row => <option key={row.id} value={row.id}>{row.subjects?.name} ({row.subjects?.code})</option>)}
                </select>
              </fieldset>)}
              <button className={button}>Confirm subjects and start semester</button>
            </form>}
          </section>;
        }
      }
    }
  }
  const message = typeof query.error === "string" && Object.hasOwn(messages,query.error) ? messages[query.error] : null;
  const notices: Record<string,string> = {
    register: "If registration can proceed, a confirmation email will appear in the local test inbox. Open it in this browser.",
    recover: "If the account is eligible, a recovery email will appear in the local test inbox. Open it in this browser.",
    confirmed: "Email confirmed. Continue your academic setup.",
    password: "Password saved. Sign in with your new password.",
  };
  const notice = typeof query.notice === "string" && Object.hasOwn(notices,query.notice) ? notices[query.notice] : null;
  return <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
    <h1 className="text-2xl font-semibold sm:text-3xl">ACADYRA Foundation Preview</h1>
    <p className="rounded-lg border border-current/20 p-3 text-sm">Local development only · Candidate catalogue · Do not use real student data.</p>
    {message && <p role="alert" className="rounded-lg border border-danger p-3">{message}</p>}
    {notice && <p role="status" className="rounded-lg border border-current/20 p-3">{notice}</p>}
    {content}
    {!user && <nav aria-label="Authentication" className="flex flex-wrap gap-4 text-sm">
      <a className="underline" href={previewPath}>Sign in</a>
      <a className="underline" href={previewPath+"?mode=register"}>Register</a>
      <a className="underline" href={previewPath+"?mode=recover"}>Forgot password?</a>
    </nav>}
    {user && query.mode !== "password" && <a className="underline text-sm" href={previewPath+"?mode=password"}>Change password</a>}
    {user && <form action={previewSignOut}><button className={button}>Sign out</button></form>}
  </main>;
}
export default function PreviewPage({ searchParams }: { searchParams: Params }) {
  return <Suspense fallback={<main className="p-6">Loading foundation preview…</main>}><PreviewContent searchParams={searchParams}/></Suspense>;
}
