import type { Metadata } from "next";
import Link from "next/link";
import { InfoSection, PublicInfo, SupportEmail } from "@/components/site/public-info";

export const metadata: Metadata = { description: "Terms for using ACADYRA, including account responsibilities, academic calculations, acceptable use, privacy and support." };

export default function TermsPage() {
  return <PublicInfo kind="legal" title="Terms of Service" intro="These terms describe the conditions of using ACADYRA and the responsibilities of students and the service team. Last updated: 1 January 2027.">
    <InfoSection title="About the service">
      <p>ACADYRA is an independent BitGL product that helps students organize personal academic timetables, subjects, attendance records and planning insights. These terms apply to the website, student workspace and installed website shortcuts.</p>
      <p>ACADYRA is not an official university or college service and is not affiliated with or endorsed by KTU. It does not issue official attendance records, grant academic approval or determine examination eligibility.</p>
    </InfoSection>
    <InfoSection title="Account access">
      <p>The hosted student workspace uses Google Sign-In. Use your own authorized Google account, keep it secure and do not share your ACADYRA session. Registration and available academic features may depend on the current access policy and supported curriculum.</p>
      <p>Sign out when using a shared device. If you suspect unauthorized access or lose access to your Google account, use the appropriate Google account recovery process and contact <SupportEmail /> for ACADYRA-related assistance. Do not send passwords, session tokens or verification codes.</p>
    </InfoSection>
    <InfoSection title="Student eligibility">
      <p>Use ACADYRA only if you are permitted to do so under applicable law. If you are under 18 or otherwise lack legal capacity to agree independently, obtain any legally required permission or involvement of a parent or lawful guardian before using the service. Permission alone does not replace any other applicable legal requirements.</p>
      <p>The application does not currently provide automated age or guardian-consent verification. Parents or guardians may contact the ACADYRA team about eligibility or personal information. See the <Link className="ux-link" href="/privacy">Privacy Policy</Link> for information about student privacy.</p>
    </InfoSection>
    <InfoSection title="Your academic information">
      <p>You are responsible for the accuracy of the subjects, timetable, attendance outcomes, counting preferences, baseline totals and other information you enter. Review records and correct errors through the available workspace controls. Archived semesters and subjects may be read-only, and changes may retain correction history.</p>
      <p>You retain the rights you have in the information you provide. Use of your personal information is described in our <Link className="ux-link" href="/privacy">Privacy Policy</Link>. Provide only information you are entitled to use and share, including optional profile photos. Do not include unnecessary sensitive information or another person&apos;s private records.</p>
    </InfoSection>
    <InfoSection title="Attendance calculations">
      <p>Attendance percentages, 75% and 85% reference targets, allowable absences and recovery estimates are informational calculations based on saved inputs and configured counting units. They do not determine examination eligibility, internal marks, approved leave or condonation. Verify official attendance and applicable rules with your college.</p>
      <p>Planned classes, date-based leave projections and simulations are not actual recorded attendance. Historical trend views reflect saved counted records; baseline totals are not a dated history of individual classes. Results may change when you correct records, adjust preferences or update the timetable.</p>
      <p>Use the calculations as personal planning aids, not as a guarantee of an academic outcome. Keep an independent record of important attendance and report discrepancies through <Link className="ux-link" href="/contact">Contact and Support</Link>.</p>
    </InfoSection>
    <InfoSection title="Acceptable use">
      <p>Use the service lawfully and respect other students and their information. Do not:</p>
      <ul className="list-disc space-y-2 pl-5">
        <li>Impersonate another student, share accounts, evade access restrictions or attempt to obtain another account or its records without permission.</li>
        <li>Interfere with service availability, bypass security controls, abuse automated requests or upload malicious content.</li>
        <li>Submit information or images that infringe privacy, intellectual property or other legal rights.</li>
        <li>Misrepresent ACADYRA calculations or personal attendance records as official university or college records.</li>
      </ul>
      <p>Report suspected vulnerabilities responsibly to <SupportEmail />. Do not access, modify or disclose other users&apos; information while investigating an issue.</p>
    </InfoSection>
    <InfoSection title="Intellectual property">
      <p>The ACADYRA name, branding, application design, software and original materials may be protected by intellectual property rights. Rights in third-party software, university curriculum materials and other third-party content remain with their respective rights holders.</p>
      <p>Use the service and its materials in accordance with applicable law and any applicable licenses. These terms do not transfer ownership of the application, claim ownership of university materials or restrict rights granted by a separate applicable license. They do not transfer ownership of your personal records to ACADYRA.</p>
    </InfoSection>
    <InfoSection title="Availability and changes">
      <p>Features, supported semesters and availability may change as the service develops. Interruptions, errors, maintenance and provider outages may occur. Continuous availability, uninterrupted access and error-free calculations are not guaranteed.</p>
      <p>ACADYRA aims to provide useful personal academic tools. Use independent records for important decisions. Nothing in this section excludes responsibility or remedies that cannot lawfully be excluded.</p>
      <p>Material changes to these terms will be published on this page with an updated date. Where applicable law requires additional notice or agreement, those requirements apply. Changes to personal data practices are addressed separately in the <Link className="ux-link" href="/privacy">Privacy Policy</Link>.</p>
    </InfoSection>
    <InfoSection title="Access restrictions">
      <p>Access may be restricted where reasonably necessary to protect users, investigate suspected misuse, respond to a security incident, maintain the service or comply with law. If you believe an access restriction is incorrect, contact support to request a review.</p>
      <p>Restricted access does not by itself mean your personal information has been erased. Requests concerning retained records remain subject to the Privacy Policy and applicable law.</p>
    </InfoSection>
    <InfoSection title="Ending use and support">
      <p>You may stop using ACADYRA at any time. Signing out, removing an installed shortcut or withdrawing Google authorization does not automatically delete your saved records. Self-service account deletion is disabled.</p>
      <p>To request account closure, access, correction, export or deletion of personal information, contact <SupportEmail />. Requests are reviewed manually and may require identity or representative verification. Sending an email does not automatically delete or export information. The <Link className="ux-link" href="/privacy">Privacy Policy</Link> explains retention and privacy requests. Closing an ACADYRA account does not delete your Google account.</p>
      <p>For technical assistance, see the <Link className="ux-link" href="/help">Help Center</Link> or <Link className="ux-link" href="/contact">Contact and Support</Link>. Support is email-based; a particular outcome or response time is not guaranteed, subject to applicable legal requirements.</p>
    </InfoSection>
    <InfoSection title="Applicable law and your rights">
      <p>Use of the service is subject to applicable law. For concerns about these terms, contact the ACADYRA team at <SupportEmail />. You may pursue any complaint, dispute resolution process or remedy available to you under applicable law.</p>
      <p>Nothing in these terms removes rights or remedies that cannot lawfully be excluded, including applicable privacy and consumer rights. These terms do not require you to waive access to a competent court or statutory authority.</p>
    </InfoSection>
  </PublicInfo>;
}
