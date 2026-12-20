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
<BrandLogo alt="ACADYRA" variant="auto" width={240} height={64} />
<BrandSymbol alt="" variant="inverse" width={48} height={48} />
```

Decorative marks must use `alt=""`; meaningful marks need a concise alternative. Keep a minimum displayed height of 24px for the full logo and 20px for the symbol; retain clear space and never stretch or edit the artwork.

The alternative icon remains archived at `archive/originals/alternative-icon.webp` in the source kit and is not active runtime branding. Source and copied asset checksums are recorded in the BRAND-01B implementation review; copied files must remain byte-identical.

BRAND-01C may apply these components across existing application surfaces. BRAND-01D may activate favicon, manifest, PWA, and metadata integration. Those changes are intentionally excluded here.
