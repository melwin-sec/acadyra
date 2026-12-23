# AG-01 — Development Environment & Engineering Handover

This document provides persistent engineering context for ACADYRA contributors and coding agents so work can resume cleanly from the repository without relying on prior chat transcripts. It links to authoritative project sources rather than duplicating them.

## 1. Current Project Architecture

- **Product:** ACADYRA — Academic Intelligence Platform (*Beyond the Classroom.*), an independent BitGL product for KTU B.Tech 2024 CSE students. Not affiliated with or endorsed by KTU.
- **Active runtime:** Next.js App Router (`cacheComponents: true`, `partialPrefetching: true`) + React + TypeScript + Tailwind CSS + native Supabase Auth/PostgreSQL under `/app`.
  - Routes & server actions: `src/app/app/` (`page.tsx` entry/onboarding/Home, `attendance/`, `timetable/`, `subjects/`, `settings/`, `callback/route.ts`).
  - Request guard / session refresh: `src/proxy.ts` and `src/lib/foundation-preview/refresh.ts` (strict host check, `private, no-store`, `X-Robots-Tag: noindex`, `Referrer-Policy`, HTTP `503` when unconfigured).
  - Domain & configuration library: `src/lib/foundation-preview/` (`config.ts` fail-closed mode separation for `local`, `hosted-dev`, and `hosted`; `server.ts`; `lifecycle.ts`; `attendance.ts`; `timetable.ts`; `dashboard.ts`; generated `database.types.ts`).
  - Authoritative native schema & security boundary: `database/foundation-v2/` (11 RLS-protected tables; mutations serialized per student through `public.foundation_mutate` → `foundation_writer` role). Hosted migrations live in `supabase/migrations/`.
  - Public routes: `/`, `/help`, `/contact`, `/privacy`, `/terms`, `src/app/not-found.tsx`.
  - Retired routes: `/api/v1/[...legacy]` and `/foundation-preview/*` return HTTP `410`; `/login`, `/signup`, `/onboarding/*` redirect to `/app`.
- **Hosted auth policy:** Google-only in `hosted` and `hosted-dev` modes, reinforced by `acadyra_auth_private.before_user_created(jsonb)`. Email/password and recovery exist solely in isolated `local` mode.
- **Retained legacy Prisma tooling:** `prisma/`, `src/lib/prisma.ts`, and `src/lib/{academic,attendance,auth,supabase}/` remain only for `npm run build` (`prisma generate && next build`) and the legacy PostgreSQL invariants CI job. Zero active `/app` routes or `src/lib/foundation-preview/` modules import Prisma at runtime. `src/legacy-routes/` is unrouted archive source.
- **Deployment boundary:** `vercel.json` enables automatic Git deployments on `main` only. Do not merge to `main` or modify hosted configuration without explicit product-owner approval.

> **Next.js 16 note:** Because `cacheComponents: true` is enabled in `next.config.ts`, Next.js keeps recently visited routes mounted via React `<Activity>`. Test draft preservation, dialogs, focus, and route transitions against installed `node_modules/next/dist/docs/` before changing runtime code.

## 2. Authoritative Documentation Entry Points

### Active sources of truth
- Engineering rules & workspace policy: [AGENTS.md](../../AGENTS.md)
- Product scope & v1 baseline: [README.md](../../README.md), [docs/PRODUCT.md](../PRODUCT.md), [docs/releases/v1.0.0.md](../releases/v1.0.0.md)
- Native schema, RPCs & smoke tooling: [database/foundation-v2/README.md](../../database/foundation-v2/README.md), [database/foundation-v2/cat03a-academic-review.md](../../database/foundation-v2/cat03a-academic-review.md)
- UXV2 programme: [requirements](../ui/uxv2/requirements.md), [architecture](../ui/uxv2/architecture.md), [functional design](../ui/uxv2/functional-design.md), [roadmap](../ui/uxv2/roadmap.md), [acceptance](../ui/uxv2/acceptance.md), [progress](../ui/uxv2/progress.md)
- Branding & asset pinning: [docs/branding/brand-guidelines.md](../branding/brand-guidelines.md), [docs/branding/asset-integrity.json](../branding/asset-integrity.json), [docs/branding/release-readiness.md](../branding/release-readiness.md)
- Operations & governance: [AI-01](AI-01-attendance-accuracy.md), [PROD-02](PROD-02-security-privacy-monitoring.md), [PROD-03](PROD-03-native-backup.md), [REM-01](REM-01-release-governance.md), [docs/v1-backup-recovery.md](../v1-backup-recovery.md)
- Domain & security intent: [docs/ATTENDANCE-LOGIC.md](../ATTENDANCE-LOGIC.md), [docs/SECURITY.md](../SECURITY.md)

### Historical snapshots (verify against current source before relying on details)
- [docs/ARCHITECTURE.md](../ARCHITECTURE.md), [docs/AUDIT.md](../AUDIT.md), [docs/GAP-ANALYSIS.md](../GAP-ANALYSIS.md), [docs/ROADMAP.md](../ROADMAP.md), [docs/STATUS.md](../STATUS.md), and [docs/DEVELOPMENT.md](../DEVELOPMENT.md) capture earlier Prisma-era or early-December v1 snapshots.
- `docs/ui/premium/*` preserves the completed UXP-00..14 history superseded visually by UXV2.

