<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## ACADYRA engineering rules

ACADYRA is an independent BitGL product. The initial v1 release targets Mangalam College CSE S1–S8 under KTU B.Tech 2024; attendance intelligence and date-wise leave planning are core requirements. Other departments are future expansion. Inspect existing code, types, routes, migrations, tests, configuration, and local changes before editing. Prefer small compatible changes; preserve user work and existing data. Explain and obtain product-owner approval before major architectural changes.

- Use TypeScript and existing project patterns. Keep server-only database and authentication code on the server; validate all client inputs and avoid exposing internal errors.
- Authenticate server-side and derive student identity from the verified session. Scope every student read and mutation to its owner; test unauthenticated and cross-student access. Never log or expose credentials, tokens, or unnecessary personal data.
- Treat schema changes as data-sensitive: review migrations and rollback implications, preserve existing records, and use disposable local databases for testing. Guard migration and seed targets; never bypass guards or contact production without explicit approval. Production migrations, deployments, credentials and permissions changes require explicit approval.
- Catalogue data must be source-backed and labeled according to its verification status. Never invent courses, codes, dates, credits, alternatives, or rules. Preserve elective and pathway choices; do not silently enroll every option.
- Attendance totals must count only recorded sessions; apply documented status and date semantics, guard duplicates, retain history, and test ownership and edge cases.
- Keep baselines, actual attendance, schedules and predictions distinct. Never convert planned leave into actual attendance or reinterpret historical LATE/EXCUSED as cancellation. Unknown data is not zero. See [attendance contract](docs/ATTENDANCE-LOGIC.md).
- Use the lockfile, review dependency changes and advisories, and keep security checks enabled. Never disable failing tests or scanners merely to pass CI. Investigate findings and protect secrets.
- Make forms and navigation responsive, keyboard accessible, labeled, and equipped with clear loading, empty, error, and success states.
- Run relevant tests, typecheck, lint, schema validation and build as appropriate. Report actual results, warnings and unrun checks; use the full CI suite for a PR. Document behavior, configuration, risks and migrations when changed.
- Use isolated task branches, focused commits and reviewed PRs targeting the agreed base. Follow existing conventional commit style. Review the final diff and exclude secrets and unrelated changes. Require human approval before merge or release.

Lifecycle: requirement → inspection → plan → isolated branch → changes → local tests → security validation → commit → push → CI → review → human approval → merge. Routine workspace edits and local tests are autonomous; destructive operations, production deployments or migrations, credential/permission changes, major architecture changes and paid purchases require explicit approval.

Responsibility: the ChatGPT Project owns strategy and independent review; Codex implements and validates; GitHub records authoritative source history; Actions runs automated checks; the product owner makes business, sensitive permission and release decisions.

See [documentation index](docs/DEVELOPMENT.md), [architecture](docs/ARCHITECTURE.md), [security](docs/SECURITY.md), [audit](docs/AUDIT.md), and [status](docs/STATUS.md).

## Development workspace

Use `C:\Development\acadyra` as the primary workspace. Switch branches in that
workspace instead of creating additional worktrees unless the user explicitly
approves one. Preserve meaningful unfinished work with reviewed checkpoint
commits and appropriate remote branches.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
