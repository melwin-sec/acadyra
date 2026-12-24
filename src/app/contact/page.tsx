import type { Metadata } from "next";
import Link from "next/link";
import { InfoSection, PublicInfo, SupportEmail } from "@/components/site/public-info";

export const metadata: Metadata = { title: "Contact and Support | ACADYRA", description: "Contact ACADYRA for support, feedback and privacy requests." };

export default function ContactPage() {
  return <PublicInfo title="Contact and Support" intro="Reach the ACADYRA team for account assistance, feedback or questions about your information.">
    <InfoSection title="Email support">
      <p><SupportEmail /></p>
      <p>This opens your email application. No support ticket or message is submitted through this website.</p>
    </InfoSection>
    <InfoSection title="Choose the right support request">
      <p>Use a clear email subject such as “Sign-in issue”, “Attendance discrepancy”, “Accessibility issue” or “Privacy request”. The support team can review your message; submitting an email is not a guarantee of a particular outcome or response time.</p>
    </InfoSection>
    <InfoSection title="How we can help">
      <ul className="list-disc space-y-2 pl-5">
        <li>Registration and sign-in issues.</li>
        <li>Subject catalogue, timetable and attendance issues.</li>
        <li>Bug reports, suggestions and accessibility concerns.</li>
        <li>Privacy, account access, data export and deletion requests.</li>
      </ul>
    </InfoSection>
    <InfoSection title="What to include in a bug report">
      <p>Describe the page, the steps you followed, what you expected and what happened. Include the device or browser if relevant. For account support, contact us from the email associated with your account if possible.</p>
      <p>Never send passwords, session tokens, verification codes, database credentials or screenshots exposing private records. Redact personal information before sharing screenshots.</p>
    </InfoSection>
    <InfoSection title="Privacy and account requests">
      <p>Contact us by email to request access, correction, export or deletion of your information. Requests are reviewed manually and may require account ownership verification. Self-service account deletion is disabled. Sending an email does not automatically delete or export any information. Do not send authentication credentials to prove ownership. See the <Link className="text-brand-blue underline" href="/privacy">Privacy Policy</Link> for details.</p>
    </InfoSection>
    <InfoSection title="Before contacting us">
      <p>The <Link className="text-brand-blue underline" href="/help">Help Center</Link> explains common attendance and sign-in questions. ACADYRA is independent of KTU; contact your college for official academic decisions.</p>
    </InfoSection>
  </PublicInfo>;
}
