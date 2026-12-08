# Security

Verify sessions on the server and derive the student actor from the verified account. Validate request inputs and scope every profile, enrollment, attendance read and mutation to that actor. Test missing sessions and cross-student access. Browser responses must not expose database exceptions; logs must omit credentials, tokens and unnecessary student information.

Keep secrets in appropriate environment or secret stores, never in source or logs. Treat the public Supabase key as public, never substitute a service-role secret in client configuration. A suspected leak requires containment and credential rotation; removing a file alone is insufficient. CI performs an npm high-severity audit and a redacted Gitleaks history scan; investigate failures instead of disabling checks.

Runtime and migration connections are separate. Use guarded migration and seed scripts with disposable local/test databases, verify the actual target independently, and do not reset or mutate live data. A hostname allowlist does not prove that a forwarded local port is safe. Production migration, deployment, permission and credential changes require explicit product-owner approval.

Before production: perform a threat model, review authorization and Supabase policies, validate backups and restoration, establish incident response and vulnerability reporting, confirm branch protection and secret management, and obtain a release approval. These controls are requirements to verify, not claims they are already in place.

Baselines and corrections, timetables, exceptions and archived semesters must be owner-scoped and auditable. Define concurrency and reconciliation rules before baseline changes or bulk updates. Predictions must not mutate attendance. Do not request or store Ezygo credentials. Account deletion, export, retention and recovery remain owner decisions.
