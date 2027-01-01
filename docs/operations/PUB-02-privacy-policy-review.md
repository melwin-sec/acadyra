# PUB-02 — Privacy Policy candidate and release acceptance register

Baseline: develop 1bee6c8e4910fcda87930d71503dec6961926a13. Drafted 1 January 2027. This is a content-only development candidate, not a published notice or a legal compliance certification. Reconfirm the update date and claims against the actual release before publishing. Main and Google branding review must remain untouched.

## Evidence and decisions

| Disclosure | Source evidence / limitation |
| --- | --- |
| Google identity and hosted sign-in | src/app/app/actions.ts, src/app/app/callback/route.ts, src/lib/foundation-preview/lifecycle.ts and server.ts. Hosted Google-only flow, PKCE, verified user, no app-added scopes. Exact hosted provider consent screen and metadata inventory not inspected in this phase; basic profile data qualified as made available by Google. |
| Student and academic information | src/lib/foundation-preview/database.types.ts (profiles, student_semesters, student_subjects, timetable, timetable_exceptions, attendance, attendance_baselines, attendance_changes). Includes correction snapshots, timestamps and notes. |
| Photo storage | src/app/app/profile/edit/page.tsx, avatar-contract.ts, avatar/route.ts, src/lib/foundation-preview/avatar-image.ts and database/foundation-v2/avatar-storage-hosted-candidate.sql. Optional, owner-scoped, normalized JPEG, no public URL. Provider-side residual bytes and retention are not certified. |
| Session and browser storage | src/lib/foundation-preview/config.ts, server.ts and src/app/app/theme-control.tsx. Hosted Secure/HttpOnly/SameSite=Lax cookies, temporary theme fallback. |
| Current requests and deletion | src/components/site/public-info.tsx, src/app/contact/page.tsx, docs/operations/PROD-02-security-privacy-monitoring.md and account-deletion-intent.ts. Existing mailto support route; deletion gate false. Manual mailbox capability, identity procedure, export and deletion fulfillment remain operational gates. |
| Operator, providers, retention | Existing notice and source configuration. Retain BitGL product attribution without claiming a registered entity. No fixed schedule, location guarantee or backup promise. Actual provider agreements, plan retention and legal operator identity require owner review. |

## External requirements reviewed

- Google API Services User Data Policy: https://developers.google.com/terms/api-services-user-data-policy — transparent identity, requested data, purpose, access/use/storage/sharing, security and required notification/consent before new use.
- Google verification requirements: https://support.google.com/cloud/answer/13464321 — accurate public homepage and matching privacy URL. Homepage gap from PUB-01 is out of scope.
- DPDP commencement notification G.S.R. 843(E), 13 November 2025: https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf — substantive provisions including sections 3–5, 7–10 and 11–17 commence eighteen months after Gazette publication, in May 2027, subject to applicable amendments.
- DPDP Rules 2025, G.S.R. 846(E): https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf — phased notice, safeguards and rights procedures. No claim of full present or future compliance.

## Operational acceptance before release

- Owner confirms actual operator identity and authority; obtain appropriate legal review of eligibility, age/guardian consent, applicable privacy notice, contact and grievance duties. No automated age or consent mechanism added.
- Verify exact live OAuth scopes and Auth identity metadata using an authorized synthetic account in a safe environment. Verify provider agreements, processing locations, retention/logs and any backups without accessing student records.
- Verify mailbox reception; approve and rehearse a manual request workflow with synthetic identities: log request securely, verify ownership or representative authority without passwords/tokens, identify data, review lawful retention, securely fulfill approved access/correction/export/erasure requests, communicate outcome and document minimal evidence. Escalate unresolved grievances to the responsible operator. Do not promise a deadline or automatic fulfillment until operationally established; meet applicable statutory deadlines.
- Do not execute account deletion as part of PUB-02; production deletion remains disabled and separate PSE-04F-06 gates apply.
- Confirm material-change notification/consent process before any new Google user-data use.
- Existing public page and responsive tests remain enabled; new static rendering assertions verify anchors, data categories, contact and truthful deletion limitations. CI pending at submission; manual visual/screen-reader testing and release approval remain outstanding.
- Keep current production URLs, HTML ownership verification, Google settings and production pages stable during pending review unless separately authorized. No deploy or merge to main.
