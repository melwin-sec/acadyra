import Link from "next/link";
import "./entry.css";
import StudentDashboard from "./student-dashboard";
import { connection } from "next/server";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath, previewConfig } from "@/lib/foundation-preview/config";
import { emailAuthEnabled, googleAuthEnabled } from "@/lib/foundation-preview/lifecycle";
import { approvedSemesters, groupCourses } from "@/lib/foundation-preview/input";
import { previewSignIn, previewSignOut, previewSaveProfile, previewStartSemester, previewRegister, previewRecover, previewUpdatePassword, previewGoogleSignIn } from "./actions";
import { EntrySubmitButton } from "./entry-submit-button";
import { EntryIntro } from "./entry-presentation";
import { OnboardingProgress } from "./onboarding-progress";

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
  const googleOnlyEntry = !user && !emailEnabled;
  if (googleOnlyEntry) {
    content = <section aria-label="Google authentication">
      {googleEnabled ? <form action={previewGoogleSignIn} className="entry-google-form">
        <EntrySubmitButton className="entry-google" variant="premium-secondary" pendingLabel="Connecting to Google…" googleIcon>Continue with Google</EntrySubmitButton>
      </form> : <p role="alert" className="entry-feedback ux-message ux-message-error">Google sign-in is temporarily unavailable. Contact the project owner.</p>}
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
    const [profile, active] = await Promise.all([
      client.from("profiles").select("id,full_name").eq("id",user.id).maybeSingle(),
      client.from("student_semesters").select("id,semester").eq("user_id",user.id).eq("status","active").maybeSingle(),
    ]);
    if (profile.error) content = <p role="alert" className="entry-feedback ux-message ux-message-error">Unable to load your profile. Refresh and try again.</p>;
    else if (!profile.data) {
      content = <form action={previewSaveProfile} aria-labelledby="entry-profile-title" className={`${panel} space-y-4`}>
        <OnboardingProgress stage="profile" />
        <h2 id="entry-profile-title" className="entry-panel-title">Create your student profile</h2>
        <p className="entry-description">Start with your name.</p>
        <label className="entry-field-label">Full name<input className={field} name="name" autoComplete="name" minLength={2} maxLength={100} required/></label>
        <EntrySubmitButton className={button} variant="premium-primary" pendingLabel="Saving profile…">Continue</EntrySubmitButton>
      </form>;
    } else {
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
            <OnboardingProgress stage="academic" />
            <h2 id="entry-academic-title" className="entry-panel-title">Academic setup</h2>
            <p className="entry-description">{branch.data.name} — KTU 2024 catalogue.</p>
            <form action={previewPath} method="get" className="entry-semester-form" aria-describedby="semester-change-warning">
              <label className="entry-field-label">Semester<select name="semester" defaultValue={semester} className={field}>{available.map(n => <option key={n} value={n}>S{n}</option>)}</select></label>
              <button className={`${button} ux-button ux-premium-secondary`} type="submit" disabled={!available.length}>Load subjects</button>
            </form>
            <p id="semester-change-warning" className="entry-note">Loading subjects clears unsaved choices. Your semester is saved only when you confirm.</p>
            <p className="entry-note">Only catalogue-verified semesters are available.</p>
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
              <p className="entry-note">Set up your timetable from Home after confirming.</p>
              <EntrySubmitButton className={button} variant="premium-primary" pendingLabel="Saving your choices…">Confirm subjects and start semester</EntrySubmitButton>
            </form>}
          </section>;
        }
      }
    }
  }
  const message = typeof query.error === "string" && Object.hasOwn(messages,query.error) ? messages[!emailEnabled && query.error === "callback" ? "hosted_callback" : query.error] : null;
  const studentSetup = Boolean(user) && !studentDashboardActive && !(emailEnabled && query.mode === "password");
  const notices: Record<string,string> = {
    register: "If registration can proceed, you will receive a confirmation email. Open its link in this browser to continue.",
    recover: "If the account is eligible, you will receive a recovery email. Open its link in this browser to continue.",
    confirmed: "Email confirmed. Continue your academic setup.",
    google: studentSetup ? "Signed in with Google" : "Signed in with Google. Continue your academic setup.",
    password: "Password saved. Sign in with your new password.",
  };
  const notice = typeof query.notice === "string" && Object.hasOwn(notices,query.notice) && (emailEnabled || query.notice === "google") ? notices[query.notice] : null;
  const environmentSummary = config?.mode === "hosted-dev"
    ? "Hosted development — authorized test accounts only. Changes are saved to the hosted database."
    : config?.mode === "local"
      ? "Local test environment — synthetic accounts only."
      : "Manage your subjects, timetable and attendance.";
  return <main id="foundation-main" tabIndex={-1} className={studentDashboardActive ? "mx-auto max-w-3xl space-y-6 px-4 py-10" : googleOnlyEntry ? "entry-main entry-main-google" : studentSetup ? "entry-main entry-main-setup" : "entry-main"}>
    {googleOnlyEntry && <Link href="/" className="entry-back-link" aria-label="Back to landing page" title="Back to landing page">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m12 5-7 7 7 7M5 12h14"/></svg>
    </Link>}
    {studentDashboardActive ? <>
      {config && <p className="text-sm text-muted">{environmentSummary}</p>}
      {message && <p role="alert" className="entry-feedback ux-message ux-message-error">{message}</p>}
      {notice && <p role="status" className="entry-feedback ux-message ux-message-success">{notice}</p>}
      {content}
    </> : <div className={`entry-layout ${googleOnlyEntry ? "entry-layout-google" : user ? "entry-layout-setup" : "entry-layout-auth"}`}>
      {googleOnlyEntry ? <h1 className="entry-google-title">Sign in to Acadyra</h1> : studentSetup ? <h1 className="entry-setup-title">Complete your setup</h1> : <EntryIntro authenticated={Boolean(user)} environmentSummary={environmentSummary} />}
      <div className="entry-content">
        {studentSetup && (config?.mode === "hosted-dev" || config?.mode === "local") && <p className="entry-environment">{environmentSummary}</p>}
        {message && <p role="alert" className="entry-feedback ux-message ux-message-error">{message}</p>}
        {notice && <p role="status" className={`entry-feedback ux-message ux-message-success${studentSetup ? " entry-setup-notice" : ""}`}>{notice}</p>}
        {content}
        {emailEnabled && !user && <nav aria-label="Authentication" className="entry-links">
          <Link className="ux-link" href={previewPath} prefetch={false}>Sign in</Link>
          <Link className="ux-link" href={previewPath+"?mode=register"} prefetch={false}>Register</Link>
          <Link className="ux-link" href={previewPath+"?mode=recover"} prefetch={false}>Forgot password?</Link>
        </nav>}
        {emailEnabled && user && query.mode !== "password" && <Link className="entry-change-password ux-link" href={previewPath+"?mode=password"} prefetch={false}>Change password</Link>}
        {user && <form action={previewSignOut} className="entry-signout"><EntrySubmitButton className={button} variant="premium-outline" pendingLabel="Signing out…">Sign out</EntrySubmitButton></form>}
      </div>
    </div>}
  </main>;
}
export default function PreviewPage({ searchParams }: { searchParams: Params }) {
  return <PreviewContent searchParams={searchParams}/>;
}
