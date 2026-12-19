# PROD-02 — Security, privacy and monitoring

Audit date: 2026-12-19. Production main 1cfdb550; develop 869b0da. Supabase ACTIVE_HEALTHY; advisor checks complete at warning threshold: leaked password protection disabled, no other warnings returned. Google login confirmed by owner after resuming inactive project. No hosted settings or student data changed in PROD-02.

## Monitoring
The production-availability workflow checks public HTTPS / and /privacy once daily (04:23 UTC, 09:53 IST) and on manual dispatch after it reaches the default branch. No secrets, response bodies, account data, database requests or synthetic signups. It detects non-200 responses and connection failures, not Auth/database health or incorrect content. GitHub schedules can be delayed or disabled; review Actions notifications and usage allowance. A failed run is not a guaranteed delivered alert. Confirm notification delivery and first actual run after release. Do not use artificial database traffic to circumvent free-tier inactivity policies.

## Incident response
1. Check Vercel deployment status, canonical domain and recent error logs; check Supabase project status separately.
2. If inactive, confirm correct project and resume via dashboard. Wait for ACTIVE_HEALTHY; verify Google login and read-only student workflow with authorized account. Never reset or rerun migrations to fix availability.
3. For persistent login failures inspect sanitized Auth errors, OAuth provider and exact callback settings, session handling and registration hook. Do not disable RLS or expose secrets.
4. Record incident times, symptoms, affected services, recovery and verification without student identifiers, tokens or raw logs. Review backup runbook before any database changes. Vercel rollback does not restore database data.

## Release and privacy controls
- main protected; develop unprotected at audit. Owner should require PRs and successful Quality and build, PostgreSQL invariants and catalogue, Dependency and secret checks, and native foundation jobs on both branches, verifying exact check names and plan support first. Avoid mandatory independent approval if no second maintainer is available; do not bypass failures. Detailed hosted protection rules were not accessible.
- Vercel Node 26.x versus CI 22.x: verify compatibility in isolated CI before changing runtime. No production runtime change in this PR.
- Existing privacy notice describes manual access/export/deletion requests. Verify support mailbox ownership and establish identity verification, response and retention procedures; do not promise self-service deletion or fixed retention until implemented.
- Google-only registration hook remains unchanged. Leaked password protection warning is not a login root cause; reassess if password authentication is enabled.
- Production-only Vercel environment scope was previously verified; local target separation and hosted OAuth settings remain unverified. Never copy production secrets into CI.
- Review Supabase advisors, Auth/Postgres errors and Vercel errors regularly and after releases. Backup/restore evidence is PROD-03; see docs/v1-backup-recovery.md. Legacy early-access documentation and old backup script refer to retired architecture/project; do not execute them for current production.

## Acceptance
PR CI passes; after reviewed release, manually dispatch monitoring and confirm actual results and notifications. Owner verifies branch protection, OAuth settings, runtime alignment, privacy operations and backup evidence. No claim of continuous monitoring or full security certification until these gates are met.
