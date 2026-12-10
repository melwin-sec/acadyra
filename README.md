# ACADYRA

**Academic Intelligence Platform — Beyond the Classroom.**

An independent BitGL product for personal academic attendance tracking under the KTU B.Tech 2024 scheme. Not affiliated with or endorsed by KTU.

[Live application](https://acadyra.vercel.app) · [Help](https://acadyra.vercel.app/help) · [Privacy](https://acadyra.vercel.app/privacy) · [Terms](https://acadyra.vercel.app/terms) · [Support](https://acadyra.vercel.app/contact)

## V1

The live initial release uses Google-only authentication, native Supabase PostgreSQL and Next.js. Current official catalogue coverage is CSE S1–S2 only. See [V1.0.0 release notes](docs/releases/v1.0.0.md), [current status](docs/STATUS.md) and the [backup and recovery runbook](docs/v1-backup-recovery.md).

New academic features are frozen; prioritize data integrity, security and essential bug fixes. This is an early public-access release, not a claim of comprehensive security, academic or legal certification.

## Development

Use a disposable, unlinked local Supabase database for development and automated tests. Do not use the live student database for new feature development, synthetic fixtures, migration rehearsals or reset operations. See [development guidance](docs/DEVELOPMENT.md) and [native foundation](database/foundation-v2/README.md). The old hosted-dev instructions are historical and are not authorization to test against real student data after opening registration.

Install the locked dependencies using `npm ci`. Generate retained legacy client types with `npm run db:generate`; no database changes are made by generation. Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` in the appropriate disposable environment. Follow repository instructions in AGENTS.md and the native CI workflow for the isolated database setup.

Keep secrets and database exports outside Git. Production deployment, migrations, provider configuration and access changes require explicit owner approval. Only main has automatic Git deployments enabled; do not merge into main without release approval.
