# PSE-04F-04 — Destructive rehearsal and release decision

## Automated candidate checks

Run the existing foundation-v2 native job exclusively against its disposable loopback Supabase stack. The expanded account-deletion-native-smoke.py creates synthetic identities and populates all eight personal tables using the authenticated application RPC. It compares foreign student rows and the shared catalogue before and after purge and finalization. It races a real Storage replacement against two competing authorizations, checks single-use consumption, stale-token rejection, repeat Storage removal, interrupted Auth checkpoint recovery and absence of profile, academic rows, Storage objects, Auth user, identities and sessions. The concurrency test does not prove that every possible binary upload interleaving is safe.

The actual Edge worker orchestration is imported by unit tests with fake dependencies. The tests exercise lease contention and interruption/retry at ban, session revocation, Storage removal, purge, Auth removal, checkpoint and verification. These are not an executed Edge Function or real provider test. The native SQL and signed synthetic Google token tests remain required.

## Production release: NO-GO until all gates verified

- CI: all six checks on this exact candidate, then five post-merge checks.
- Provider: isolated Google client with verified auth_time support; actual fresh authentication, account mismatch, cancellation, missing/stale proof and replay. An account chooser is not reauthentication. Do not weaken freshness or nonce checks. No real production student is a test subject.
- UI: browser exercise of the enabled candidate in isolated configuration, including Google popup, keyboard/mobile layout, cancellation, expiry and lost-response behavior. Current production gate must stay false.
- Worker: run the actual Edge services in an isolated environment with dedicated least-privilege credentials; validate scheduling, recovery, concurrency, logs and alerting. Verify in-flight uploads at both metadata and underlying file boundaries, including rejected uploads and orphan cleanup.
- Status: HTTP 202 means accepted, not complete. The dialog handles accepted, rejected and uncertain responses. A durable, privacy-preserving way for a signed-out student to check verified completion is not implemented; it must not expose another student's status.
- Retention: the private deletion fence and consumed intent retain identifiers after completion; review necessity, minimize data, define retention and ensure deletion cannot be replayed with a residual JWT. Never claim that all data including audit/backup metadata has vanished.
- Hosted rollout: review candidate SQL and role/privilege provisioning; reconcile with real Storage schema, Auth settings and hosted migration history. Explicitly approve the deployment sequence separately. No candidate SQL is a hosted migration.

Keep application, authorizer and worker hard-disabled. Passing CI alone does not authorize deployment or establish production readiness. Record evidence for every remaining gate before activating deletion.
