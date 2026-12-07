# Technical audit backlog

This is a targeted evidence-based backlog, not a comprehensive security assessment. Severity indicates potential impact and must be reassessed during triage.

| ID | Severity / status | Evidence | Impact and remediation | Verification |
| --- | --- | --- | --- | --- |
| AUD-001 | High / risk, open | `scripts/assert-local-migration-database.mjs` checks URL host; local forwarding is possible. | A local host alone cannot prove the remote endpoint is disposable. Require isolated database/network configuration and independent target verification. | Test guard and operational runbook using disposable targets; review approvals. |
| AUD-002 | High / unverified, open | `scripts/seed-cse-catalogue.mjs` publishes revisions from a transcription. | Publication may be mistaken for official verification. Define source verification and publication semantics before broader use. | Trace each published record to approved evidence and exercise publication tests. |
| AUD-003 | Medium / confirmed coverage gap, open | `src/lib/academic/cse-subjects.ts` identifies CSE-only resolution. | Target departments beyond CSE cannot be assumed ready. Add each only after sourced data and flow tests. | Test every supported branch/semester and unsupported combinations. |
| AUD-004 | Medium / unverified control, open | CI workflow has unit, build and database tests but no browser E2E job. | Signup through attendance and profile changes may regress across boundaries. Add local browser tests with isolated accounts. | Run documented end-to-end cases including cross-student denial. |
| AUD-005 | Medium / unverified control, open | `docs/ci-foundation.md` recommends branch protection and notes container tags are not digest-pinned. | Repository enforcement and image immutability are not established by workflow source. | Inspect rulesets and pin/review images with owner approval. |
| AUD-006 | Low / confirmed documentation gap, open | `README.md` is the create-next-app template. | Setup and release guidance may mislead maintainers. Replace with project-specific entry points. | Follow a fresh local setup using the updated README. |
| AUD-007 | Informational / open | `.env.example` describes a Supabase migration URL; guarded migration scripts reject Supabase hosts. | Template and local safety instructions differ in intended environment. Clarify without exposing secrets or weakening the guard. | Review setup instructions and test guard with local and rejected host fixtures. |

No critical defect was confirmed by this limited inspection. Further review may identify additional issues.
