# UXP-00 — ACADYRA baseline audit

**21 December 2026 · Planning only · Beyond the Classroom.**

Start with the [ten reference readings](design-reference-analysis.md), then use the [page decisions](page-gap-analysis.md), [design system and navigation](design-system-specification.md), [phase plan](master-implementation-roadmap.md), [measurements and gates](verification-and-acceptance-criteria.md) and [progress register](implementation-progress.md).

## Decision

Keep the existing Next.js App Router and native workspace. The main design challenge is making a student's next task obvious while preserving the difference between a schedule, a saved outcome and a simulation. A prominent daily marking action, consistent navigation and readable subject evidence address that challenge. The concepts' overall percentage, notification controls and sample courses have no authority over the product.

The clean checkout of `melwin-sec/acadyra` was on `develop`. After fetching, HEAD, FETCH_HEAD and `origin/develop` agreed at **`f8c71041634e18b0cbe00168cb6312670fa881c7`**, the BRAND-01E merge. Branch `docs/uxp-00-design-audit` starts there. The available checkout was under `Development/Projects/acadyra`. The shorter path in the brief was absent. No additional worktree was needed.

All application descriptions below come from that source tree. Public rendering was sampled locally. Authenticated layouts, saves and service behaviour remain unverified in the local browser. No app, configuration, test, artwork, workflow or data changes are part of this audit.

## Route and component inventory

Paths are repository-relative. In the table, **A** denotes `src/app` and **W** denotes `src/app/app`. Each row describes the live path, including conditional screens that share a URL.

| Route or state | Source | Responsibility and boundary |
| --- | --- | --- |
| All pages | A/layout.tsx, A/globals.css, next.config.ts | Root metadata, icons, viewport, early theme script and shared CSS. Cache Components and partial prefetch enabled. |
| / | A/page.tsx | Public introduction, two /app entry links, three capability descriptions, Help and footer. Separate header from information pages. |
| /help, /contact | A/help/page.tsx, A/contact/page.tsx | Instructions, FAQ, support email and manual request guidance. No submission service. |
| /privacy, /terms | A/privacy/page.tsx, A/terms/page.tsx | Published notice and terms. All four use `src/components/site/public-info.tsx` (PublicInfo, InfoSection, SupportEmail) and `site-footer.tsx` in the same directory. |
| /login, /signup | next.config.ts, A/login/page.tsx, A/signup/page.tsx | Redirects to /app. No standalone production credential forms here. |
| /onboarding/student, /onboarding/subjects | A/onboarding/student/page.tsx, A/onboarding/subjects/page.tsx | Redirects to /app. Entry state depends on verified user, profile and active semester. |
| /app entry | W/page.tsx, W/entry.css, W/actions.ts | Google entry or unavailable message for hosted policy. Local email modes include sign-in, register, recover and password. Alerts, notices and environment warnings are contextual. |
| /app setup | W/page.tsx, W/actions.ts, `src/lib/foundation-preview/input.ts` | Name form, approved semester selector, fixed subjects, mandatory grouped choices, explicit start, unavailable catalogue path. Follow approved data at runtime. |
| /app ready | W/student-dashboard.tsx, W/dashboard.css, `src/components/app/dashboard/dashboard-overview.tsx` | StudentDashboard verifies completeness of owned inputs before summarizing. DashboardWelcome and DashboardOverview render progress, schedule, priorities, subjects and archive links. |
| /app/attendance | W/attendance/page.tsx, mark-editor.tsx, attendance.css, actions.ts in that directory | Date, planned/manual drafts, confirmations, recorded history, correction/void, baselines, target comparisons, overlap warnings and audit trail. Invalid, future and archive cases restrict edits. |
| Insights within Attendance | W/attendance/risk-overview.tsx, attendance-insights.tsx, attendance-provenance.tsx | Ordered priorities and recommendations, calculation evidence. No dedicated route or existing stable Insights fragment. Risk and recommendations can both return null. |
| Subject scenarios | W/attendance/prediction.tsx, leave-planner.tsx, recovery-planner.tsx, goal-simulator.tsx | Per-subject numeric what-ifs in editable context. Leave takes missed counted units. A date-wise leave calendar remains a separate product requirement. |
| /app/timetable | W/timetable/page.tsx, weekly-editor.tsx, timetable.css, actions.ts in that directory | Recurring draft, optional timings, selected date, effective schedule, holiday, extra, cancellation and restore/remove. Archive view is read-only. |
| /app/subjects | W/subjects/page.tsx, subjects.css, actions.ts in that directory | Active/retired lists, target and count mode, eligible replacements, personal additions, history, suggestions and progression. |
| /app/settings | W/settings/page.tsx, settings.css, actions.ts in that directory | Account, password link, name, optional college/year, new-subject default and explicit save. Appearance is in the header. |
| Runtime edges | `src/proxy.ts`, `src/lib/foundation-preview/{refresh,config,server,lifecycle}.ts`, W/callback/route.ts | Native session refresh, origin/config checks and auth callback. Missing configuration yields a plain 503 before the shell. Old /foundation-preview, A/auth/callback/route.ts and A/api/v1/[...legacy]/route.ts are retired (410). |
| Fallbacks | W/error.tsx and Suspense in each W page | Busy main and status text while waiting. Inline failures/empty messages and retry links. Error boundary advises checking records before retrying, with reset and dashboard link. Framework 404. No custom loading, global error or not-found file in A. |

