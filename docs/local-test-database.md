# Local/test database safety

Prisma obtains the migration datasource from `MIGRATION_DATABASE_URL` in
`prisma.config.ts`. The application runtime datasource may be different.

Use a local PostgreSQL database for migration and catalogue-import work. The
standard migration scripts only accept these hosts: `localhost`, `127.0.0.1`,
`::1`, and `host.docker.internal`. They always reject hosts containing
`supabase`.

Set `MIGRATION_DATABASE_URL` to a local PostgreSQL URL in your local
environment, then run:

```powershell
npm run db:migrate:status
npm run db:migrate:deploy
```

Do not use raw `prisma migrate` commands for this project. They bypass the
local-host guard. Catalogue imports must use the same local database target.
