# PERF-03 — Final responsiveness verification candidate

Baseline develop 695b492078c892aca4354cbaca5961a825161831. Production main fb610a76d75d167318b709031fb1462b363a02f6 remains untouched.

## Evidence before changes

- PERF-02 post-merge native run 53268478692 job 164963326753: 28/28 workspace navigation samples within the existing 2 s local target, maximum 241 ms, no document reloads; mobile initial Attendance 135 ms, repeat 74 ms. Profile save 164 ms, period timings 206 ms, date switching 154 ms, extra class 32 ms. The signed-in mobile landing-to-dashboard sample was 851 ms. CI measurements vary and are not production latency.
- Quality job 164963326301: 656 passing tests, two legacy skips; Next.js 16.5.3 Turbopack compile 4.2 s. Build logs list route types, not per-route browser JS transfer sizes or hydration duration. No confirmed bundle regression established.
- Header displays a 28px face but requests the same 512px normalized JPEG as the editor. It uses no-store owner-scoped fetch; storage checks, read-time decoding, admission and account-change cleanup must remain.
- Saves verify ownership, perform the write, invalidate the workspace layout and redirect to authoritative data. Do not remove layout invalidation or fake success without proof of equivalent freshness.

## Confirmed optimization

Select a fixed 112px JPEG rendition for the header only (4x CSS density). Same private GET, same verified-owner storage key, same bounded decode and metadata stripping; no new storage object or URL capable of selecting another account. Full profile/editor remains 512px. POST/DELETE unchanged; no caching or new dependencies. Raw storage download still occurs. Pixel count for the response falls from 262144 to 12544 (95.2% fewer pixels); transfer savings depend on image content. Browser fixture logs actual full and shortcut bytes without logging the image.

## Verification added

- Unit coverage: smaller sanitized JPEG, invalid bytes, exact endpoint selection, missing/changed owner, unchanged full rendition, no storage mutation, private response headers.
- Existing browser smoke asserts the saved thumbnail against the authenticated response, natural size, existing icon geometry, violet colours, separate student, refresh and removal. Normal navigation keeps prior benchmarks and adds photo request counts.
- New isolated localhost CDP profile: 120 ms configured latency, 1.6 Mbps down / 0.75 Mbps up, browser cache disabled for reload; record mount-triggered avatar request readiness proxy, same-origin observed script transfer/encoded bytes and six consecutive client route samples. Restore CDP conditions and viewport. Report a 30 s coarse constrained regression ceiling, not a proposed hosted SLA. No server cold-start, exact hydration duration, production device timing or real network speed claim. Existing normal CI budgets remain unchanged.

Full application CI and actual measurements pending. No hosted mutation, auth/RLS changes, database migration, dependency changes or deletion activation. No main merge or deployment.