## 3. Development Environment Requirements

Align local tooling with the CI workflows in `.github/workflows/ci.yml` and `.github/workflows/foundation-v2.yml`:

- **Primary workspace:** `C:\Development\Projects\acadyra` (branch switching in place; do not create extra worktrees unless explicitly approved).
- **Node.js:** `22` LTS (matches both CI workflows). Do not commit lockfile changes solely to align runtimes; install dependencies with `npm ci`.
- **Docker Desktop + WSL2:** Required for running the disposable local Supabase stack and isolated PostgreSQL invariant checks locally.
- **Supabase CLI:** Pinned version `2.122.0` (matches `.github/workflows/foundation-v2.yml`: `npx --yes supabase@2.122.0`). Keep the local stack unlinked and free of cloud credentials.
- **Browser automation:** Python 3 with `playwright==1.65.3` and Chromium installed in an isolated virtual environment **outside** tracked repository files (matches `.github/workflows/foundation-v2.yml`).
- **Environment isolation:** Ports `3000` (app), `54321` (Supabase API), `54322` (DB), `54324` (Mailpit), and `55432` (legacy CI PostgreSQL).

## 4. Safe Local Setup Procedure

1. Start from an updated `develop` branch (`git fetch origin`, fast-forward `develop`, then create one scoped feature branch per phase).
2. Install locked Node dependencies with `npm ci` (using Node 22).
3. Start an **unlinked, disposable local Supabase** stack initialized outside the repo, apply `database/foundation-v2/configure-native-auth.py`, then execute the documented installation order from [database/foundation-v2/README.md](../../database/foundation-v2/README.md) (`bootstrap.sql`, `tests.sql`, `writer-role.sql`, `writer-auth-grants.sql`, `operations.sql`, `operations-tests.sql`, `assert-security.sql`, `assert-empty-install.sql`, `native-fixture.sql`, and CSE draft/publish scripts).
4. Configure local runtime variables exclusively in a private ignored `.env.local` using verified loopback values from `supabase status -o env`:
   - Set only the `ACADYRA_FOUNDATION_*` local block from `.env.example` (`ACADYRA_FOUNDATION_PREVIEW=1`, loopback `54321` URL, anon key, `http://localhost:3000` origin).
   - Never mix `ACADYRA_FOUNDATION_*`, `ACADYRA_TARGET_*`, `ACADYRA_HOSTED_DEV_*`, legacy `DATABASE_URL`/`MIGRATION_DATABASE_URL`, or privileged service-role keys. `src/lib/foundation-preview/config.ts` fails closed if modes are mixed.
   - Never print secret values, commit `.env*` (except `.env.example`), link to production, or run resets against an unverified endpoint.
