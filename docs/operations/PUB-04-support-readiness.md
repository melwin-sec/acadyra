# PUB-04 — Contact and Support readiness

Baseline: 07ccdf95b0cbb7ece4ebbeb4049b3ce265c4a5fb. PUB-03 PR #284 merged with six successful PR jobs and five successful post-merge jobs; quality job 164646543048 recorded 629 passed and two skipped tests. Candidate prepared 1 January 2027.

## Implementation scope

- Existing public contact route, shared layout and original anchors remain intact. Six task-oriented topic cards use the existing supportEmail constant and fixed, URL-encoded email subjects. No user data, message body or credentials are prefilled. No client script, new backend, form, storage, ticketing service or automatic email delivery.
- Preserve the visible plain mailbox link and instructions for users without a configured email handler. Privacy and terms disclosures remain unchanged and account deletion is disabled.
- Scoped CSS uses existing design tokens, single-column native flow, a two-column breakpoint, 44px minimum link height, visible keyboard focus and forced-color handling.
- Static regression coverage checks the exact destination and subject list, no form, original anchors, safe reporting and disclosure wording. Existing public browser checks remain unchanged.

## Proposed internal support procedure (owner acceptance required)

1. Confirm mailbox ownership, access security and delivery using a synthetic message; do not send real student data in a test. Assign a responsible operator and verify escalation coverage.
2. Categorize messages by subject, retain only necessary evidence and use the existing thread for follow-ups. No response-time guarantee or ticket reference is implied.
3. For privacy requests, follow PUB-02's proposed process: verify identity or lawful representative authority before disclosure or modification, review applicable obligations and retention, agree secure fulfillment, communicate outcome and escalate unresolved grievances. Email origin alone is not sufficient ownership proof. Do not request passwords, tokens or verification codes.
4. For security reports, restrict access to evidence and follow docs/operations/PROD-02-security-privacy-monitoring.md. Preserve minimal evidence and assess any applicable reporting or notification duties. Never encourage testing against other users or production records.
5. Do not perform account deletion through this phase. PSE-04F-06 remains separate. Fulfillment tools, mailbox delivery, response procedures and legal deadlines must be verified before relying on this public guidance.

## Release gates

Review six CI checks, verify public access, keyboard navigation, link wrapping, light/dark and forced-color presentation, 320px reflow and real email-handler behavior on supported devices. No actual mailbox delivery or student request handling tested in this change. Keep Google verification URL/file/settings and production main unchanged; no deployment. See PUB-02 and PUB-03 review registers for unresolved legal and operational requirements.
