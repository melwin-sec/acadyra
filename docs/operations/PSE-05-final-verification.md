# PSE-05 — Final integrated verification (candidate)

Baseline develop: 04cc0c347e4165d717a09564bea4192c6ab4b590. PR #278 and all six PR/five post-merge checks passed. Evidence: https://github.com/melwin-sec/acadyra/actions/runs/53074091254/job/164348173878 and https://github.com/melwin-sec/acadyra/actions/runs/53074091213/job/164348174182.

## Verified baseline evidence

- Quality: 616 tests passed, two skipped legacy integration tests; typecheck, lint and production build passed.
- Browser: signed-in native reload, rejected save/cancelled discard/confirmed discard, cross-route persisted photo, outage recovery, keyboard focus and owner isolation. Attendance, timetable, subjects, dashboard, rollover, theme and session refresh passed.
- Responsive: eight viewport widths 320–1440 plus landscape exercised in existing suite. Landing 22 standard light/dark checks, short and large-text fallback and four installed touch/safe-area simulations passed. These are not actual OS-installed PWA/device tests.
- Navigation: 28/28 met local 2s target, max 279ms; no full document transitions in measured workspace links. Profile save 165ms, reload 85ms; photo preview 38ms/save 141ms/retry 73ms/remove 121ms. No hosted latency or Core Web Vitals claim.
- Actual isolated Edge rehearsal passed, but positive Google proof remains synthetic and all production deletion gates stay false.

## Confirmed defects addressed in this candidate

1. Theme choice reverted when localStorage writes were blocked: the existing event subscriber immediately reread the old/default value. Keep a document-local fallback on write failure, preserve normal persistence and cross-tab synchronization. Do not promise reload persistence when storage is denied.
2. Appearance segment borders used low-contrast decorative rule colors (#E5E5E5 on #F5F5F5 and #292929 on #191919). Reuse existing control-edge tokens and add underline as a non-color selection cue. No shared palette, navigation geometry or zoom policy change. Reference: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.

Added browser assertions for served install manifest/icons, clean Back/Forward, keyboard radio selection, computed text/control edge contrast in both themes, reflow and denied-storage fallback. CI execution is pending at submission.

## Manual and release gates

The owner-requested maximum-scale=1/user-scalable=no policy remains unchanged; it limits mobile zoom accessibility (https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html). Do not claim WCAG conformance. Actual screen reader, installed Android/iOS device, pinch zoom/native gesture, visual inspection, browser history with dirty edits, and hosted performance remain unverified. Clean history traversal is not a guarantee that same-document history can be cancelled. No speculative navigation interception. Account deletion stays disabled pending Google verification and separately reviewed operational gates. No deployment, hosted changes or main merge. This is the final scoped non-deletion candidate, not production release approval.