5. Run baseline checks: `npm run db:generate`, `npm run db:validate`, `npx --no-install next typegen`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`.
6. Execute authenticated smoke checks (`database/foundation-v2/browser-auth-smoke.py`) only against the disposable loopback stack using synthetic accounts and the isolated Playwright virtual environment.

## 5. Protected Source Boundaries

Treat the following as protected unless a phase explicitly authorizes and documents changes:

- **Enforced by `ui-preservation.yml` on `feat/ui-*`, `feat/ux-*`, `feat/rem-08-*`, `feat/rem-09-*`:** `src/lib`, `src/app/api`, `supabase`, `prisma`, `database`, `data`.
- **Also protect by engineering discipline:** `src/app/app/actions.ts`, `src/app/app/*/actions.ts`, `src/app/app/callback/route.ts`, `src/proxy.ts`, `next.config.ts`, `vercel.json`, `.github/workflows/*`, and the 17 pinned files under `public/brand/` and `public/icons/`.
- Never pick a non-matching branch name to bypass `ui-preservation.yml`. If a phase genuinely requires updating `database/foundation-v2/browser-auth-smoke.py` alongside UI changes, disclose the mixed scope explicitly in the PR and verify the exact diff against protected paths.

## 6. Current Roadmap Position

Consult GitHub and [docs/ui/uxv2/progress.md](../ui/uxv2/progress.md) for live PR state and exact commit SHAs.

- Completed (merged to `develop`, acceptance gates still open): **UXV2-00 through UXV2-06** (baseline, design tokens, compact shell, account controls, landing, authentication, onboarding, and three-overview Home dashboard).
- Next planned implementation phase: **UXV2-07 — Date-driven Attendance** (followed sequentially by UXV2-08 Timetable through UXV2-19 Final regression and release readiness per [roadmap](../ui/uxv2/roadmap.md)).
- Any open `develop` → `main` release PR (such as PR #163 at handover) is a separate production release decision requiring explicit owner approval. Never auto-merge or auto-deploy.

## 7. Pending Owner Acceptance Gates

Green CI alone is **not** release approval. The following remain open across UXV2-01..06 and `BRAND-01E`:

- Real before/after screenshots and owner visual sign-off at 320, 360, 375, 390, 430, 768, 1024, 1440 px and 844×390 landscape in light, dark, and system themes.
- Manual keyboard traversal, screen reader verification, real 200% browser zoom, forced colors, reduced motion, skip/fragment focus, and target sizing.
- Real Android Chrome and iOS Safari verification (emulation does not substitute for real devices), including icon cropping, installability, and social preview rendering.
- UXV2-05 onboarding interaction matrix (reload/Back/sign-out recovery, concurrent submissions) in a disposable authenticated browser.
- Matched controlled performance runs (at least 3 cold runs per key route/theme/viewport with comparable synthetic fixtures).
- Real 404/503, offline/retry, uncertain-save verification, and authorized live Google OAuth checks prior to release.

## 8. Missing Historical Audit Context

- **FINAL-01H master remediation roadmap:** Preserved as an **outstanding historical audit reference**. It was not found in the repository and must not be assumed superseded until located or formally dispositioned by the product owner.
- **Original Windows reference PNGs:** Referenced in UXP-00/UXV2-00 analyses and intentionally kept outside Git.

## 9. Audit Continuity Register (AG-00 → AG-01)

Recorded without modifying application code, workflows, or hosted infrastructure. Re-verify against the latest branch before fixing any item in a future scoped phase.

| Item | Verification Status | Evidence / Notes |
|---|---|---|
| Missing `FINAL-01H` master remediation roadmap | Verified missing from repo; open historical reference | Full repository search found zero matches; preserve as outstanding until owner provides or dispositions it. |
| Official catalogue coverage limited to CSE S1–S2 | Verified | Confirmed in `README.md`, `docs/releases/v1.0.0.md`, and `database/foundation-v2/cat03a-academic-review.md`. |
| Pending catalogue expansion (S3–S8) | Verified open | Unresolved GAEST605/GXEST605 conflict, PECST749 credit mismatch, missing incoming OE/ILE/project delivery; backend regex limits semester query to S1–S5. |
| GitHub required-status-check configuration gaps | Verified at AG-00 | Classic branch protection returned 404 on `main` and `develop`. Active ruleset `28954504` (`ACADYRA Production Protection`) protects `main` with empty `required_status_checks` and 0 required approving reviews; no ruleset covers `develop`. |
| Local and hosted runtime alignment | Verified concern | Both CI workflows pin Node `22`. `PROD-02` and `REM-01` record Vercel observed on Node `26.x`. Local workstation observed on Node `26.15.1` without a version manager installed. |
| Outstanding backup and restore evidence | Evidence unavailable / unverified | `PROD-03` documents the manual backup/restore procedure. Repository contains no completed backup/restore drill evidence; this does not prove no off-repo backup exists. |
| Excluded TSX brand test | Verified | `vitest.config.mts` sets `include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"]`, omitting `src/components/brand/brand-components.test.tsx`. |
| Home visible / accessibility label mismatch | Verified | `src/app/app/workspace-nav.tsx` displays visible text `Home` with `aria-label="Dashboard"` (WCAG label-in-name item for coordinated update). |
| Landing page SVG checkmark path | Verified | `src/app/page.tsx` (Attendance icon inside `viewBox="0 0 24 24"`) uses relative `m5 5 3 3 5-5` after `M3 10h18`, starting at `(26,15)` outside the viewBox. |
| Protected-source workflow branch-prefix limitation | Verified | `.github/workflows/ui-preservation.yml` enforces protected-source parity only for `feat/ui-*`, `feat/ux-*`, `feat/rem-08-*`, `feat/rem-09-*`; non-matching branches skip the parity step. |
| Outstanding authenticated browser, device & a11y acceptance | Verified open | Recorded across `docs/ui/uxv2/acceptance.md`, `UXV2-01..06`, `UXP-14`, and `BRAND-01E`. |
| Stale historical documentation | Verified | Top-level `docs/{ARCHITECTURE,AUDIT,GAP-ANALYSIS,ROADMAP,STATUS,DEVELOPMENT}.md` describe retired Prisma runtime or Dec 7–10 snapshots; `docs/ui/uxv2/progress.md` lags behind the latest merged UXV2-06 state. |

## 10. Context Recovery Checklist for Future Agents

Before starting any new task or phase:

1. Read `AGENTS.md` and this document.
2. Check `git status`, current branch, `git fetch origin`, and `gh pr list --state open` (do not assume prior SHAs remain current).
3. Read `docs/ui/uxv2/{requirements,architecture,functional-design,roadmap,acceptance,progress}.md` and the latest completed `UXV2-*.md` phase record.
4. Read the relevant guide in `node_modules/next/dist/docs/` before modifying Next.js runtime code.
5. Inspect the actual source files under `src/app/app/`, `src/lib/foundation-preview/`, and `database/foundation-v2/` before planning edits.
6. Confirm exact branch prefix, protected-source boundaries, and local vs. CI test capabilities before implementing.
7. Never touch production data, hosted configuration, schemas, migrations, or `main` without explicit product-owner approval.
