# Roadmap

Each phase depends on acceptance of the prior relevant phase and product-owner prioritization.

1. **Engineering and CI foundation:** PR #4 reviewed and merged; three required jobs pass on the merge candidate and branch protection is verified.
2. **Core audit remediation:** triage `AUDIT.md`; resolve or explicitly accept each high-severity item with tests and owner.
3. **CSE attendance validation:** validate source, group/semester selections, registration, ownership, save/correction and history with local end-to-end tests and documented results.
4. **Department expansion:** for ECE, EEE, Civil and Mechanical separately, obtain sources, resolve alternatives, validate every supported semester and enable only tested combinations.
5. **Attendance intelligence:** approve calculation rules and privacy boundaries; test calculations and explain results against fixtures.
6. **Account management and privacy:** approve retention, export and deletion rules; verify authorization and operational handling end to end.
7. **UI/UX refinement:** test core workflows at mobile and desktop widths, keyboard navigation, errors and accessibility.
8. **Security and performance hardening:** threat model and remediate confirmed findings; measure query and load behavior under agreed targets.
9. **Production infrastructure:** approve hosting, secrets, backups, observability and recovery; test a release and migration plan in staging.
10. **End-to-end release validation:** execute approved regression, browser, security and recovery checks against a production-like environment.
11. **Production launch:** product owner approves release and migration; record deployment and rollback readiness.
12. **Continuous maintenance:** monitor incidents, dependency advisories, backups and source changes; assign ownership and review cadence.
