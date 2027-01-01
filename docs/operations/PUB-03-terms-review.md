# PUB-03 — Terms of Service candidate and release acceptance

Baseline: faad7cb436550000ae14a6299a763ebc26eed937. PUB-02 merged, six PR checks and five post-merge checks passed (runs 53167425166 and 53167425054; quality job 164641551572: 625 tests passed, 2 skipped). Drafted 1 January 2027; reconfirm the date at publication. This is a content-only candidate, not a legal opinion or certification.

## Scope and evidence

- Retain the existing BitGL product attribution and KTU independence disclaimer without inventing a registered legal entity, legal address, license or ownership claim.
- Hosted Google-only sign-in: src/app/app/actions.ts, src/app/app/auth-policy.test.ts, src/lib/foundation-preview/lifecycle.ts. The open Google registration hook (supabase/migrations/20261210141657_acadyra_v1_open_google_registration.sql) does not verify age or guardian consent. No new eligibility enforcement or consent capture added.
- Academic responsibility and disclaimers: preserve the existing terms' 75%/85% reference targets, counting units, baseline limits and distinction between plans and actual attendance. src/app/app/insights/page.tsx and src/app/app/subjects/page.tsx support planning and archived read-only workflows.
- Privacy/closure: src/app/privacy/page.tsx, src/app/contact/page.tsx and src/lib/foundation-preview/account-deletion-intent.ts. Manual email requests; self-service deletion stays disabled. No new export, suspension, ticket or deletion mechanism implemented.
- Rights: preserve user rights, third-party licenses, mandatory legal remedies and existing support expectations. No blanket liability waiver, arbitration requirement, exclusive jurisdiction, punitive penalty, service-level guarantee or automatic assent claim. Specific governing law/forum and legal operator identity require owner/legal review.

## Legal references

- Indian Contract Act, 1872, sections 10–11: https://www.indiacode.nic.in/bitstream/123456789/2187/2/A187209.pdf
- Majority Act, 1875, section 3: https://www.indiacode.nic.in/bitstream/123456789/2284/1/A1875-09.pdf
- Consumer Protection Act, 2019: https://www.indiacode.nic.in/indiacode/handle/123456789/16103?view_type=browse — preserve any applicable statutory protections; applicability to the service requires legal assessment.
- DPDP Act, 2023, sections 2 and 9 and phased commencement: https://www.indiacode.nic.in/bitstream/123456789/22037/1/a2023-22.pdf — align eligibility text with PUB-02; substantive obligations scheduled for May 2027 under G.S.R. 843(E) of 13 November 2025. Verify amendments before release. Guardian permission alone does not establish contractual capacity or compliant data processing.

## Before publication

Owner/legal review must confirm operator identity, terms formation/notice process, minors policy, consent verification if required, actual license and catalogue rights, lawful access restriction procedures, grievance handling and applicable legal forum. Do not claim that publishing a page creates an enforceable agreement or satisfies all legal obligations. Operational privacy fulfillment remains a separate acceptance gate in PUB-02. Existing UI, anchors, public route and production branding stay unchanged. Verify all six CI jobs and visual reflow before release. No hosted changes, deployment or main merge.
