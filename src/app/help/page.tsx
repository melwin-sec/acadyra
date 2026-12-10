import type { Metadata } from "next";
import Link from "next/link";
import { InfoSection, PublicInfo } from "@/components/site/public-info";

export const metadata: Metadata = { title: "Help Center | ACADYRA", description: "Getting started with ACADYRA, timetables and attendance." };

export default function HelpPage() {
  return <PublicInfo title="Help Center" intro="Get started with the current version of ACADYRA and keep your attendance records accurate.">
    <InfoSection title="Sign in and set up your account">
      <p>Open the <Link className="text-brand-blue underline" href="/app">student workspace</Link> and continue with your authorized Google account. New registration may be restricted. Use the same Google account each time to keep your academic records together.</p>
      <p>Enter your name, select an available semester and choose the subjects assigned by your college. Only approved catalogue semesters appear. You can update profile details under Settings.</p>
    </InfoSection>
    <InfoSection title="Configure your timetable">
      <p>In Timetable, enter your weekly classes and optional period timings. Check the subject counting mode against your college practice: per period or per session. For consecutive theory classes you need to mark independently, configure separate periods. A laboratory session may span multiple periods but count once if configured that way.</p>
      <p>Use the daily schedule to record holidays, cancellations and extra classes. For replacements, cancel the original scheduled class and add the actual replacement before recording attendance. Avoid overlapping periods. If attendance is already saved, review and correct or void the original entry first.</p>
    </InfoSection>
    <InfoSection title="Record attendance">
      <ol className="list-decimal space-y-2 pl-5">
        <li>Open Attendance and select the correct date. Scheduled classes load automatically.</li>
        <li>Choose Present if you attended a conducted class, Absent if you missed it, or Cancelled if it was not conducted. Leave unknown outcomes unmarked.</li>
        <li>Use the bulk marking controls or add an additional class where needed. Confirm and select Save attendance. Unmarked scheduled classes can be completed later.</li>
        <li>Review recorded attendance after saving. Use the correction or void controls for mistakes, entering the requested reason and confirmation. Voided records retain an audit history.</li>
      </ol>
      <p>Future actual attendance cannot be recorded. Changing the weekly timetable may change the schedule shown for earlier dates; recorded attendance is retained separately.</p>
    </InfoSection>
    <InfoSection title="Understand subject statistics">
      <p>Each subject has its own attended and conducted totals. Cancelled and voided records do not contribute counted units. Percentage is attended units divided by conducted units, multiplied by 100. A subject with no counted units displays Not started.</p>
      <p>Reference targets of 75% and 85% and the configured subject target show allowable absences and recovery units. Simulations are temporary calculations. These figures are not a guarantee of examination eligibility; check official attendance with your college.</p>
    </InfoSection>
    <InfoSection title="Starting partway through a semester">
      <p>If you already have attendance, use the existing attendance baseline controls for the subject. Enter accurate attended and conducted totals and their coverage date. Do not record the same classes again within that coverage period. Review the totals before saving.</p>
    </InfoSection>
    <InfoSection title="Frequently asked questions">
      <div className="space-y-4">
        <div><h3 className="font-semibold">Why is Google sign-in denied?</h3><p>New accounts may require approval. Confirm that you selected the intended Google account and contact support if you cannot proceed.</p></div>
        <div><h3 className="font-semibold">Does ACADYRA automatically mark attendance?</h3><p>No. You choose the outcomes and explicitly save them.</p></div>
        <div><h3 className="font-semibold">What if my attendance differs from college records?</h3><p>Check the dates, baseline totals, counting modes and recorded outcomes. Do not enter duplicate records to make the percentages match.</p></div>
        <div><h3 className="font-semibold">Can I change my appearance preference?</h3><p>Use the Appearance control in the student workspace. The preference is stored in your browser.</p></div>
      </div>
    </InfoSection>
    <InfoSection title="Need more help?">
      <p>Visit <Link className="text-brand-blue underline" href="/contact">Contact and Support</Link> for account access, bug reports, privacy requests or feedback.</p>
    </InfoSection>
  </PublicInfo>;
}
