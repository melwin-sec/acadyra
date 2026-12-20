# BRAND-01E — Release readiness

Source audit baseline: 7a3491bd3f4e9684c282ca4a51d94f3d96e70904.

## Evidence
- All 17 runtime artwork Git blob identities match BRAND-01B.
- Public landing and footer use AcadyraLogo; native workspace header and desktop navigation use BrandLogo.
- Brand components reserve default dimensions, expose accessible alternatives and support explicit and automatic theme variants.
- Responsive CSS constrains image width; workspace header has narrow-screen rules.
- Root metadata links approved public ICO/SVG, Apple icon, manifest and social image. No app-directory ICO decoder regression.
- Existing digital identity tests verify manifest and PNG dimensions. Asset integrity regression now pins approved bytes.
- No runtime, backend or infrastructure changes in this audit PR.

## Manual release gates (not executed)
- At 320, 375, 390, 768, 1024 and 1440 CSS pixels inspect landing, sign-in, onboarding, dashboard, attendance, timetable, subjects, settings, loading and error states using a disposable test account.
- Check no horizontal overflow, clipping, distorted marks, layout shifts or overlapping navigation; verify keyboard focus and accessible names.
- Switch light/dark/system, including explicit theme opposite OS preference; reload and inspect logo contrast and network requests.
- Inspect rendered metadata and HTTP responses for all linked assets; verify social preview, Android and iOS home-screen icon cropping and supported installation behavior.
- Measure layout stability and loading performance on mobile; no measured performance claim is made.
- Record browser/device, viewport, evidence and result. Do not mark visual acceptance complete until these checks pass.

CI must pass before merge. No deployment is authorized by this audit. Browser acceptance remains a release gate.
