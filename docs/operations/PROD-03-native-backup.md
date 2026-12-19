# Native backup operator procedure

This is a guarded manual procedure, not a completed production backup. Use the active project nlhxpjqnydtypwszycsa only. Read docs/v1-backup-recovery.md for scope and managed Auth restoration constraints. Never send credentials or archives to chat or GitHub.

## Preflight
Use PostgreSQL 17 client tools and an independently verified Supabase CA. Provision a dedicated reviewed backup role separately; do not use postgres or application credentials. The new scripts/native-backup-connection-check.mjs accepts the URL on stdin, validates the active project endpoint and checks read-only privileges, schema access and RLS visibility for five schemas. It does not prove absence of callable write functions or complete sequence privileges. Review those separately. Stop if any check fails. No role is created by this PR.

## Export and encryption
Use the existing runbook's protected libpq service configuration, verifying that the service points to the same endpoint and identity as the preflight. Use an owner-approved encrypted directory outside the repository. Do not export to an unencrypted temporary directory. On Windows, use an encrypted volume with restricted ACLs and a separately backed-up recovery key. For portable off-device encryption use age with a locally generated recipient key; keep the private key separately protected. Never store the key alongside the only backup.

After the runbook's pg_dump and pg_restore --list steps succeed, encrypt the archive and its private manifest with age -r RECIPIENT -o OUTPUT.age INPUT (replace placeholders locally). Verify decryption into the protected directory and compare SHA256 of the decrypted archive with the original. Copy ciphertext to an independent storage device and verify its SHA256 against the original ciphertext. Keep the plaintext only within approved encrypted storage; remove temporary copies according to retention policy. Hashes detect accidental corruption, not malicious replacement of both archive and hash. Age authenticates encrypted contents. No automated deletion.

## Restore rehearsal
First rehearse using synthetic data in an unlinked local Supabase environment with compatible versions. For real backup restoration, separately approve a protected isolated destination with no production credentials or outbound email/OAuth. Review archive TOC and managed schema mapping before restoring; do not blindly restore Auth schema over platform-managed objects. Never use production as a restore target. Verify row counts, ownership, constraints, RLS, function permissions, migration history, attendance and timetable behavior. Record elapsed time and gaps. A successful archive listing or hash is not a restore test.

## Recovery policy proposal
Weekly backup while usage is low (up to seven days of data loss), plus before database changes; increase to daily as usage grows. Retain four weekly copies initially subject to owner approval and privacy obligations. Maintain at least one encrypted off-device copy. Record backup date, scope, tool versions, hash, restore date and outcome without personal data. External OAuth settings, provider secrets, storage objects and role provisioning require separate recovery procedures. No paid service required by this proposal.

## Release gates
- Confirm dedicated backup role and CA, protected paths and available tools.
- Complete actual export, encrypted copy and integrity verification.
- Complete isolated restore and record recovery time.
- Confirm retention and recovery-key custody.
Until then recovery readiness remains unverified.
