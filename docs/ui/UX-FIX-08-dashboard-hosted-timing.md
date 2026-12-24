# UX-FIX-08 — Dashboard critical path and hosted timing

Baseline: c761baa7e94f54e83f5d236b366dd4a9590932f5. UX-FIX-07 local CI measured all 52 operations within 2s, but full Home readiness was 855–867 ms. Those measurements include Playwright waiting and are not a database trace.

## Changes
- Embed the optional baseline in the existing owner/semester-scoped active subject query via the composite foreign key. The existing unique subject constraint allows at most one baseline. Left embedding preserves subjects without a baseline. Validate relationship shape, ownership by subject ID, cardinality and totals before using the unchanged attendance engine.
- Use first-page exact count followed by at most four parallel deterministic ranges for larger histories. Preserve 500-row ranges, 20,000 cap, stable ID order, same owner and semester filters, duplicate and count/truncation rejection. No caching or schema/auth/RLS changes. This is not a transactional snapshot; existing concurrent-write limitations remain.
- Add regression tests and run existing disposable native browser flow with real Supabase. No measured speedup is claimed until CI and hosted timings exist.

## Real hosted benchmark
The previously released code was still at main 371ecc4 during inspection. First run on the current hosted version, then after reviewed release run the same test on a permitted existing test account. It uses actual acadyra.vercel.app, not local Supabase. From repo root on a workstation:

```powershell
py -m pip install playwright==1.65.3
py -m playwright install chromium
py scripts/hosted-navigation-benchmark.py --authorized-test-account
```

Use `--channel chrome` or `--channel msedge` if installed and Google permits that browser. Complete account selection and MFA manually. The script does not enter credentials, create accounts, save academic records, persist browser state, or upload traces. It only measures fixed labels and durations locally. Google may reject automated-browser contexts; in that case use your ordinary browser and manually time the same steps. Use a fully onboarded authorized test account. Do not share credentials, callback URLs, or traces.

The OAuth total includes human interaction. The request-to-request provider interval is not Google server latency. Callback request to visible full dashboard includes code exchange, app verification, data reads, and rendering. Shell and full Home readiness are distinct. Two viewports and repeat visits are covered but not real device throttling or a true cold server. The script is not a production CI job.

## Acceptance
Verify candidate typecheck, build, local native browser, embedded baseline tests and full dashboard measurements. After separate main release, collect hosted timings and verify account isolation, data freshness, expiry, archive and sign-out. Targets: initial/full Home <=2s, repeat navigation <=500ms where practical, no blank transitions. OAuth stages should be reviewed separately; no provider speed guarantee. Production is not changed by this PR.
