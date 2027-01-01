import type { Metadata } from "next";
import Link from "next/link";
import { InfoSection, PublicInfo, SupportEmail } from "@/components/site/public-info";

export const metadata: Metadata = { description: "How ACADYRA collects, uses, stores, protects and shares personal information, including Google sign-in data, and how to make privacy requests." };

export default function PrivacyPage() {
  return <PublicInfo kind="legal" title="Privacy Policy" intro="How ACADYRA handles your personal information, why it is needed and how you can exercise your privacy choices. Last updated: 1 January 2027.">
    <InfoSection title="Who operates ACADYRA">
      <p>ACADYRA is an independent BitGL product for students following the KTU B.Tech scheme. It is not operated by, affiliated with or endorsed by KTU or your college. This notice covers the ACADYRA website, student workspace, installed website shortcuts and communications with our support team.</p>
      <p>For questions about our handling of personal information or to make a privacy request, contact the ACADYRA team at <SupportEmail />. This notice does not replace the privacy policies of Google or other service providers.</p>
    </InfoSection>
    <InfoSection title="Information we receive">
      <p>We receive the following information depending on how you use ACADYRA:</p>
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>Account and identity:</strong> Google account identifier, email address and basic profile information, such as the name and profile picture information that Google makes available during sign-in. Supabase Auth manages the linked identity, ACADYRA user identifier, authentication tokens and session information.</li>
        <li><strong>Student profile:</strong> the name you provide, optional college and admission year, selected academic branch and semester, and default attendance target.</li>
        <li><strong>Academic setup:</strong> selected and personal subjects, semester dates and status, subject attendance targets, counting preferences and timetable periods, timings and schedule exceptions.</li>
        <li><strong>Attendance records:</strong> dates, class outcomes, counted units, baseline totals and their coverage dates, saved notes, correction and void reasons, and change history, including previous values and record timestamps.</li>
        <li><strong>Optional profile photo:</strong> an image you choose to save, when the photo feature is available. This is separate from basic Google profile information.</li>
        <li><strong>Technical information:</strong> session and sign-in verification cookies, browser appearance preferences, request and authentication logs, and diagnostic information such as IP addresses, request times or browser details that hosting and authentication providers may process.</li>
        <li><strong>Support correspondence:</strong> your email address, message and any details or attachments you voluntarily send to us.</li>
      </ul>
      <p>Do not enter medical records, passwords, verification codes, another person&apos;s private information or unnecessary sensitive details in attendance notes or support messages.</p>
    </InfoSection>
    <InfoSection title="Google Sign-In and Google user data">
      <p>The hosted student workspace uses Google Sign-In through Supabase Auth. Google authenticates you and makes basic identity information available to create or recognize your ACADYRA account. We do not ask for your Google password.</p>
      <p>Google identity information is used to identify your account, establish and maintain your session, protect access to your workspace and associate your saved records with the correct account. Your account email and linked identity are managed by Supabase Auth; the student profile and academic records are stored separately in the application database.</p>
      <p>ACADYRA does not request access to your Gmail messages, Google Drive files, Calendar or contacts. We do not use Google account information for advertising or sell your personal information. Google identity information is shared with service providers only as needed to operate, protect or support the service, or as required by law. See Service providers and sharing, Security, and Retention and your choices below for how this information is handled.</p>
      <p>You can review or remove ACADYRA&apos;s Google authorization in your <a className="ux-link" href="https://myaccount.google.com/connections">Google Account connections</a>. Removing authorization may prevent further Google sign-in, but does not automatically erase your ACADYRA records or necessarily end an existing ACADYRA session. Sign out separately and contact us if you want to close your account or request erasure.</p>
    </InfoSection>
    <InfoSection title="How we use information">
      <ul className="list-disc space-y-2 pl-5">
        <li>Authenticate you, maintain your account and restrict access to your own workspace.</li>
        <li>Provide the profile, academic setup, timetable, subject management and attendance features you choose to use.</li>
        <li>Calculate attendance percentages, recovery estimates, allowable absences, trends and leave-planning projections from your saved inputs.</li>
        <li>Preserve academic history and record corrections or voids so you can review your records.</li>
        <li>Maintain reliability, investigate errors or misuse, protect accounts and respond to support, privacy or lawful requests.</li>
      </ul>
      <p>Attendance simulations and predictions are informational calculations; they do not automatically create actual attendance records or determine your official university eligibility. ACADYRA does not automatically send your attendance to KTU or your college.</p>
      <p>Basic identity information is necessary for sign-in and saved records. You may choose not to sign in, in which case the public information pages remain available but the personal workspace is unavailable. You may leave college and admission year blank and choose not to save a profile photo.</p>
    </InfoSection>
    <InfoSection title="Profile photos">
      <p>A saved profile photo is optional. When photo editing is available, open Profile, then Edit profile to choose, preview and save an image, or to replace or remove an existing photo. The ordinary upload flow prepares the picture in your browser before you save it; the server validates and re-encodes the submitted image as a small JPEG, removing embedded image metadata during normalization.</p>
      <p>The saved photo is held in private, account-scoped Supabase Storage. ACADYRA does not publish a public photo URL. The application retrieves the photo through an authenticated request and uses private, no-store response headers. Removing the photo removes the saved object from active storage when the operation succeeds; signing out does not remove it. Provider retention and authorized administrative access may still apply.</p>
    </InfoSection>
    <InfoSection title="Cookies and browser storage">
      <p>Session cookies maintain your sign-in, and sign-in verification cookies support the authorization code exchange. On the hosted website, session cookies are configured with Secure, HttpOnly and SameSite protections. Google and Supabase may also use cookies or other technical mechanisms during authentication.</p>
      <p>Your light, dark or system appearance preference is stored in your browser when storage is available. If the browser blocks storage, the preference may be temporary. Clearing local browser storage or cookies may reset preferences or require you to sign in again; it does not erase records held on our servers.</p>
    </InfoSection>
    <InfoSection title="Service providers and sharing">
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>Google:</strong> identity authentication and authorization. Google also operates the support email service.</li>
        <li><strong>Supabase:</strong> account authentication, sessions, database hosting and private profile photo storage.</li>
        <li><strong>Vercel:</strong> website hosting, application request processing and related technical diagnostics.</li>
      </ul>
      <p>These providers process information needed to deliver their services and may process information outside your country. Their own privacy notices apply to their independent processing. We do not promise that every category of data is processed exclusively in India.</p>
      <p>Personal academic records are intended to be accessible to the account that owns them. Authorized maintainers may access information when necessary for support, security, maintenance or legal obligations. Information may also be disclosed where required by law. We do not sell personal information.</p>
    </InfoSection>
    <InfoSection title="Security">
      <p>The application verifies the signed-in user on the server, uses account-scoped database access controls and private photo storage, and uses protected authentication cookies on its HTTPS website. These controls are designed to restrict unauthorized access; no online service can guarantee absolute security.</p>
      <p>Protect your Google account, avoid sharing sessions, sign out on shared devices and contact <SupportEmail /> if you suspect unauthorized access or a privacy incident. Do not send passwords, tokens or verification codes to support.</p>
    </InfoSection>
    <InfoSection title="Retention and your choices">
      <p>Account and academic records, including archived semesters, baseline totals and correction history, remain associated with your account so that you can access your saved work. Voiding or correcting an attendance record does not necessarily erase its change history. There is currently no published fixed account-retention or automatic deletion schedule.</p>
      <p>Optional saved photos can be replaced or removed through the photo editor when available. Technical logs, any provider-held backups, authentication records and support correspondence may have different retention settings or lawful retention requirements. Retention depends on the type of information, its purpose, provider settings and applicable obligations; we do not promise immediate removal from every copy.</p>
      <p>Self-service account deletion is disabled. You can request account closure and deletion, including of Google-derived account information, by contacting us as described below. Sending an email does not initiate automatic deletion. Signing out, uninstalling a shortcut or revoking Google access does not itself delete saved records. Closing your ACADYRA account does not delete your Google account.</p>
    </InfoSection>
    <InfoSection title="Privacy requests and grievances">
      <p>You can edit supported personal details through Profile and Edit profile and manage supported academic information in the workspace. To request access to, correction of, export of or deletion of your personal information, to withdraw consent where applicable, or to raise a privacy grievance, email <SupportEmail /> with the subject Privacy request. You can also visit <Link className="ux-link" href="/contact">Contact and Support</Link>.</p>
      <p>Describe your request and, where possible, contact us from the email associated with your account. Requests are reviewed manually and may require appropriate identity or representative verification before information is disclosed or changed. Do not send login credentials to prove ownership. There is no automatic export or deletion tool currently available.</p>
      <p>We may need to explain information that must be retained for applicable security or legal obligations, or why a request cannot be fulfilled in full. You may ask for clarification or follow up on an unresolved request using the same support address. Withdrawing consent or requesting closure may affect your ability to use account-dependent features. Your applicable statutory rights and complaint remedies are not limited by this notice.</p>
    </InfoSection>
    <InfoSection title="Students and changes to this notice">
      <p>ACADYRA is intended for students who are permitted to use the service under applicable law. Students under 18 may be subject to additional protections, including parent or lawful guardian consent requirements. Obtain any required permission before using the service. The application does not currently provide an automated age or guardian-consent verification process. Parents or guardians may contact <SupportEmail /> about a student&apos;s information or eligibility.</p>
      <p>We will update this notice when data practices change. If we propose to use Google user data for a new purpose, we must disclose the change and obtain the required consent before that new use. Review the last updated date for changes. Questions, privacy requests and grievances may be sent to <SupportEmail />.</p>
    </InfoSection>
  </PublicInfo>;
}
