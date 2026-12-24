# UX-FIX-05 — Navigation performance audit and regression protection

Baseline: develop `955c6d0c60ead8d818c5a940c7e3de77c692db8d` after PR #198.

## Evidence and limitations

- Previous changes hide visible loading text, avoid blanket authenticated prefetch, overlap independent data reads, and share a workspace Suspense boundary.
- The existing Foundation v2 native job builds Next.js and uses `next start`, disposable local Supabase, and real authenticated Chromium. It checks security, data isolation, archived semesters, session refresh, persistence and responsive layouts.
- Proxy refresh resolves a session and verifies the user; pages independently verify users. Do not remove those checks on performance assumptions.
- Attendance audit batching has bounded concurrency. No measured hosted database/auth latency or bundle attribution is available from source review alone.
- The user's reported 10–20 s delay is not independently reproduced yet. Local CI measurements do not establish hosted speed, network latency, performance on low-end physical devices or uninterrupted nav visibility.

## New regression coverage

The existing authenticated smoke calls the benchmark after onboarding synthetic student A. It exercises the seven workspace destinations at 390 and 1440 px, first after a router reset and then on repeat navigation: 28 samples. Each sample measures click to expected URL, visible heading, visible navigation, correct primary active item (where relevant), and absence of a visible placeholder. It counts same-origin workspace requests and fails on document navigation. Existing profile save and reload checks are timed without removing assertions.

The 2,000 ms target is reported; a provisional 10,000 ms local ceiling fails the run for each measured operation. The ceiling catches gross regressions, not all slow transitions. Review measurements before tightening. Playwright interception disables normal HTTP caching; the reset pass is not a true cold server/browser run. Synthetic account contains few records.

Find lines starting `NAV_BENCHMARK` in the native job's Validate against disposable Supabase logs. Records contain only fixed labels, timing, counts and targets. No credentials, URLs or personal data are printed by the benchmark.

## Acceptance before declaring navigation resolved

- Review all 28 samples and the two profile operations after CI passes.
- Compare against the same benchmark on the baseline and candidate under equivalent conditions before claiming a speedup.
- On an authorized hosted test account, record real mobile and desktop first/repeat transitions, including larger attendance history; use browser network timing and server-side tracing to distinguish auth, database, render and transport costs.
- Check whether the navigation remains visible during the entire transition (the automated endpoint assertion does not establish this), rapid switching, unsaved forms, back/forward, refresh and save redirects.
- Inspect production bundle sizes and browser long tasks before further client optimization. Do not export private traces or deploy as part of this audit.
