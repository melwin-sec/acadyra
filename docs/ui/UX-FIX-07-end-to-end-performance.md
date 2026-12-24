# UX-FIX-07 — End-to-end navigation and entry performance

Baseline: de2719b717177a2f3c741811337fe26730dcac51. Previous hosted region correction is deployed and user reports improved workspace switching.

## Source audit
- Landing, Help, Contact, Privacy and Terms render static content with no Supabase reads in their page bodies. Preserve static rendering and default public link prefetch.
- Primary public entry CTAs use Next partial shell prefetch; secondary footer and Help deep links to private routes no longer automatically warm each destination.
- Email sign-in/register/recovery/password links used native anchors. Convert them to Next Link with no speculative private prefetch; existing hosted Google-only policy and actions remain unchanged.
- Home previously waited for attendance, timetable, exception, archive and baseline queries before returning the verified navigation and welcome. Stream the summary under a nested boundary after existing verified user/profile/active semester checks. The actual summary queries, calculations, caps and failures are unchanged.
- Attendance, Insights, Subjects, Timetable, Settings and Profile remain request-scoped and previously measured locally. No speculative auth/cache rewrites. Aliases and OAuth callbacks keep existing redirects; external provider latency cannot be removed by UI changes.

## Coverage
Extend disposable production-build Chromium smoke to time public footer navigation, landing to signed-out entry, local email mode changes, landing to authenticated dashboard, and settings to Help at mobile and desktop widths. Retain 28 workspace samples and ensure Home samples wait for the actual attendance summary, not just the earlier heading. Existing 2 s reporting target and 10 s coarse local ceiling remain. Logs contain fixed labels and timing only.

## Limits
Source audit is not a measurement of every API request or hosted route. No production browser trace available; no promise of hosted speed. No application authentication, database, RLS, mutation, deployment or regional config changes. Verify new CI logs and then test the released landing-to-workspace experience on real devices. Google OAuth itself is not benchmarked in local email fixture. 
