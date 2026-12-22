# UXP-10 · Premium settings and profile

**Branch:** `feat/ux-10-settings`
**Base:** `fa58fd8afd45bb115d17a2cb7394ffd7f7d602de`
**Status:** merged in [PR #145](https://github.com/melwin-sec/acadyra/pull/145) at `f88e956251951b09c9f31cea08ecc50a0ac1f540`. All six checks independently verified successful on final head `7ef0f71395b5e9b2f855c3e8a87bd0aefebdfc68`.

## Presentation and decisions

Use the committed design rationale and UXP semantic tokens to distinguish account identity, appearance, editable student profile and academic defaults. The existing single header appearance control remains authoritative; Settings links to it rather than creating a duplicate. Profile and default target use the existing combined save form, with pending feedback via useFormStatus. The existing Change password link is shown only when the same emailAuthEnabled(previewConfig(process.env)) predicate used by the entry route permits that flow; otherwise explain unavailability. No authentication policy or session action changes. Existing navigation sign-out stays in place. Do not add photos, notifications, accent settings or unsupported account features.

## Preservation

Profile query, saveSettings, validation, exact target precision, existing subject targets, field names, redirects, browser storage and theme subscription remain unchanged. ThemeControl receives only a stable fragment ID. No extra network requests or writes. Added SSR button/theme and source-contract tests. No schema, dependency, authentication action, infrastructure or CI changes.

## Evidence limits

Windows reference kit and installed Next.js documentation are not accessible here; committed reference analysis is the fallback. Local npm, build, authenticated browser, keyboard, axe, zoom, real devices, screenshots, screen readers and performance measurements are unavailable. CI must verify the final head and human review remains mandatory. No deployment or merge; stop before UXP-11.
