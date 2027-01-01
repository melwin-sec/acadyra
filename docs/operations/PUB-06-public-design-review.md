# PUB-06 — Integrated public design review

Baseline: d570e2177d2f7d6a891fb1eeccc58dacf9322897. PUB-05 PR #286 merged, six PR checks and five post-merge checks passed; job 164658477773 recorded 637 passing tests and two legacy skips.

## Candidate

- Shared information-only shell distinguishes legal documents, student guide and support; retains all original section IDs, public URLs and related links.
- Native, focusable topic and content destinations with skip-to-content and return-to-topics links; section count derived from existing sections. No new client component or browser event interception.
- Existing responsive grid, spacing, theme tokens, 44px navigation targets and forced-colors support retained. Refine title panel, legal reading width and padding, card hierarchy, link contrast roles and contact topic controls.
- All four content files, private workspace, root viewport, landing source and styling, shared header/footer, auth, database, RLS, Google file and deletion gate unchanged. No dependency additions. Existing tests unchanged; six new rendering/source checks. Existing native browser smoke checks exercise public routes at eight widths and landscape; actual new browser results pending.

## Homepage verification review (not a code change)

Google's App Homepage guidance: https://support.google.com/cloud/answer/13807376 and verification requirements: https://support.google.com/cloud/answer/13464321. Source src/app/page.tsx has public branding, headline, Get started and four academic feature labels; footer has privacy link. It does not explicitly describe why Google identity information is requested. Proposed concise text for separately approved landing change: "Acadyra helps KTU CSE students manage attendance, subjects and timetables. Google Sign-In identifies your account and connects you to your saved academic records." Verify against actual provider settings before use. Do not claim Google approval, and do not alter live pages or OAuth configuration while the manual review is pending without a separate decision. If Google requests a correction, prioritize that request.

## Acceptance

Verify all six CI checks, public title/URLs, existing anchor destinations, keyboard activation and focus return, contact mailto subjects, mobile wrapping, light/dark contrast, forced colors and reduced motion. Actual rendered screenshots, screen-reader and installed device behavior remain unverified at submission. Existing owner-requested root/landing zoom restrictions are retained; full WCAG conformance is not claimed. PUB-07 must review integrated browser evidence and remaining content/operational gaps. REL-01 must assess homepage disclosure and publication timing separately. No merge to main or deployment.
