# REL-02 — Non-deletion release candidate and acceptance register

Prepared 1 January 2027. Base develop 19cd466cf9cecefaaa1e6edfb6e3935800b0cc03; production main 1cbf9f54526129e48ba56d7a9286d895b77633e8. This is preparation only, not permission to merge into main or deploy.

## Baseline and verified scope

- REL-01 direct tree comparison: 92 differing files (53 added, 39 modified), no main-only content paths or divergent edits to the same file relative to common ancestor 6f13216e725630d143c6cfda2cee45a5fd365502. Commit history diverged (150 ahead, 81 behind). Recheck exact candidate and merge result before release; a file-level comparison is not execution of a real merge.
- PUB-07 PR #288: six PR checks and five post-merge checks passed. Quality job 164668349031: 643 passing tests, 2 legacy skips. Native job 164668348867: public keyboard anchors, light/dark/forced-color reflow, contrast and card alignment passed; 28/28 workspace navigation samples below 2 seconds (max 342 ms, local CI). Deletion positive Google proof synthetic only.
- REL-01 hosted metadata: healthy Mumbai database; 11 public tables RLS-enabled; owner-scoped profile policies, expected columns and column grants; private JPEG avatar bucket 262144 bytes with six relevant policies. Five tracked migration files identical to main, hosted avatar migration already present. No new migrations, runtime configuration, dependency or environment variables expected for non-deletion release. Eight production environment variable names present; values were not retrieved. No deletion Edge Functions or hosted deletion tables/functions observed in REL-01.
- Current production deployment independently rechecked READY: dpl_8G4cUSkKnkRLuLqZLq5qGYwKgvTc, commit 1cbf9f54526129e48ba56d7a9286d895b77633e8, alias https://acadyra.vercel.app, region bom1. Existing Vercel Git configuration auto-deploys main only.
- Main ruleset ACADYRA Production Protection (28954504) active; requires a pull request, prohibits deletion and non-fast-forward. Required status check list is empty in the returned ruleset. Do not assume CI is enforced by that rule: explicitly verify all six exact release PR jobs and the five post-merge jobs. No change to protection or hosted settings in this phase.

## Candidate disclosure and preservation

Google App Homepage guidance https://support.google.com/cloud/answer/13807376 and verification requirements https://support.google.com/cloud/answer/13464321 require a public app description and explanation of Google data use. Add the visible sentence below the headline:

> Manage KTU CSE attendance and timetables. Google Sign-In uses your email and basic profile to identify your account.

Source evidence: src/app/app/actions.ts uses Google OAuth through Supabase, no app-added scopes, and verified account-scoped records. Existing Privacy Policy describes identity and profile data. No assertion of branding approval; provider settings/actual consent screen remain to be verified. The ownership-file URL and all legal URLs remain the same. One compact paragraph and scoped typography; no CTA, header/footer, preview row, viewport lock, refresh handler, theme, native scroll policy or data-handling change. Add rendering assertion and extend existing disposable landing checks to include visibility of the disclosure at every existing normal-size and simulated installed viewport, theme color and native reload. No prior test relaxed. The mixed test/presentation branch touches the protected test-only database/foundation-v2/landing_viewport.py, so UI-only parity workflow does not enforce that assertion; verify exact allowlisted diff instead.

## Release acceptance (not yet authorized)

| Gate | Status |
| --- | --- |
| Exact candidate CI and merge compatibility | Pending this PR; verify all six jobs before merge to develop. Then recompare main and develop, open a separate release PR only with approval, verify its tested merge result. |
| Google review | Last reported under manual review. Owner checks console/support mail, follows reviewer instructions, approves publication timing for homepage and legal pages; do not change OAuth client, scopes, URLs or verification file. Disclosure does not resolve domain ownership rejection by itself. |
| Legal and privacy | Owner/legal review of operator identity, terms formation, eligibility and guardian consent, retention and provider disclosures; confirm publication dates. Verify actual lawful access/export/erasure handling and grievance escalation using synthetic data. No automated deletion or export promise. |
| Support | Confirm mailbox receipt and safe manual request workflow. Do not send credentials or student data. |
| Accessibility/device | Existing zoom lock retained at owner's direction, full WCAG compliance not claimed. Real-device installation, native refresh, screen reader and actual mailto behavior pending. |
| Hosted acceptance | Confirm production environment values/configuration in dashboard without exposing secrets; approved synthetic smoke account only, no real student changes. Verify login, profile, attendance, semester, public links, avatar behavior and production logs. |
| Account deletion | All four source gates false; no deletion SQL installation, role provisioning, Edge deployment, worker schedule or secrets. Separate PSE-04F-06 and PSE-06 after Google approval and isolated real proof. |
| Production authorization | Explicit owner go/no-go required. No merge into main, deployment, hosted modifications, or rollback here. |

## Rollback readiness

Record and retain current READY deployment dpl_8G4cUSkKnkRLuLqZLq5qGYwKgvTc and commit 1cbf9f54526129e48ba56d7a9286d895b77633e8 before the approved release. Verify it is still current and eligible for Instant Rollback at release time (Hobby typically permits immediately preceding production deployment only). Vercel official docs: https://vercel.com/docs/instant-rollback and https://vercel.com/docs/deployments/promoting-a-deployment.

If approved release breaks login, private record access, avatar operations, public URLs, core academic flows or deletion gate, stop further promotion and escalate to owner. With separate authorization use Vercel Instant Rollback to the recorded prior deployment; verify production alias, commit, public pages, ownership file, sign-in, safe test-account checks and runtime errors. Rollback restores application routing, not database data, and may suspend automatic domain assignment; reconcile Git through reviewed PR and restore normal promotion only after verified fix. No schema changes planned. Do not perform or promise a database restore. Preserve any existing production deployment and avoid force pushes. No actual rollback rehearsed on production.

Stop before REL-03 release authorization.
