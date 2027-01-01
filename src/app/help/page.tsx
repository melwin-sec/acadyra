import type { Metadata } from "next";
import Link from "next/link";
import { InfoSection, PublicInfo } from "@/components/site/public-info";

export const metadata: Metadata = { description: "Student guide to ACADYRA: sign-in, attendance, timetable, subjects, insights, semester management, profile, settings, installation and troubleshooting." };

export default function HelpPage() {
  return <PublicInfo kind="help" title="Help Center" intro="Learn how to set up your workspace, manage your academic records and use ACADYRA for everyday student planning.">
    <InfoSection title="Sign in and set up your account">
      <ol className="list-decimal space-y-2 pl-5">
        <li>Open the <Link className="ux-link" href="/app" prefetch={false}>student workspace</Link> and select Continue with Google. Use your own authorized Google account and the same account each time.</li>
        <li>Enter your full name to create your student profile.</li>
        <li>Select an available semester and choose Load subjects. The current setup uses the approved KTU 2024 CSE catalogue; not every branch or semester is necessarily available.</li>
        <li>Review compulsory subjects and select the elective or other required choices actually assigned by your college. Choose Confirm subjects and start semester when the choices are correct.</li>
        <li>Open your timetable when ready. Timetable setup is optional after confirmation.</li>
      </ol>
      <p>If setup expires, sign in with Google again to continue. Registration and catalogue availability may be limited. Do not create a second account just to recover existing records. See the <Link className="ux-link" href="/terms">Terms of Service</Link> for eligibility and account responsibilities.</p>
    </InfoSection>
    <InfoSection title="Find your way around">
      <p>The <Link className="ux-link" href="/app" prefetch={false}>Home</Link> workspace gives you an overview of your academic day, attendance and subjects. Use the five main navigation destinations for daily work.</p>
      <ul className="list-disc space-y-2 pl-5">
        <li><Link className="ux-link" href="/app/attendance" prefetch={false}>Attendance</Link>: record actual classes, review subject totals and correct saved outcomes.</li>
        <li><Link className="ux-link" href="/app/timetable" prefetch={false}>Timetable</Link>: view daily and weekly schedules, edit classes and manage exceptions.</li>
        <li><Link className="ux-link" href="/app/subjects" prefetch={false}>Subjects</Link>: review courses, personal subjects and attendance preferences.</li>
        <li><Link className="ux-link" href="/app/insights" prefetch={false}>Insights</Link>: review attendance health, trends and planning estimates.</li>
      </ul>
      <p>Open the profile icon to view your identity and academic details. From Profile, choose Edit profile to change personal details, or open the settings icon for <Link className="ux-link" href="/app/settings" prefetch={false}>Settings</Link>. On mobile, the account pages use their own navigation header. On larger screens, the workspace navigation remains available.</p>
    </InfoSection>
    <InfoSection title="Configure your timetable">
      <ol className="list-decimal space-y-2 pl-5">
        <li>Open Timetable and the weekly editor. Choose a day, subject and start and end periods. Add or edit the class, then select Save weekly timetable to persist the changes.</li>
        <li>Leave unused periods free. Set optional period start and end times in Optional period timings, then choose Save period timings.</li>
        <li>Review the Daily schedule for the relevant date. Use Mark date as holiday, Cancel scheduled class or Save extra class as appropriate.</li>
      </ol>
      <p>Check counting modes against your college practice. Configure separate periods for consecutive theory classes that you need to mark independently. A laboratory session can span multiple periods but count once if the subject uses the session counting method.</p>
      <p>For a replacement, cancel the original scheduled class and add the actual replacement before recording attendance. Avoid overlapping periods. If attendance is already saved, review and correct or void the original entry first. Changing the weekly timetable may change earlier displayed schedules but does not rewrite saved attendance.</p>
    </InfoSection>
    <InfoSection title="Record attendance">
      <ol className="list-decimal space-y-2 pl-5">
        <li>Open Attendance and select the correct date. Scheduled classes load automatically where available.</li>
        <li>Choose Present for a conducted class you attended, Absent for a conducted class you missed, or Cancelled for a class that was not conducted. Leave uncertain outcomes unmarked.</li>
        <li>Use bulk marking when appropriate, or Add additional class for a valid unscheduled class. Check the selected outcomes and periods, then choose Save attendance.</li>
        <li>Review Recorded attendance for the selected date. Use Correct or void record to fix mistakes, supply the requested reason and confirm the action. Voided records retain an audit history.</li>
      </ol>
      <p>Selected outcomes are drafts until saving succeeds. Unmarked scheduled classes can be completed later. Future actual attendance cannot be recorded. Do not duplicate existing records or classes already included in a baseline.</p>
    </InfoSection>
    <InfoSection title="Understand subject statistics">
      <p>Each subject has its own attended and conducted totals. Cancelled and voided records do not contribute counted units. Attendance percentage is attended units divided by conducted units, multiplied by 100. A subject with no counted units displays Not started.</p>
      <p>For example, 18 attended units out of 24 conducted units gives 75% attendance. Units can represent individual periods or whole sessions depending on the saved counting method; they are not always the number of timetable entries.</p>
      <p>Reference targets of 75% and 85%, together with your configured subject target, help show allowable absences and recovery units. These are informational calculations, not a guarantee of examination eligibility. Verify official attendance and rules with your college.</p>
    </InfoSection>
    <InfoSection title="Manage your subjects">
      <p>Open Subjects and select a course to view its details. Under Attendance preferences, choose Edit preferences, set the subject target between 75% and 100% and choose Each period or Entire session once as appropriate. Select Save preferences. Existing saved attendance must not be treated as automatically recalculated using new counting settings.</p>
      <p>Use Add personal subject when you need to track a course that is not in your selected list. Enter its name, optional code and correct subject type. A personal subject does not change your official university curriculum.</p>
      <p>Where Correct subject choice is available, select the actual assigned replacement. Confirm only after reviewing the consequences: the old subject is archived, its attendance and baseline are retained, and its timetable entries and exceptions are removed. Nothing is transferred automatically to the replacement.</p>
    </InfoSection>
    <InfoSection title="Plan ahead with Insights">
      <p>Review attendance health to identify subjects that may need attention. Use Plan by subject to explore missed classes, recovery and goal simulations. The 75% and 85% references are informational; your saved subject target controls personal planning.</p>
      <p>In Plan leave by date, choose a future date range within the active semester and the supported 90-day horizon. The estimate uses your saved timetable, counting preferences and known schedule exceptions. Where a supported academic calendar option is available, review its coverage and assumptions. If timetable data is missing, set it up or use the subject planner.</p>
      <p>Historical trends show counted, dated records by day, week or month. Baseline totals contribute to current attendance but are not assigned to invented historical dates. Subjects without recorded counted units may have no trend.</p>
      <p>Planning tools are estimates, not official decisions. Simulating leave never records an absence. Interactive future planning is available only for your active semester.</p>
    </InfoSection>
    <InfoSection title="Starting partway through a semester">
      <p>In Attendance, find the relevant Subject attendance summary and open Enter previous attendance baseline. Enter accurate attended and conducted totals and the date through which they apply, inclusive. Review the values and save.</p>
      <p>Record subsequent classes normally, but do not count the same classes again within the baseline coverage period. To fix a baseline, use Revise existing baseline where available and provide the requested reason. Review any overlap warning before relying on the totals.</p>
    </InfoSection>
    <InfoSection title="Move to another semester">
      <ol className="list-decimal space-y-2 pl-5">
        <li>Open Profile, then Settings, then Manage semester.</li>
        <li>Review Semester progression, available curriculum choices and any suggested choices. Select the actual assigned subjects for the next available semester.</li>
        <li>Review and confirm the rollover. Starting the next semester archives the previous one; existing subjects and attendance stay in that previous semester.</li>
      </ol>
      <p>Use the archived semester links in Subjects, Attendance, Timetable or Insights to review historical information. Archived semesters and replacement subjects are read only. Do not start a new semester merely to correct an attendance record.</p>
    </InfoSection>
    <InfoSection title="Profile and Edit profile">
      <p>Profile shows your name, sign-in email and available academic details. Choose Edit profile to update your full name, optional college or optional admission year, then select Save changes. Degree, branch, current semester and sign-in email are read-only here and managed separately.</p>
      <h3>Manage your profile photo</h3>
      <p>When photo editing is available, choose a supported JPEG, PNG or WebP image in Edit profile, review the square preview and select Save photo. Choose Cancel preview if you do not want to keep the selected picture. To replace an existing photo, select a new one and save it. To remove it, choose Remove photo and Confirm removal; your initial will be shown instead.</p>
      <p>Photo changes and personal details are saved separately. Complete both save actions if you changed both. Review any unsaved-change warning before leaving the editor. If a photo request fails, use Retry photo when offered and check the saved photo before retrying a change.</p>
    </InfoSection>
    <InfoSection title="Settings and account">
      <ul className="list-disc space-y-2 pl-5">
        <li>Appearance: choose Light, Dark or System. Your preference is stored in your browser when storage is available; otherwise it may be temporary.</li>
        <li>Academic preferences: set the default attendance target from 75% to 100% and save. It applies to new subjects; existing subject targets and recorded attendance remain unchanged.</li>
        <li>Academic management: open Manage semester to review available semester progression.</li>
        <li>Help and information: open Help Center, Contact and Support, Privacy Policy or Terms of Service.</li>
        <li>Account: use Sign out and confirm when finished, particularly on shared devices.</li>
      </ul>
      <p>Self-service deletion is currently unavailable. The deletion control is not shown. For account closure or personal data requests, contact support; sending an email does not automatically delete or export your information. See the <Link className="ux-link" href="/privacy">Privacy Policy</Link> for details.</p>
    </InfoSection>
    <InfoSection title="Install and reload ACADYRA">
      <p>ACADYRA can be opened directly in a supported browser. Where your browser offers an Install app or Add to Home Screen option, use it to create an installed shortcut. On iPhone or iPad, check the browser share menu for the available home-screen option. Exact labels and availability depend on your device and browser.</p>
      <p>Open the installed icon and sign in with the same Google account. An internet connection is needed for sign-in and server-backed academic operations. Offline saving is not promised.</p>
      <p>Use the browser or installed shortcut native refresh action when available. If the standalone window offers no refresh action, close and reopen the shortcut or open ACADYRA in the browser. Save or review unsaved changes first. Removing a shortcut does not delete your account.</p>
    </InfoSection>
    <InfoSection title="Frequently asked questions">
      <div className="space-y-4">
        <div><h3 className="font-semibold">Why is Google sign-in denied?</h3><p>Check your internet connection and choose the intended Google account. If setup expired, restart sign-in. Access or catalogue availability can be limited; contact support if the problem continues. Do not send passwords or verification codes.</p></div>
        <div><h3 className="font-semibold">Does ACADYRA automatically mark attendance?</h3><p>No. You choose the outcomes and explicitly save them. Timetable entries and planning simulations are not actual attendance.</p></div>
        <div><h3 className="font-semibold">Why does my attendance differ from college records?</h3><p>Check dates, baseline totals, counting modes, saved outcomes and void history. Verify official records with your college. Do not add duplicate classes to force a match.</p></div>
        <div><h3 className="font-semibold">What if a save fails or I lose connection?</h3><p>Keep your draft if possible, reconnect and check the saved records before retrying. If the result is uncertain, reload after preserving important unsaved details. Do not mark the same classes twice.</p></div>
        <div><h3 className="font-semibold">Why is a subject or semester unavailable?</h3><p>Only supported catalogue choices are offered. Archived semesters are read only. Contact support with the course or semester name if you think an available choice is missing.</p></div>
        <div><h3 className="font-semibold">Why is my photo missing?</h3><p>Check whether photo editing is available and whether the photo was saved. If retrieval fails, use Retry photo when offered. Do not repeatedly upload if the previous save result is uncertain.</p></div>
        <div><h3 className="font-semibold">Can I delete my account or export my records?</h3><p>Self-service deletion is currently unavailable. Automatic export is also unavailable. Contact support for a manually reviewed privacy request. Signing out or revoking Google access does not itself erase saved records.</p></div>
        <div><h3 className="font-semibold">Can I change my appearance preference?</h3><p>Yes. Open Profile, then Settings, and select Appearance. Browser storage availability determines whether the preference persists.</p></div>
      </div>
    </InfoSection>
    <InfoSection title="Need more help?">
      <p>Visit <Link className="ux-link" href="/contact">Contact and Support</Link> for account access, academic issues, bug reports, accessibility concerns, security or privacy requests and feedback. Choose the appropriate email subject and describe the affected page and steps. Do not send credentials or unredacted private records.</p>
    </InfoSection>
  </PublicInfo>;
}
