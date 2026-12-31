# AVT-03 — Optional private profile photo editor

AVT-01 and AVT-02 are merged and verified. This candidate adds an editor only
to the authenticated Profile route. The previous borderless header icons,
Profile-only Settings shortcut, onboarding, personal details and academic
facts remain unchanged. Hosted UI and API share one server-evaluated opt-in;
do not enable ACADYRA_AVATARS_ENABLED or promote to main before AVT-05.

## Experience and privacy

- No photo is required. The first initial remains the default/fallback.
- Choose JPEG, PNG or WebP (up to 12 MiB source; 24 MP decoded dimension cap).
  Other formats such as HEIC are not accepted in this phase.
- Browser decodes a local image, center crops to 512x512, flattens transparency,
  compresses to JPEG <=256 KiB and shows a preview before any upload. Local
  canvas captures a still image; the server retains independent decode and
  validation. This is not a freeform crop editor; original photo stays local.
- Save or cancel the preview. Change and confirmed removal are available for
  saved photos; failures do not claim success. Retry is available for load
  errors, and a new session requires reopening Profile.
- Private image bytes fetched using the same-origin API and rendered as a
  memory-only data URL, unoptimized (no Next image optimizer cache); never
  persisted in browser storage. Temporary source object URL revoked. Pending
  work is ignored after navigation, and bfcache restoration triggers recheck.
  Browser decoded memory is not cryptographically erased; further tab/session
  and performance testing is part of AVT-04.
- Optional expected-owner header detects stale editors after a cookie switch.
  The server compares it to the verified user before any profile or Storage
  access; the header never selects a path or grants permission. Existing
  direct API calls remain compatible. Storage RLS, CSRF, no-store and hosted
  flag remain intact. No Google photo import or new public URL.

## Verification

Added unit tests for the shared gate, crop, source limits, status mapping,
request contract and source presentation. Added API regression for owner
mismatch on all methods. Extended the existing disposable two-student browser
test with file selection, invalid type, preview/cancel with no upload,
responsive reflow, saved photo, reload, replacement, removal confirmation and
other student's fallback. All existing AVT-01/02 and browser checks retained.
No new dependencies, database schema, policy, bucket or hosted changes.
The connector session cannot run the Windows workspace or native test stack;
full CI and real device acceptance are required. AVT-04 audits stale session,
resource use, accessibility, error recovery and performance before AVT-05.
