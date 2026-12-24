# UX-FIX-06 — Hosted navigation latency

## Read-only observations

- Develop baseline: e0e5e43afa6b1e071debc152d009a24910f6118e.
- Latest observed production deployment: main commit 1a00a8e646880e5508ddd7a76a3791b7fc2075ac.
- Vercel project default function region: iad1 (Washington, D.C.).
- Connected ACADYRA Supabase project region: ap-south-1 (Mumbai).
- Previous authenticated CI benchmark: 28/28 local navigation samples met 2 s; maximum 153 ms. This does not measure hosted latency.
- Production runtime log count query returned no groups in the queried 50-minute window; no authenticated trace or hosted timing was obtained.

## Candidate

Set the single Vercel function region to bom1 (Mumbai) using version-controlled vercel.json. Keep main-only automatic deployment policy unchanged. No live dashboard settings, application authentication, session verification, database, RLS, environment variables, or student data changes.

References:
- https://vercel.com/docs/functions/configuring-functions/region
- https://vercel.com/docs/regions
- https://vercel.com/docs/functions/limitations

## Release and verification

1. Review candidate and CI on develop. Review main/develop comparison and merge conflicts before a separate release PR targeting main; do not force-push either branch.
2. Before releasing, record authenticated hosted baseline using a permitted synthetic/test account. Measure first and repeat visits to all seven workspace pages, profile/attendance saves and redirects, on mobile and desktop. Record click-to-ready timings, response region and request counts only; do not collect session secrets or private payloads.
3. Release via the existing reviewed main-only process when explicitly approved. Verify the new production deployment commit, effective function region and successful login, refresh, logout, cross-account isolation, data freshness and archive navigation. A repository configuration change alone is not proof that deployed functions moved.
4. Repeat the same hosted benchmark. Aim for under 2 s initial transitions and under 500 ms repeated transitions; do not claim improvement without measurements. Inspect authenticated traces for auth/database/render/transport time if delays remain.
5. If regression occurs, use the existing reviewed production rollback procedure. Reverting the regional setting and releasing a reviewed commit restores the previous configured region; account for the actual prior dashboard settings.

No production deployment or settings update is performed by this candidate. No hosted latency improvement has been measured. Geographic mismatch is a plausible contributor, not a proven sole cause.
