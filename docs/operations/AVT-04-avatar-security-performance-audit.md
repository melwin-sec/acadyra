# AVT-04 — Avatar security, performance and functional audit

## Baseline evidence (31 December 2026)

PR #257 head d52dd06 merged into develop a55257b8f4df543c16e0f87f9b65285ccda6fcf2.
All six PR checks and five post-merge checks succeeded. Main remains c1abcb1.
No open PR at baseline. Actual quality job 163771040211: 575 tests passed,
2 guarded skipped; 93 files passed, 2 skipped, build compiled. Native job
163771039714 reported AVT-01 private Storage CRUD/isolation, AVT-02 authenticated
endpoint and AVT-03 editor preview/cancel/save/reload/replace/removal/reflow
passed. Dependency job 163771039978 passed its configured threshold, but reports
two moderate affected packages: minimatch 11.0.10 and
@isaacs/nonrecursive-glob-match 1.1.0, both dev-only in the current lockfile
(typescript-eslint dependency path). Advisories GHSA-69rp-mmxg-f33g,
GHSA-p9q2-3w37-w9wr, GHSA-49wm-jrhm-7jr8, GHSA-2mvf-44v5-7m6v,
GHSA-x3pc-7mcg-p4r2. Do not call this a zero-vulnerability result. No direct
avatar dependency was reported affected. Separate clean npm audit/fix review
and regression PR needed; do not manually invent resolved versions or integrity.

## Findings and scoped remediation

| ID | Finding | Resolution / evidence |
| --- | --- | --- |
| AVT-A01 | Storage owner path, private bucket, six scoped policies | Native two-student Storage smoke passed; candidate unchanged. Hosted metadata and all existing policies/grants require review. |
| AVT-A02 | API authorization, CSRF, fixed key, no-store, input limits, metadata removal | Existing native and unit checks passed; keep signed URLs out of app. Direct owner Storage access can bypass application normalization; API retrieval re-encodes. |
| AVT-A03 | Concurrent authenticated decodes and slow input could tie up memory/CPU | Add 4 concurrent requests per process, max 1 per owner, no queue, 429 Retry-After; 10s absolute input-body deadline; release lease in finally. New tests pending. |
| AVT-A04 | Cache Components Activity can retain private preview/state on navigation | Layout-effect cleanup resets photo/editor state; pagehide/pageshow reset/recheck; verified owner precondition remains. New browser route-return test pending. |
| AVT-A05 | Error recovery/focus and latency evidence | Add browser test for real file preview focus, route-away discard, synthetic 503 retry, mismatched owner, confirmed removal focus and timings. Existing editor regression remains. |
| AVT-A06 | Privacy notice did not mention custom photos | Add conditional photo collection, private file storage, replace/remove and retention description. Owner review of wording before release; not legal certification. |

No DB schema, Storage policy, Auth action, hosted setting, dependency or CI workflow
changes in this PR. No production read or write. No global navigation/zoom changes.
References: https://nextjs.org/docs/app/guides/preserving-ui-state and
https://supabase.com/docs/guides/storage/security/access-control.

## Performance and remaining limits

512x512 normalized JPEG, <=256 KiB stored, <=2 MiB streamed API input, <=12 MP
server decode, <=12 MiB/24 MP browser source. 1,000 max-size live objects
would occupy 250 MiB of object bytes (not bandwidth or provider overhead).
Admission is intentionally process-local, not a distributed per-user/IP rate
limit, does not cap auth verification before admission, does not protect direct
Storage requests, and does not serialize across serverless instances. No queue
or unbounded user history. A lease remains held while provider I/O is pending;
platform/provider request deadlines and operational rate controls must be
reviewed in AVT-05. Sharp transform timeouts are per attempt, not end-to-end
request guarantees. Browser pixel cap follows decode; mobile memory pressure
and animated-source still-frame behavior remain device acceptance items.

New synthetic browser timings record observed preview/save/retry/remove in CI;
they are not production latency measurements or load-test percentiles. No
production load testing. No evidence for physical Android/iOS/Windows installed
shortcut behavior, Safari/Firefox, screen reader, real camera/gallery HEIC
(unsupported) or accessibility audit beyond existing automated checks. No claim
that browser memory is securely erased, nor instant cross-tab/global JWT
revocation. Photo removal is an active-object operation, not a retention promise.

## Release gates (AVT-05)

1. All AVT-04 checks pass, including real browser audit, and owner merges PR.
2. Review dev-tool moderate advisories and remediate separately or explicitly
   accept risk with follow-up. Do not lower configured audit threshold.
3. Owner approves exact hosted project and separate migration procedure. Read
   bucket inventory, policy definitions, grants, RLS, versioning, quota,
   advisors and migration history; resolve conflicts before any write.
4. Review privacy wording, account-deletion/retention obligations. Keep account
   deletion disabled until Storage cleanup is included; plan manual removal
   of orphan objects through approved support procedure, not SQL object edits.
5. Apply reviewed hosted configuration only with explicit approval. Keep feature
   flag off until verification. Verify authorized non-personal test accounts
   and device/keyboard/theme checks as permitted. Review hosted request limits,
   storage usage/egress, operational monitoring and costs; decide whether
   additional distributed controls are needed for rollout.
6. One consolidated develop-to-main release PR includes prior Profile/Settings
   shortcut refinement (#254), AVT-01 through AVT-04 and reviewed release work.
   Owner controls merge/deploy and flag. Rollback disables editor/API first;
   never automatically delete saved photos or broaden RLS.

Current status: audit and remediation candidate, not production certification.
Windows workspace, installed Next docs and local Supabase/CLI/browser tools
unavailable here. Fresh CI, hosted preflight and manual checks remain pending.
