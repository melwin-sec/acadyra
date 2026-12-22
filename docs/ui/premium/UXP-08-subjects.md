# UXP-08 · Premium subjects

**Branch:** `feat/ux-08-subjects`
**Base:** `develop` at `7e2581e489ae13e1ef45374862843c22c90df6ec`
**Status:** merged in [PR #143](https://github.com/melwin-sec/acadyra/pull/143) at `b443292d87dd7c115dce73ed698a58facdd90ef9`. All six required checks independently verified successful on final head `efcc04f6c4dc44b2f6abd5c100605da911ccbf63` after the test lint correction.

## Scope and design

Use the existing semantic UXP tokens, compact subject identity, category, saved preferences, clear empty alternatives, and native forms. Current and archived semesters are distinguished; existing history links mark the current view. Explicit save buttons announce pending submission without claiming success before the existing server notice. Replacement and rollover keep their original warnings and confirmation fields. The original archived subject details and browser names are retained.

The Windows design kit is not accessible from this chat environment. The committed 05_Subjects reference analysis and design specifications informed the design; unsupported search, faculty, credits, aggregate rings and invented sample data are excluded.

## Preservation

The existing subject query, catalogue filtering, authentication, actions, input names and values, target bounds/precision, counting choices, hidden IDs, archive warning and progression confirmation remain unchanged. No new query, dependency, schema or infrastructure change. Existing personal-subject creation is supported; no unsupported edit/remove feature is added. Source comparison and added tests check key presentation contracts; this is not a substitute for executing mutation parity.

## Files

- subjects/page.tsx, subjects/subjects.css
- subjects/subject-submit-button.tsx, subjects/subject-presentation.test.ts
- This record, implementation-progress.md and the corrected UXP-07 merge record.

## Verification and limitations

The remote GitHub connector can inspect and commit files but cannot run the Windows workspace, installed Next.js documentation, npm or local authenticated browser. The added SSR button and source/CSS contract tests must run in CI. No local test, build, audit, full workflow parity, screenshot, axe, manual keyboard, zoom, real-device, screen-reader or measured performance result is claimed. Existing disposable-account CI must pass on the final head before review/merge. No production data was accessed or deployment requested. Stop before UXP-09.
