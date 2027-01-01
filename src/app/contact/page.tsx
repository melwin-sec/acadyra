import type { Metadata } from "next";
import Link from "next/link";
import { InfoSection, PublicInfo, SupportEmail, supportEmail } from "@/components/site/public-info";
import styles from "./contact.module.css";

export const metadata: Metadata = { description: "Contact ACADYRA for account, academic, technical, accessibility, security and privacy support." };

const topics = [
  { title: "Account assistance", subject: "Sign-in issue", description: "Google Sign-In, registration, account access or review of an access restriction." },
  { title: "Academic support", subject: "Attendance discrepancy", description: "Subjects, timetable, attendance totals, preferences or semester management." },
  { title: "Technical and accessibility issues", subject: "Technical or accessibility issue", description: "Unexpected errors, saving problems, mobile layouts or barriers to using the service." },
  { title: "Privacy and account requests", subject: "Privacy request", description: "Access, correction, export, account closure, consent withdrawal or a privacy grievance." },
  { title: "Security concerns", subject: "Security concern", description: "Suspected unauthorized access, privacy incidents or responsible vulnerability reports." },
  { title: "Feedback and suggestions", subject: "Feedback", description: "Ideas for improving ACADYRA and your student experience." },
] as const;

export default function ContactPage() {
  return <PublicInfo kind="contact" title="Contact and Support" intro="Find the right assistance for your ACADYRA account, academic workspace or privacy concern.">
    <InfoSection title="Email support">
      <p><SupportEmail /></p>
      <p>This opens your email application. No support ticket or message is submitted through this website.</p>
      <p>If no email application opens, copy the address above into your preferred email service. You do not need to sign in to ACADYRA to contact support.</p>
    </InfoSection>
    <InfoSection title="Choose the right support request">
      <p>Choose a topic to open an email with a suggested subject. Review the message before sending it yourself. No student records or account information are automatically included.</p>
      <ul className={styles.topics}>
        {topics.map(topic => <li className={styles.topic} key={topic.subject}>
          <h3>{topic.title}</h3>
          <p>{topic.description}</p>
          <a className={styles.topicLink} href={"mailto:" + supportEmail + "?subject=" + encodeURIComponent(topic.subject)}>Email about {topic.title.toLowerCase()}</a>
        </li>)}
      </ul>
    </InfoSection>
    <InfoSection title="How we can help">
      <p>The ACADYRA team can review support requests, explain supported features and investigate reported problems. Some requests require further information or account ownership verification. We cannot change official college attendance, approve leave or determine examination eligibility.</p>
      <p>Support is email-based. Sending an email does not guarantee a particular response time or outcome, subject to applicable legal requirements. If a request remains unresolved, reply to your existing email thread with relevant updates.</p>
    </InfoSection>
    <InfoSection title="What to include in a bug report">
      <ol className="list-decimal space-y-2 pl-5">
        <li>The affected page or feature, and when the issue occurred.</li>
        <li>The steps you followed, what you expected and what actually happened.</li>
        <li>Your device, operating system and browser, including whether you use an installed shortcut, when relevant.</li>
        <li>A redacted error message or screenshot if it helps explain the issue.</li>
      </ol>
      <p>For account support, contact us from the email associated with your account if possible. Never send passwords, session tokens, verification codes, database credentials or screenshots exposing private records. Redact personal information before sharing screenshots. Do not send full academic records unless specifically needed through an agreed secure process.</p>
    </InfoSection>
    <InfoSection title="Privacy and account requests">
      <p>Use the Privacy request email subject to request access, correction, export or deletion of your information, withdraw consent where applicable, request account closure or raise a privacy grievance. Describe the request without attaching identity documents or other sensitive information in the initial email.</p>
      <p>Requests are reviewed manually and may require appropriate account ownership or representative verification before information is disclosed or changed. Do not send authentication credentials to prove ownership. Parents or guardians may also contact us about student privacy.</p>
      <p>Self-service account deletion is disabled. Sending an email does not automatically delete or export any information. Signing out, uninstalling a shortcut or withdrawing Google authorization does not itself delete your records. See the <Link className="ux-link" href="/privacy">Privacy Policy</Link> for retention, privacy choices and applicable rights. Follow up on unresolved grievances through the same support address.</p>
    </InfoSection>
    <InfoSection title="Security reporting">
      <p>If you suspect unauthorized account access or a privacy incident, use the Security concern email subject. Describe the affected feature and observed issue using only the minimum necessary information. Do not include secrets or another person&apos;s private records.</p>
      <p>Report vulnerabilities responsibly. Do not access, alter or disclose other student records or disrupt the live service to demonstrate an issue. If your Google account may be compromised, use Google account security and recovery tools and sign out of shared devices.</p>
    </InfoSection>
    <InfoSection title="Before contacting us">
      <p>The <Link className="ux-link" href="/help">Help Center</Link> explains common attendance and sign-in questions. You can also review our <Link className="ux-link" href="/terms">Terms of Service</Link> and <Link className="ux-link" href="/privacy">Privacy Policy</Link>.</p>
      <p>ACADYRA is independent of KTU; contact your college for official academic decisions.</p>
    </InfoSection>
  </PublicInfo>;
}
