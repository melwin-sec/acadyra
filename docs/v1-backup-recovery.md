# ACADYRA V1 — Backup and recovery runbook

**Status: procedure proposed; no export, role creation, restore, credential change or live write performed.** The target is the active native Supabase project nlhxpjqnydtypwszycsa, not the retired yydcpkktnfeknzdvzurs project. The existing scripts/backup-connection-check.mjs and docs/production-reconciliation.md target the retired project and must not be used for this procedure.

Free projects do not have automatic daily backups under the current documented plan. Maintain manual encrypted backups outside Git. See [Free-plan backups](https://supabase.com/kb/faqs/platform/free-plan-backups), [backup and restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) and [SSL](https://supabase.com/docs/guides/platform/ssl-enforcement).

## 1. Owner approval and prerequisites

- Propose a daily backup after classes and before any schema or release operation; target recovery point of 24 hours is a goal, not an achieved guarantee. Agree on retention (proposed seven daily and four weekly copies), deletion requests, recovery ownership and a protected off-device copy. Revisit as student count grows.
- Use an owner-approved encrypted directory outside the repository, restricted to authorized operators. Confirm encryption recovery keys are backed up separately and test opening an encrypted copy. Never put exports, connection strings, Auth data or password files into Git, CI artifacts, chat, email or an ordinary cloud-sync folder.
- Provision/review a dedicated read-only backup identity separately, with complete SELECT access and no row filtering on required schemas, no object ownership or admin membership, default read-only transactions, and no callable write paths. BYPASSRLS if required is highly sensitive; do not grant it to application users. Do not reuse the write-capable postgres credential, application publishable key or old project's credential. No such role is confirmed available. Obtain separate approval if provisioning is needed.
- Verify the exact endpoint in the active project's Connect dialog and use direct or session pooler port 5432 as appropriate. Use TLS verify-full with independently obtained Supabase CA, no weak fallback. Use PostgreSQL client tools compatible with the actual server major version. Verify project identity, role permissions and full RLS visibility before export, and stop if any scope is incomplete.
- Use a protected libpq service configuration and password file (or secure password prompt); set PGSERVICEFILE/PGPASSFILE to protected paths outside Git and never echo credentials. The service must be named acadyra-v1-backup, database postgres, correct project host and identity, sslmode=verify-full, trusted sslrootcert. Validate these privately before running commands. Do not use legacy scripts which hardcode the wrong project.

## 2. Recovery scope and example export

Inventory actual schemas, ownership, extensions, role grants, policies, functions, sequences, migration history and any Storage objects. Required application scopes include public, foundation_private, acadyra_auth_private, auth (including users and identities), and supabase_migrations. Include any additional required custom schemas discovered during review. Managed Auth contents may include sensitive credentials/session data; treat the archive as highly confidential. Separately document roles and grants without passwords, required extensions, provider settings, hook activation, redirects, Vercel environment names, Google client configuration, and secure secret-recovery locations. A logical dump alone does not include external configuration, object-storage files or provider-managed recovery settings.

Use one consistent pg_dump archive for the verified schema set, not independent per-table CSVs. These example PowerShell commands are for an approved operator only, after verifying all prerequisites. Replace the directory placeholder with the approved encrypted path. Do not execute if a required schema, role or connection has not been validated.

```powershell
$root = 'REPLACE_WITH_APPROVED_ENCRYPTED_DIRECTORY'
if (-not (Test-Path -LiteralPath $root -PathType Container)) { throw 'Approved backup directory missing' }
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$archive = Join-Path $root "acadyra-v1-$stamp.dump"
if (Test-Path -LiteralPath $archive) { throw 'Refusing overwrite' }
$env:PGSERVICE = 'acadyra-v1-backup'
try {
    pg_dump --version
    if ($LASTEXITCODE -ne 0) { throw 'pg_dump unavailable' }
    pg_dump --format=custom --schema=public --schema=foundation_private --schema=acadyra_auth_private --schema=auth --schema=supabase_migrations --file=$archive
    if ($LASTEXITCODE -ne 0) { throw 'Backup failed; quarantine incomplete archive' }
    pg_restore --list $archive | Out-File -LiteralPath "$archive.toc.txt" -Encoding utf8
    if ($LASTEXITCODE -ne 0) { throw 'Archive inventory failed' }
    Get-FileHash -LiteralPath $archive -Algorithm SHA256 |
      Select-Object Algorithm,Hash | ConvertTo-Json |
      Set-Content -LiteralPath "$archive.sha256.json"
} finally {
    Remove-Item Env:PGSERVICE -ErrorAction SilentlyContinue
}
```

Do not bypass errors, use --enable-row-security to accept partial data, or treat a successful archive listing as a proven restore. Review archive contents privately, including table data, schema objects, functions, policy and grant entries, and migration bookkeeping. Include a timestamp, tool versions, source project reference, archive hash, covered schemas and known gaps in an encrypted manifest. Compare approximate aggregate counts with the source; when concurrent writes exist, counts from separate queries may differ. A verified consistent comparison requires the same snapshot or an approved write pause. No sensitive row values belong in a release log.

## 3. Restore rehearsal (separate approval)

Use an isolated, unlinked disposable environment with a compatible Supabase/Postgres/Auth version, never the active database. Prepare the role/extension and managed-schema mapping with the documented Supabase restore guidance; use pg_restore --list to review and select entries, do not blindly overwrite managed auth or platform schemas. No production URL, secrets, email delivery, OAuth or network side effects in the rehearsal. A full archive can contain active sessions or sensitive Auth information; restrict access, keep the destination isolated and prevent copied credentials from becoming usable. Prefer synthetic rehearsals first, then a separately approved protected recovery test if necessary.

Verify schema, migration history, record identity and foreign keys, Google-linked user/profile relationships, timetable, attendance/baselines/corrections, RLS policies and role grants, hook behavior and cross-student access. Confirm how OAuth settings and session invalidation would be restored separately. Test recovery key access, document time and errors, and securely remove temporary restored data according to the approved retention policy. Do not use --clean or reset on a hosted project. Never execute a restore into production without separately approved incident recovery plan and verified recovery point.

## 4. Operational record

Record each success or failure, hash, destination encryption, coverage and last verified restore date. Alert the owner if an export fails; quarantine partial files. Keep backups private and access limited. Do not rely on Vercel rollback to recover Supabase data; code rollback does not reverse database changes. Do not run the V1 registration migration again during closure. A new release/backup schedule, actual backup credentials, recovery drill, retention and deletion procedure are pending owner approval and verification.
