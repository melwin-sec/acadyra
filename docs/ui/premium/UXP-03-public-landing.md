# UXP-03 public landing and footer

The public landing page now uses a split hero, violet action hierarchy, a static schematic of the three existing capabilities and separate feature cards. A shared header and grouped footer unify all five public routes. The tagline sits outside the named home link, resolving the visible-label mismatch. Information pages use a bounded reading surface and consistent section spacing.

The implementation follows the approved landing reference using UXP-01 tokens, system fonts and existing logo assets. The schematic deliberately contains only capability names. All original feature descriptions, entry URLs, support links, legal text and attribution are retained. CSS Modules scope the changes to the public components. There are no new client components, dependencies, external assets or theme persistence changes.

Baseline is `4e9ae5cb9d310e6e10f6f8eca078e86aca86a794`, the UXP-02 merge from PR #131. The branch was `feat/ux-03-public`; implementation commit `6223f18bde11d062147261683a159df24dc8f449` was merged through PR [#132](https://github.com/melwin-sec/acadyra/pull/132), whose merge commit is `639939945aa9e644c5ee3063c1009fcc593cd70b`.

Verification used Node 22, the locked dependencies and the production build. Prisma schema validation, route type generation, TypeScript and production build passed. A fresh run of the default Vitest suite passed 386 tests in 62 files, with two existing guarded database integration skips. Three new SSR tests cover entry links, skip targets, visible logo naming and footer attribution. No discovery setting changed. Prisma printed a prerelease upgrade notice, with no upgrade performed.

Protected-source comparison against the baseline passed for `src/lib`, `src/app/api`, `supabase`, `prisma`, `database`, `data`, the authenticated workspace, proxy, dependency files and workflows. The four information-page source files and brand assets are unchanged.

Browser evidence is recorded below. Previous phase limitations remain open for authenticated UXP-02 fragment navigation, full workspace visual review, real devices and screen-reader testing. Automated public-route checks do not certify those flows or full WCAG compliance.

The loopback production server was reachable in this session. Chromium captured 70 baseline and 70 candidate screenshots across /, /help, /contact, /privacy and /terms at 320, 375, 390, 430, 768, 1024 and 1440px in light and dark. All images decoded, all original link destinations remained present, no horizontal overflow or page exceptions were observed, and sampled layout shifts were zero. Twenty axe scans at 320 and 1440px reported zero violations. Keyboard Tab and Enter moved the skip link to public-main in all 20 cases. CSS zoom at 200% and reduced-motion checks at 768px had no overflow and retained automatic scrolling. Forced-colour captures are available. This is CSS zoom emulation, with real browser zoom and assistive-technology sign-off still outstanding.

Evidence is outside Git in the local temporary acadyra-uxp03 directory, including before/after PNGs, JSON measurements and the harness. Screenshots taken after skip activation intentionally show the focused main outline. Desktop dark and phone light captures were visually inspected.

Observed median resource transfer bytes before → after were 165,023 → 164,570 for landing, 163,596 → 163,337 for Help, 163,596 → 168,205 for Contact and Privacy, and 169,481 → 168,205 for Terms. Median FCP milliseconds were respectively 236 → 308, 140 → 140, 96 → 120, 100 → 112 and 100 → 116. These are unthrottled viewport samples with shared cached resources and concurrent local checks, not controlled repeated cold-load benchmarks. They show no large transfer increase, but do not establish a performance improvement. Repeated cold-load timing, field performance, complete keyboard traversal and real-device review remain outstanding.

## Pull request and CI

PR #132 is open against `develop`. At implementation commit `6223f18bde11d062147261683a159df24dc8f449`, five required checks passed: quality/build, PostgreSQL invariants/catalogue, schema, native local Supabase/types, and UI preservation. The Dependency and secret checks job failed at `npm audit --audit-level=high`, reporting high-severity `GHSA-f763-mv98-7rv9` for `mysql2 <=3.24.6` as a transitive Prisma dependency. The audit output indicates that its suggested forced fix would downgrade Prisma to 6.19.3.

UXP-03 changed no dependency manifest or lockfile. The audit failure was unrelated to the presentation diff and was resolved in separate security PR [#133](https://github.com/melwin-sec/acadyra/pull/133), merged into `develop` as `2f117fe338b707f59c76ef91f456affb1008891f`. PR #132 was subsequently merged at `639939945aa9e644c5ee3063c1009fcc593cd70b`. The earlier CI snapshot above records the initial candidate state, not the final merge gate.
