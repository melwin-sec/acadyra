# ACADYRA brand guidelines — BRAND-01B

## Identity

- Midnight Navy: `#0B1225` (`--identity-navy` / `--color-identity-navy`)
- Pure White: `#FFFFFF` (`--identity-white` / `--color-identity-white`)
- Tagline: **Beyond the Classroom.**

Identity tokens are immutable. Existing semantic, attendance, interactive, typography, spacing, motion, and theme tokens remain separate.

## Approved assets

The active inventory is under `public/brand/` and `public/icons/`: `logo-primary`, `logo-inverse`, `symbol-primary`, `symbol-inverse` (SVG and PNG), `app-icon.svg`, `app-icon-master.png`, `social-preview.png`, plus `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, and `icon-maskable-512.png`.

Use primary on light surfaces and inverse on dark/custom surfaces. `BrandLogo` and `BrandSymbol` use the exact SVG artwork, preserve intrinsic proportions, and support `variant="auto" | "primary" | "inverse"`.

```tsx
<BrandLogo alt="ACADYRA" variant="auto" width={194} height={40} />
<BrandSymbol alt="" variant="inverse" width={36} height={32} />
```

Decorative marks must use `alt=""`; meaningful marks need a concise alternative. Keep a minimum displayed height of 24px for the full logo and 20px for the symbol; retain clear space and never stretch or edit the artwork.

The alternative icon remains archived at `archive/originals/alternative-icon.webp` in the source kit and is not active runtime branding. Source and copied asset checksums are recorded in the BRAND-01B implementation review; copied files must remain byte-identical.

BRAND-01C and BRAND-01D are integrated. The approved asset inventory is pinned in asset-integrity.json using Git blob SHA-1 identities, verified against BRAND-01B. The regression test detects accidental asset changes.

## BRAND-01D — Digital identity

The root layout links the approved SVG favicon, Apple touch icon, web manifest and social preview. The approved ICO and SVG are served unchanged from public/icons via explicit metadata. Do not duplicate the ICO under src/app: Turbopack rejects its embedded non-RGBA PNG encoding during build. Social image URLs resolve against the documented public application origin, https://acadyra.vercel.app. The manifest launches the public landing page and declares separate standard and maskable icons. Browser chrome follows OS color preference; the existing in-app theme preference is unchanged. No service worker, offline caching or push notifications are added. Installation availability depends on browser/platform criteria; verify actual metadata, icon cropping and installation on supported devices during BRAND-01E.
