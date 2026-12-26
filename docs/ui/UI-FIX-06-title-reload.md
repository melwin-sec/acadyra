# UI/UX Fix 06 — Acadyra title and reload

All browser document titles inherit the root title Acadyra (only A capital); remove route-specific public page title overrides while retaining page headings and descriptive metadata. Application name, manifest name/short_name, Apple title and sharing title use Acadyra. Original approved favicon, home-screen icons, logo artwork, manifest id, start URL, scope and standalone mode remain intact.

A shared 44px Reload page icon button in the public and workspace headers performs a native document reload of the current URL. It does not sign out, clear data, navigate to another page, bypass the browser's unsaved-change handling, or trigger automatically. The landing's overscroll suppression remains, so OS-native pull-to-refresh is not promised; the button provides a reliable user-initiated alternative in supported web/installed windows. Keep existing profile/settings visibility rules and five primary destinations. Header may wrap naturally on extremely narrow or enlarged layouts.

## Protected UI baseline for future development

Preserve previous UI fixes: black/white/violet palette, minimal logo/hero/preview/footer, left-aligned mobile headline, four academic rows, icon-only mobile footer links and 44px targets, single-screen normal-scale landing, safe-area/visible-height synchronization, cached-route cleanup, landing-only touch gesture control, accessibility scroll fallback, normal other-route scrolling, Acadyra exact title, approved icons, explicit reload, existing navigation and session behaviour. Extend the title/viewport/reload regression coverage for any future routes; do not weaken the assertions to accommodate unrelated features. Changes to these user-approved behaviours require explicit review.

Verification: existing identity hashes, new exact metadata/manifest assertions, real public and workspace title/visible-control checks across navigation, actual document reload in touch-mobile emulation and signed-in dashboard, and all previous responsive checks. Browser/device confirmation pending; installed shortcut labels may require OS refresh/reinstallation. No backend, database, auth or production changes.

## CI follow-up
The original unit run had 496 passes, two skips and one failure in the existing accessibility hidden-rule allowlist. Instead of changing that allowlist, separate the always-available reload button from the account shortcut container and restore its original display:none / navigation-only flex rules. A new structural regression check preserves this separation and wrapping. No previous assertions are removed. Replacement CI and installed-device checks are required.
