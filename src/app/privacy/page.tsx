import type { Metadata } from "next";
import { InfoSection, PublicInfo, SupportEmail } from "@/components/site/public-info";

export const metadata: Metadata = { description: "How ACADYRA handles Google sign-in and student academic data." };

export default function PrivacyPage() {
  return <PublicInfo kind="legal" title="Privacy Policy" intro="How ACADYRA handles your information when you use our independent academic attendance tracker. Last updated: 31 December 2026.">
    <InfoSection title="Who operates ACADYRA">
      <p>ACADYRA is an independent BitGL product for students following the KTU B.Tech scheme. It is not operated by KTU or your college. For questions about this notice or your information, contact <SupportEmail />.</p>
    </InfoSection>
    <InfoSection title="Information we receive">
      <ul className="list-disc space-y-2 pl-5">
        <li>Google sign-in: account identifier, email address and basic profile information made available during authentication, together with authentication and session information managed by Supabase. We do not ask for your Google password.</li>
        <li>Student profile: the name you provide, optional college and admission year, selected branch and semester, subject choices, attendance targets and counting preferences.</li>
        <li>Optional profile photo: if the photo feature is enabled and you choose to save a picture, the application processes it into a small JPEG and stores it privately for your account. A photo is not required to use ACADYRA.</li>
        <li>Academic records: timetable and period timings, schedule exceptions, attendance outcomes and dates, existing attendance totals, correction and void history, and any reasons or notes you enter.</li>
        <li>Technical information: session cookies, request and authentication logs, and diagnostic information such as IP addresses, request times or browser details that hosting and authentication providers may process. Your appearance preference is stored in your browser.</li>
        <li>Support messages: information you choose to send us by email.</li>
      </ul>
      <p>Do not include medical records, passwords, verification codes or unnecessary personal information in notes or support requests.</p>
    </InfoSection>
    <InfoSection title="How we use information">
      <p>We use information to authenticate you, manage your profile, store and display your academic records, calculate subject attendance, support corrections, restrict unauthorized access, troubleshoot problems and respond to support or privacy requests. Future attendance simulations, date-based leave projections and historical trend views are calculations from your saved inputs, not new actual attendance records.</p>
      <p>Google identity information is used for sign-in and account management. ACADYRA does not request access to your Gmail messages, Drive files or Calendar. We do not sell your personal information or use Google account information for advertising.</p>
    </InfoSection>
    <InfoSection title="Cookies and browser storage">
      <p>Authentication uses session and sign-in verification cookies. They help maintain your session and protect the sign-in flow. The light, dark or system appearance preference is stored locally on your device. Clearing browser storage or signing out may require you to sign in again; it does not delete stored academic records.</p>
    </InfoSection>
    <InfoSection title="Service providers and sharing">
      <p>Google provides identity authentication, Supabase provides authentication, database and private file storage services, and Vercel hosts the application. These providers process information needed to deliver their services and may process it in locations outside your country. Their own privacy terms apply to their independent processing. Support emails are handled through the support mailbox provider.</p>
      <p>Academic records are intended to be accessible to the account that owns them. Authorized maintainers may access information as necessary for support, security, maintenance or lawful obligations. ACADYRA does not automatically send your attendance to KTU or your college. Information may also be disclosed where required by law.</p>
    </InfoSection>
    <InfoSection title="Security">
      <p>The application verifies users on the server, uses account-scoped database access controls and secure session handling on its hosted website. No online service can guarantee absolute security. Use a secure Google account and notify us if you suspect unauthorized access.</p>
    </InfoSection>
    <InfoSection title="Retention and your choices">
      <p>Saved academic records, archived semesters and correction history remain associated with your account so that you can review your records. Signing out or revoking Google access does not automatically delete those records. Logs and any backups may have separate provider retention settings.</p>
      <p>When profile photos are available, you can replace or remove your saved photo from Profile. The application does not publish a public photo URL. Signing out does not remove a saved photo. Provider retention and authorized administrative access may apply as described here.</p>
      <p>You can edit supported profile and attendance fields in the workspace. To request access to, correction of, export of or deletion of your personal information, email <SupportEmail />. These requests are handled manually; we may verify account ownership and explain applicable retention, security or legal limitations. Self-service account deletion is disabled, including the deletion control in Settings. Sending a request does not initiate automatic deletion. The proposed deletion feature is intended to remove personal academic records and the ACADYRA account without removing the shared academic catalogue or your Google account. It is not active. A fixed deletion schedule is not currently available. Retention of backups, technical logs and support correspondence may differ from active account records; we do not promise immediate removal from every copy.</p>
      <p>You can also manage ACADYRA access in your <a className="text-brand-blue underline" href="https://myaccount.google.com/connections">Google Account connections</a>.</p>
    </InfoSection>
    <InfoSection title="Students and changes to this notice">
      <p>Use the service only if you are permitted to do so under applicable law and obtain any required parent or guardian permission. Contact us about concerns involving a student who is not permitted to use the service.</p>
      <p>We will update this page when our data practices change. Questions and privacy requests may be sent to <SupportEmail />.</p>
    </InfoSection>
  </PublicInfo>;
}
