# PUB-07 — Consolidated public pages acceptance

Reviewed development baseline: 3df7eb1dce99d8c9b114175f89e6b28492e84505. PR #287 merged; six successful PR checks (53174067335, 53174067339, 53174067337) and five successful post-merge checks (53174266960, 53174266939). Main remains 1cbf9f54526129e48ba56d7a9286d895b77633e8. This register is not production release authorization.

## Verified baseline evidence

- Quality job [164663143269](https://github.com/melwin-sec/acadyra/actions/runs/53174266960/job/164663143269): 643 passing tests, two legacy skips, 108 passing test files; all four public routes statically generated. PUB-02 through PUB-06 tests passed.
- Native job [164663142289](https://github.com/melwin-sec/acadyra/actions/runs/53174266939/job/164663142289): real local Chromium public route access, title, favicon, footer destinations, eight responsive widths and landscape, install manifest/icon HTTP checks and signed-in regression passed. Existing disposable Edge rehearsal passed; positive Google deletion proof remains synthetic.
- Local CI navigation to the four information pages: mobile Privacy 79 ms, Terms 65 ms, Contact 68 ms, Help 76 ms; desktop Privacy 73 ms, Terms 68 ms, Contact 64 ms, Help 68 ms. Eight of eight met 2 s target. Workspace-to-Help via Settings 333 ms mobile and 278 ms desktop. All 28 workspace transition samples met 2 s (max 306 ms). These are runner-local measurements, not production or real-user Web Vitals.
- Content and source contracts: Privacy 11 sections, Terms 11, Contact 7 and Help 14; existing anchors, public URLs, legal notices, seven non-prefetching Help workspace links, fixed mailbox subjects and account deletion limitations preserved. See PUB-02 through PUB-06 registers for individual evidence.

## Candidate improvements and scope

- Shared reading-list margin applied to every subsequent contact grid card; locally reset it so grid rows align, without changing normal prose-list spacing.
- Extend only the existing disposable browser harness to test the four pages in both themes, keyboard anchor focus, contrast of navigation and support links, all topic targets, exact fixed email subjects, desktop card alignment, responsive reflow and forced colors. No existing test removed or weakened. Candidate execution pending CI.
- This is a mixed presentation/test-only PR, not a UI-only branch: the existing browser test is under the protected database directory. The UI-only preservation workflow does not enforce its parity assertion for this branch. Explicit candidate diff review must confirm only the contact CSS, the inserted test block and this register are changed. No SQL, schema, RLS, authentication, private workspace, deployment configuration, legal copy or Google verification file changes permitted.

## Outstanding release decisions

- Google homepage guidance (https://support.google.com/cloud/answer/13807376) requires an explanation of functionality and the purpose of requested Google user data. Landing source still lacks an explicit Google Sign-In explanation. Preserve current production during manual review; separately approve a minimal disclosure change and publication timing in REL-01. No claim of branding approval or independent confirmation of current Google console status.
- Google verification requirements (https://support.google.com/cloud/answer/13464321), API Services User Data Policy (https://developers.google.com/terms/api-services-user-data-policy), and APIs Terms (https://developers.google.com/terms) also require accurate disclosures and applicable user-data portability. Actual manual access/export/erasure fulfillment, legal operator and eligibility/guardian policy, retention, provider settings and support mailbox delivery remain release acceptance requirements. Do not infer operational compliance from page content.
- Owner-requested zoom restriction is retained; full WCAG conformance is not claimed. Screen reader, real iOS/Android installed shortcuts, email handler behavior and hosted performance still need acceptance. Reconfirm legal notice dates at publication.
- Account deletion remains disabled. No production data, hosted resources or main merge. REL-01 is a read-only release compatibility and risk audit, not a deployment.
