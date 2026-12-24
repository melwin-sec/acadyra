# UI/UX Fix 02 — Black, white and violet palette

Black-first canvas (#000000), neutral dark surfaces (#141414, #202020), white primary text, neutral secondary text and existing ACADYRA violet accent (#B6A1FF in dark / #5832C1 in light). Violet-filled dark buttons use black foreground for contrast. Legacy CSS roles resolve to the shared UX tokens, including status roles. Status text, controls, ARIA semantics, existing meaning and forced-colors remain intact; warning/error badge border styles distinguish them without relying on hue.

New or invalid local preferences default to dark; explicit saved Light, Dark and System options continue to work. Optional light mode uses neutral white/light surfaces, black text and violet. Browser/installed app metadata uses black. Approved brand image/icon assets are byte-for-byte preserved, including their original artwork colors; this is an in-app palette update, not an artwork redesign. No UI geometry, data queries, auth, calculations, RLS, migrations, CI config or deployment changes.

Verification: existing contrast matrix updated to check new actual token values and status fills; source tests cover default appearance and neutral/violet palette. Existing native browser smoke covers both themes, landing layout, student flows and isolation. Review candidate CI and visual contrast across real devices before release.
