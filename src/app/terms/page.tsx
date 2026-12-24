import type { Metadata } from "next";
import Link from "next/link";
import { InfoSection, PublicInfo, SupportEmail } from "@/components/site/public-info";

export const metadata: Metadata = { title: "Terms of Service | ACADYRA", description: "Terms for using the ACADYRA academic attendance tracker." };

export default function TermsPage() {
  return <PublicInfo title="Terms of Service" intro="These terms describe the conditions of using ACADYRA. Last updated: 24 December 2026.">
    <InfoSection title="About the service">
      <p>ACADYRA is an independent BitGL product that helps students maintain personal academic timetables and subject-wise attendance records. It is not an official university or college service and is not affiliated with or endorsed by KTU.</p>
    </InfoSection>
    <InfoSection title="Account access">
      <p>Use your own Google account and protect access to it. Registration may be limited by the current access policy and available academic catalogue. You must be permitted to use the service under applicable law and obtain any required parent or guardian permission. Do not share accounts or attempt to access another student’s information.</p>
    </InfoSection>
    <InfoSection title="Your academic information">
      <p>You are responsible for the accuracy of the subjects, timetable, attendance outcomes, counting preferences and baseline totals you enter. Do not enter information about another person without appropriate permission. You retain your rights in the information you provide and permit ACADYRA to process it as needed to operate the service, as described in our <Link className="text-brand-blue underline" href="/privacy">Privacy Policy</Link>.</p>
    </InfoSection>
    <InfoSection title="Attendance calculations">
      <p>Attendance percentages, 75% and 85% reference targets, allowable absences and recovery estimates are informational calculations based on saved inputs and configured counting units. They do not determine examination eligibility, internal marks, approved leave or condonation. Verify official attendance and applicable rules with your college. Planned classes, date-based leave projections and simulations are not actual recorded attendance. Historical trend views reflect saved counted records; baseline totals are not a dated history of individual classes.</p>
    </InfoSection>
    <InfoSection title="Acceptable use">
      <p>Do not misuse authentication, evade registration restrictions, interfere with service availability, access data without permission, upload malicious content or submit another person’s private information. Report suspected security issues responsibly to <SupportEmail />.</p>
    </InfoSection>
    <InfoSection title="Availability and changes">
      <p>V1 is an early release. Features, supported semesters and access availability may change. Service interruptions, errors and maintenance may occur. Keep an independent record of important attendance and report discrepancies. We may restrict access when necessary to protect users, investigate misuse or comply with law.</p>
    </InfoSection>
    <InfoSection title="Ending use and support">
      <p>You may stop using ACADYRA at any time. For account or data requests, contact <SupportEmail /> and refer to the <Link className="ux-link" href="/privacy">Privacy Policy</Link>. Self-service deletion is disabled; manual account requests may require identity verification and are subject to the retention limitations described there. We will publish material changes to these terms here. Nothing in these terms removes rights or remedies that cannot lawfully be excluded.</p>
    </InfoSection>
  </PublicInfo>;
}