## Shared presentation

- `W/layout.tsx` imports workspace and dashboard CSS, renders the skip link, logo, Appearance, academic banner, children and SiteFooter. `W/workspace-nav.tsx` supplies WorkspaceNav and inline, decorative stroke icons within protected page content. Sign-out is separate on Home. Preserve the boundary that keeps student navigation out of entry and setup.
- `W/workspace.css` places a fixed five-item dock below 1024px, reserves safe-area padding and switches to a 16rem sidebar at 1024px with a sticky header. Watch 350/374px adjustments, 479/480px, landscape height ≤440px, 600px timetable/attendance/dashboard changes, 768px dashboard/settings/subjects grids and 1240px subject cards. The public home grid splits at Tailwind lg. Private pages often constrain content to max-w-3xl even at wide widths.
- `A/globals.css` loads Tailwind v4 with explicit source scanning and inline theme aliases. Later UI-01 declarations override earlier values. Effective light/dark canvas is #F7F9FE / #0B1120, surface #FFFFFF / #151F32, interactive indigo #4F46E5 / #A5B4FC, brand navy #182443 / #EEF2FF and on-brand #FFFFFF / #11152C. Keep identity constants separate. Existing body typography prefers Inter with system fallbacks. Inspect cascade and scoped native controls before migrating utilities.
- `W/theme-control.tsx` subscribes to local storage, a custom event and OS preference with useSyncExternalStore. The root script resolves `acadyra-theme` before content. Public pages lack this live control. Automatic logos combine picture sources with CSS selected by data-theme. Test explicit preference against the opposite OS.
- `src/components/brand/{acadyra-logo,brand-logo,brand-symbol}.tsx` wrap the approved SVGs. Full and compact lockups, optional tagline, dimensions, decorative alt, primary/inverse variants, 17 pinned files in `public/brand` and `public/icons`, and `public/manifest.webmanifest` already exist.
- `src/components/ui/{card,button,badge,page-header}.tsx` offer card sections, three button variants, five badge intents and action/breadcrumb slots. The shared button defaults to type button and min-h-10. The native workspace largely uses scoped forms, labels, fieldsets, selects, date/time inputs, progress and details/summary. Preserve explicit submit types and 44px target intent. No reusable modal was found.
- Avoid confusing `src/legacy-routes`, `src/components/auth` or the older `src/components/app` shell, navigation, page-loading, settings, attendance, subjects and timetable implementations with the live tree. The dashboard overview is a live exception. Restyling unused primitives alone will miss most pages.

## Integrity and release context

Native calculations live in `src/lib/foundation-preview`. Check attendance.ts, dashboard.ts, timetable.ts, risk-overview.ts, attendance-insights.ts and the planners against their tests. Preserve period/session units, India calendar dates, counted history, inclusive baseline cutoff, void exclusion, original late/excused treatment and pre-formatting target tests. Unmarked is unknown. Advisory plans never save outcomes. The [attendance contract](../../ATTENDANCE-LOGIC.md) includes proposals beyond the live implementation.

The dashboard parallelizes independent reads and checks pagination, duplicate IDs and completeness. The attendance page also loads audit history in batches. Keep those guards, Suspense and server-only reads. Prefer scoped CSS and existing server views. Avoid duplicating these queries for a tab, mounting a second editor, serializing audit details to a global client store or adding a chart runtime. These are review priorities, not measured private-page bottlenecks.

Reviewed [UI-01](../UI-01-design-system.md), [UI-02](../UI-02-responsive-navigation.md), [UI-03](../UI-03-premium-mobile-dashboard.md), [UI-11](../UI-11-regression-security-audit.md), [brand guidelines](../../branding/brand-guidelines.md), [brand release readiness](../../branding/release-readiness.md), [AI-01](../../operations/AI-01-attendance-accuracy.md), [release governance](../../operations/REM-01-release-governance.md) and [v1 release notes](../../releases/v1.0.0.md). Historical sign-offs do not certify this branch. Preserve the existing approval, release and protected-path checks. UXP-01 starts only after review and merge of UXP-00.
