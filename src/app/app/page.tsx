import "./entry.css";
import { Suspense } from "react";
import StudentDashboard from "./student-dashboard";
import { connection } from "next/server";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath, previewConfig } from "@/lib/foundation-preview/config";
import { emailAuthEnabled, googleAuthEnabled } from "@/lib/foundation-preview/lifecycle";
import { approvedSemesters, groupCourses } from "@/lib/foundation-preview/input";
import { previewSignIn, previewSignOut, previewSaveProfile, previewStartSemester, previewRegister, previewRecover, previewUpdatePassword, previewGoogleSignIn } from "./actions";
import { EntrySubmitButton } from "./entry-submit-button";

const button = "entry-button";
const field = "entry-field ux-control";
const panel = "entry-panel ux-card ux-card-raised";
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
  let studentDashboardActive = false;
  if (!user && !emailEnabled) {
    content = <section aria-label="Google authentication" className={`${panel} space-y-4`}>
      <p className="entry-step">Account access</p>
      <h2 id="entry-google-title" className="entry-panel-title">Welcome to ACADYRA</h2>
      <p>Sign in or create your student account with Google. Use the same Google account each time to keep your academic records together.</p>
      {googleEnabled ? <form action={previewGoogleSignIn}>
        <EntrySubmitButton className="entry-google" variant="premium-secondary" pendingLabel="Connecting to Google…">Continue with Google</EntrySubmitButton>
      </form> : <p role="alert" className="entry-feedback ux-message ux-message-error">Google sign-in is temporarily unavailable. Contact the project owner.</p>}
      <p className="entry-note">New accounts are subject to the current registration access policy. If you previously used email and password, contact the project owner before creating another account.</p>
    </section>;
  } else if (emailEnabled && user && query.mode === "password") {
    content = <form action={previewUpdatePassword} aria-labelledby="entry-password-title" className={`${panel} space-y-4`}>
      <p className="entry-step">Account access</p>
      <h2 id="entry-password-title" className="entry-panel-title">Set a new password</h2>
      <p className="entry-description">Choose and confirm a new password. You will be signed out after it is saved.</p>
      <label className="entry-field-label">New password<input className={field} name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <label className="entry-field-label">Confirm new password<input className={field} name="confirmation" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <EntrySubmitButton className={button} variant="premium-primary" pendingLabel="Saving and signing out…">Save password and sign out</EntrySubmitButton>
    </form>;
  } else if (emailEnabled && !user && query.mode === "register") {
    content = <form action={previewRegister} aria-labelledby="entry-register-title" className={`${panel} space-y-4`}>
      <p className="entry-step">Account access</p>
      <h2 id="entry-register-title" className="entry-panel-title">Create an account</h2>
      <p className="entry-description">Request a confirmation email, then open its link in this browser to continue.</p>
      <label className="entry-field-label">Email<input className={field} name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <label className="entry-field-label">Password<input className={field} name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <label className="entry-field-label">Confirm password<input className={field} name="confirmation" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <EntrySubmitButton className={button} variant="premium-primary" pendingLabel="Requesting confirmation email…">Request confirmation email</EntrySubmitButton>
    </form>;
  } else if (emailEnabled && !user && query.mode === "recover") {
    content = <form action={previewRecover} aria-labelledby="entry-recovery-title" className={`${panel} space-y-4`}>
      <p className="entry-step">Account recovery</p>
      <h2 id="entry-recovery-title" className="entry-panel-title">Reset your password</h2>
      <p className="entry-description">Enter your account email. If the account is eligible, a recovery link will be sent.</p>
      <label className="entry-field-label">Email<input className={field} name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <EntrySubmitButton className={button} variant="premium-primary" pendingLabel="Requesting recovery email…">Request recovery email</EntrySubmitButton>
    </form>;
  } else if (!user) {
    content = <form action={previewSignIn} aria-labelledby="entry-signin-title" className={`${panel} space-y-4`}>
      <p className="entry-step">Account access</p>
      <h2 id="entry-signin-title" className="entry-panel-title">Sign in</h2>
      <p className="entry-description">Use your confirmed student account to continue.</p>
      <label className="entry-field-label">Email<input className={field} name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <label className="entry-field-label">Password<input className={field} name="password" type="password" autoComplete="current-password" required maxLength={256}/></label>
      <EntrySubmitButton className={button} variant="premium-primary" pendingLabel="Signing in…">Sign in</EntrySubmitButton>
    </form>;
  } else {
    const profile = await client.from("profiles").select("id,full_name").eq("id",user.id).maybeSingle();
    if (profile.error) content = <p role="alert" className="entry-feedback ux-message ux-message-error">Unable to load your profile. Refresh and try again.</p>;
    else if (!profile.data) {
      content = <form action={previewSaveProfile} aria-labelledby="entry-profile-title" className={`${panel} space-y-4`}>
        <p className="entry-step">Student setup · 1 of 2</p>
        <h2 id="entry-profile-title" className="entry-panel-title">Create your student profile</h2>
        <p className="entry-description">Add your name to continue to the approved academic setup for your programme.</p>
        <label className="entry-field-label">Full name<input className={field} name="name" autoComplete="name" minLength={2} maxLength={100} required/></label>
        <EntrySubmitButton className={button} variant="premium-primary" pendingLabel="Saving profile…">Continue</EntrySubmitButton>
      </form>;
    } else {
      const active = await client.from("student_semesters").select("id,semester").eq("user_id",user.id).eq("status","active").maybeSingle();
      if (active.error) content = <p role="alert" className="entry-feedback ux-message ux-message-error">Unable to load your semester. Refresh and try again.</p>;
      else if (active.data) {
        studentDashboardActive = true;
        content = <StudentDashboard client={client} userId={user.id} semesterId={active.data.id} semester={active.data.semester} fullName={profile.data.full_name}/>;
      } else {
        const branch = await client.from("branches").select("id,name,catalogue_metadata").eq("code","CSE").eq("is_active",true).maybeSingle();
        if (branch.error || !branch.data) content = <p role="alert" className="entry-feedback ux-message ux-message-error">CSE catalogue is unavailable. No semester has been created.</p>;
        else {
          const available = approvedSemesters(branch.data.catalogue_metadata);
          const requested = query.semester === undefined ? available[0] : typeof query.semester === "string" && /^[1-5]$/.test(query.semester) ? Number(query.semester) : undefined;
          const semester = requested !== undefined && available.includes(requested) ? requested : available[0];
          const rows = semester === undefined || (query.semester !== undefined && requested !== semester) ? null : await client.from("curriculum").select("id,semester,allocation_type,selection_slot,minimum_selections,maximum_selections,subjects(code,name)").eq("branch_id",branch.data.id).eq("semester",semester).eq("is_active",true).order("selection_slot").order("id");
          const plan = !rows || rows.error ? null : groupCourses(rows.data);
          content = <section aria-labelledby="entry-academic-title" className={`${panel} space-y-5`}>
            <p className="entry-step">Student setup · 2 of 2</p>
            <h2 id="entry-academic-title" className="entry-panel-title">Academic setup</h2>
            <p className="entry-description">{branch.data.name} — KTU 2024 catalogue. Review the required subjects and make each required choice before confirming your semester.</p>
            <form action={previewPath} method="get" className="entry-semester-form">
              <label className="entry-field-label">Semester<select name="semester" defaultValue={semester} className={field}>{available.map(n => <option key={n} value={n}>S{n}</option>)}</select></label>
              <button className={`${button} ux-button ux-premium-secondary`} type="submit" disabled={!available.length}>Load subjects</button>
            </form>
            <p className="entry-note">Only approved semesters are available. Other semesters remain closed until catalogue verification is complete.</p>
            {!plan ? <p role="alert" className="entry-feedback ux-message ux-message-error">Subject choices are unavailable. Nothing has been saved.</p> : <form action={previewStartSemester} className="entry-selection-form">
              <input type="hidden" name="branch" value={branch.data.id}/>
              <input type="hidden" name="semester" value={semester}/>
              <section aria-labelledby="entry-compulsory-title">
                <h3 id="entry-compulsory-title" className="entry-group-title">Compulsory subjects</h3>
                <ul className="entry-subjects">{plan.fixed.map(row => <li key={row.id}>{row.subjects?.name} ({row.subjects?.code})</li>)}</ul>
              </section>
              {plan.groups.map(group => <fieldset key={group.slot} className="entry-choice space-y-2">
                <legend className="font-semibold">{labels[group.slot] ?? group.slot} — select one</legend>
                <select className={field} name="choice" aria-label={labels[group.slot] ?? group.slot} defaultValue="" required>
                  <option value="" disabled>Select your assigned subject</option>
                  {group.courses.map(row => <option key={row.id} value={row.id}>{row.subjects?.name} ({row.subjects?.code})</option>)}
                </select>
              </fieldset>)}
              <p className="entry-note">Your required choices are not selected in advance. Review them before continuing.</p>
              <EntrySubmitButton className={button} variant="premium-primary" pendingLabel="Saving your choices…">Confirm subjects and start semester</EntrySubmitButton>
            </form>}
          </section>;
        }
      }
    }
  }
  const message = typeof query.error === "string" && Object.hasOwn(messages,query.error) ? messages[!emailEnabled && query.error === "callback" ? "hosted_callback" : query.error] : null;
  const notices: Record<string,string> = {
    register: "If registration can proceed, you will receive a confirmation email. Open its link in this browser to continue.",
    recover: "If the account is eligible, you will receive a recovery email. Open its link in this browser to continue.",
    confirmed: "Email confirmed. Continue your academic setup.",
    google: "Signed in with Google. Continue your academic setup.",
    password: "Password saved. Sign in with your new password.",
  };
  const notice = typeof query.notice === "string" && Object.hasOwn(notices,query.notice) && (emailEnabled || query.notice === "google") ? notices[query.notice] : null;
  const environmentSummary = config?.mode === "hosted-dev"
    ? "Hosted development — authorized test accounts only. Changes are saved to the hosted database."
    : config?.mode === "local"
      ? "Local test environment — synthetic accounts only."
      : "Manage your subjects, timetable and attendance.";
  return <main id="foundation-main" tabIndex={-1} className={studentDashboardActive ? "mx-auto max-w-3xl space-y-6 px-4 py-10" : "entry-main"}>
    {studentDashboardActive ? <>
      <h1 className="text-2xl font-semibold sm:text-3xl">Your academic workspace</h1>
      <p className="text-sm text-muted">{environmentSummary}</p>
      {message && <p role="alert" className="entry-feedback ux-message ux-message-error">{message}</p>}
      {notice && <p role="status" className="entry-feedback ux-message ux-message-success">{notice}</p>}
      {content}
      {emailEnabled && user && query.mode !== "password" && <a className="underline text-sm" href={previewPath+"?mode=password"}>Change password</a>}
      {user && <form action={previewSignOut}><button className={button}>Sign out</button></form>}
    </> : <div className="entry-layout">
      <header className="entry-intro">
        <p className="entry-kicker">Student workspace</p>
        <h1 className="entry-page-title">Your academic workspace</h1>
        <p className="entry-lede">Your student workspace and academic setup start here.</p>
        <p className="entry-environment">{environmentSummary}</p>
      </header>
      <div className="entry-content">
        {message && <p role="alert" className="entry-feedback ux-message ux-message-error">{message}</p>}
        {notice && <p role="status" className="entry-feedback ux-message ux-message-success">{notice}</p>}
        {content}
        {emailEnabled && !user && <nav aria-label="Authentication" className="entry-links">
          <a className="ux-link" href={previewPath}>Sign in</a>
          <a className="ux-link" href={previewPath+"?mode=register"}>Register</a>
          <a className="ux-link" href={previewPath+"?mode=recover"}>Forgot password?</a>
        </nav>}
        {emailEnabled && user && query.mode !== "password" && <a className="entry-change-password ux-link" href={previewPath+"?mode=password"}>Change password</a>}
        {user && <form action={previewSignOut} className="entry-signout"><EntrySubmitButton className={button} variant="premium-outline" pendingLabel="Signing out…">Sign out</EntrySubmitButton></form>}
      </div>
    </div>}
  </main>;
}
export default function PreviewPage({ searchParams }: { searchParams: Params }) {
  return <Suspense fallback={<main id="foundation-main" tabIndex={-1} className="entry-main" aria-busy="true"><div className="entry-loading ux-message ux-message-loading"><p role="status">Loading your workspace…</p></div></main>}><PreviewContent searchParams={searchParams}/></Suspense>;
}
