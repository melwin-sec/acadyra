import { Suspense } from "react";
import StudentDashboard from "./student-dashboard";
import { connection } from "next/server";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath, previewConfig } from "@/lib/foundation-preview/config";
import { emailAuthEnabled, googleAuthEnabled } from "@/lib/foundation-preview/lifecycle";
import { approvedSemesters, groupCourses } from "@/lib/foundation-preview/input";
import { previewSignIn, previewSignOut, previewSaveProfile, previewStartSemester, previewRegister, previewRecover, previewUpdatePassword, previewGoogleSignIn } from "./actions";

const button = "rounded-lg bg-brand-indigo px-4 py-2 text-white font-medium";
const field = "w-full rounded-lg border border-current/20 bg-transparent p-2";
const messages: Record<string, string> = {
  login: "Sign-in failed. Use a confirmed account.",
  google: "Google sign-in could not be completed. Try again in the same browser. If access is restricted, contact the project owner.",
  google_only: "ACADYRA currently uses Google sign-in. Continue with your authorized Google account.",
  profile: "Enter a name between 2 and 100 characters.",
  selection: "Subject setup could not be completed. Check the selections and try again.",
  retry: "The student workspace is temporarily unavailable. Try again.",
  callback: "This email link is invalid, expired, or was opened in another browser. Request a new link.",
  hosted_callback: "This authentication link is invalid, expired, or was opened in another browser. Start sign-in again.",
  signout: "Sign out of the current account before starting another authentication flow.",
  credentials: "Enter a valid email and, where required, matching passwords of 12–128 characters.",
  confirmation_config: "Email confirmation is required. Contact support.",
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
  const config = previewConfig(process.env);
  const emailEnabled = emailAuthEnabled(config);
  const googleEnabled = googleAuthEnabled(config, process.env);
  let content;
  if (!user && !emailEnabled) {
    content = <section aria-label="Google authentication" className="mx-auto max-w-md space-y-4 rounded-xl border border-current/20 p-5 sm:p-6">
      <h2 className="text-xl font-semibold">Welcome to ACADYRA</h2>
      <p>Sign in or create your student account with Google. Use the same Google account each time to keep your academic records together.</p>
      {googleEnabled ? <form action={previewGoogleSignIn}>
        <button className="w-full rounded-lg border border-current/30 px-4 py-3 font-medium" type="submit">Continue with Google</button>
      </form> : <p role="alert">Google sign-in is temporarily unavailable. Contact the project owner.</p>}
      <p className="text-sm text-muted">New accounts are subject to the current registration access policy. If you previously used email and password, contact the project owner before creating another account.</p>
    </section>;
  } else if (emailEnabled && user && query.mode === "password") {
    content = <form action={previewUpdatePassword} className="space-y-4">
      <h2 className="text-xl font-semibold">Set a new password</h2>
      <label className="block">New password<input className={field} name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <label className="block">Confirm new password<input className={field} name="confirmation" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <button className={button}>Save password and sign out</button>
    </form>;
  } else if (emailEnabled && !user && query.mode === "register") {
    content = <form action={previewRegister} className="space-y-4">
      <h2 className="text-xl font-semibold">Create an account</h2>
      <label className="block">Email<input className={field} name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <label className="block">Password<input className={field} name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <label className="block">Confirm password<input className={field} name="confirmation" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <button className={button}>Request confirmation email</button>
    </form>;
  } else if (emailEnabled && !user && query.mode === "recover") {
    content = <form action={previewRecover} className="space-y-4">
      <h2 className="text-xl font-semibold">Reset your password</h2>
      <label className="block">Email<input className={field} name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <button className={button}>Request recovery email</button>
    </form>;
  } else if (!user) {
    content = <form action={previewSignIn} className="space-y-4">
      <h2 className="text-xl font-semibold">Sign in</h2>
      <p>Sign in with your confirmed student account.</p>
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
        content = <StudentDashboard client={client} userId={user.id} semesterId={active.data.id} semester={active.data.semester} fullName={profile.data.full_name}/>;
      } else {
        const branch = await client.from("branches").select("id,name,catalogue_metadata").eq("code","CSE").eq("is_active",true).maybeSingle();
        if (branch.error || !branch.data) content = <p role="alert">CSE catalogue is unavailable. No semester has been created.</p>;
        else {
          const available = approvedSemesters(branch.data.catalogue_metadata);
          const requested = query.semester === undefined ? available[0] : typeof query.semester === "string" && /^[1-5]$/.test(query.semester) ? Number(query.semester) : undefined;
          const semester = requested !== undefined && available.includes(requested) ? requested : available[0];
          const rows = semester === undefined || (query.semester !== undefined && requested !== semester) ? null : await client.from("curriculum").select("id,semester,allocation_type,selection_slot,minimum_selections,maximum_selections,subjects(code,name)").eq("branch_id",branch.data.id).eq("semester",semester).eq("is_active",true).order("selection_slot").order("id");
          const plan = !rows || rows.error ? null : groupCourses(rows.data);
          content = <section className="space-y-4">
            <h2 className="text-xl font-semibold">Academic setup</h2>
            <p>{branch.data.name} — KTU 2024 catalogue</p>
            <form action={previewPath} method="get" className="flex flex-wrap items-end gap-3">
              <label>Semester<select name="semester" defaultValue={semester} className={field}>{available.map(n => <option key={n} value={n}>S{n}</option>)}</select></label>
              <button className={button} disabled={!available.length}>Load subjects</button>
            </form>
            <p className="text-sm">Only approved semesters are available. Other semesters remain closed until catalogue verification is complete.</p>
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
  const message = typeof query.error === "string" && Object.hasOwn(messages,query.error) ? messages[!emailEnabled && query.error === "callback" ? "hosted_callback" : query.error] : null;
  const notices: Record<string,string> = {
    register: "If registration can proceed, you will receive a confirmation email. Open it in this browser.",
    recover: "If the account is eligible, you will receive a recovery email. Open it in this browser.",
    confirmed: "Email confirmed. Continue your academic setup.",
    google: "Signed in with Google. Continue your academic setup.",
    password: "Password saved. Sign in with your new password.",
  };
  const notice = typeof query.notice === "string" && Object.hasOwn(notices,query.notice) && (emailEnabled || query.notice === "google") ? notices[query.notice] : null;
  return <main id="foundation-main" tabIndex={-1} className="mx-auto max-w-3xl space-y-6 px-4 py-10">
    <h1 className="text-2xl font-semibold sm:text-3xl">Your academic workspace</h1>
    <p className="text-sm text-muted">{previewConfig(process.env)?.mode === "hosted-dev" ? "Hosted development — authorized test accounts only. Changes are saved to the hosted database." : previewConfig(process.env)?.mode === "local" ? "Local test environment — synthetic accounts only." : "Manage your subjects, timetable and attendance."}</p>
    {message && <p role="alert" className="rounded-lg border border-danger p-3">{message}</p>}
    {notice && <p role="status" className="rounded-lg border border-current/20 p-3">{notice}</p>}
    {content}
    {emailEnabled && !user && <nav aria-label="Authentication" className="flex flex-wrap gap-4 text-sm">
      <a className="underline" href={previewPath}>Sign in</a>
      <a className="underline" href={previewPath+"?mode=register"}>Register</a>
      <a className="underline" href={previewPath+"?mode=recover"}>Forgot password?</a>
    </nav>}
    {emailEnabled && user && query.mode !== "password" && <a className="underline text-sm" href={previewPath+"?mode=password"}>Change password</a>}
    {user && <form action={previewSignOut}><button className={button}>Sign out</button></form>}
  </main>;
}
export default function PreviewPage({ searchParams }: { searchParams: Params }) {
  return <Suspense fallback={<main id="foundation-main" tabIndex={-1} className="p-6" aria-busy="true"><p role="status">Loading your workspace…</p></main>}><PreviewContent searchParams={searchParams}/></Suspense>;
}
