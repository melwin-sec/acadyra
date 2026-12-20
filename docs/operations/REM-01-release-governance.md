# REM-01 release governance

Node 22 is the currently tested runtime in both CI workflows. Use Node 22 locally and request owner approval to align Vercel's observed 26.x setting to 22.x after verifying platform support and a non-production build. Do not change hosted settings as part of this PR.

The historical UI workflow compared against a pre-UI SHA with AI-01 exceptions. The failed push run 50483466203 has zero jobs, so its exact initialization failure is not established. UI-only branches (feat/ui-*, feat/ux-*, feat/rem-08-*, feat/rem-09-*) now compare protected paths against the current PR base and fail on differences. Manual runs require an explicit reviewed ancestor SHA. Mixed/backend PRs and develop-to-main releases use normal CI and SQL verification; review their complete diff. Do not use a non-UI branch to evade an agreed UI-only scope.

Owner action after successful PR checks: configure main ruleset 28954504 to require Quality and build, PostgreSQL invariants and catalogue, Dependency and secret checks, schema, Native local Supabase and types, and preservation. Confirm exact check names and GitHub Actions source from the PR before enforcing. Require up-to-date branches; consider equivalent develop protection. Keep pull request, deletion and force-push restrictions. No production deployment or hosted configuration change is authorized by this PR.

Foundation SQL now runs on every matching target PR to avoid path-filtered required checks remaining pending. This increases CI usage deliberately. All existing SQL and security steps remain intact.

Release only after reviewing source-tree differences, verifying isolated environments and recovery, and completing acceptance gates. A green CI run is not production certification.
