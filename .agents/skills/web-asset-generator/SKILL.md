---
name: web-asset-generator
description: "Generates and wires complete web & PWA brand assets from a single source mark: SVG/PNG favicons, Apple Touch Icon (180x180), PWA manifest icons (192x192, 512x512 maskable), and Open Graph / Twitter social preview cards (1200x630), plus exact HTML <head> and site.webmanifest tags."
---

# Web Asset & Social Preview Generator

Standardize favicons, app icons, PWA manifests, and Open Graph (OG) cards for web and Capacitor/Expo sites so every deployed URL looks sharp in browsers, iOS/Android home screens, WhatsApp, X, and LinkedIn previews.

## Required Asset Matrix

| Asset | Dimensions | Format | Purpose |
| :--- | :--- | :--- | :--- |
| `favicon.svg` | vector (square) | SVG | Modern browsers (crisp at any DPI) |
| `favicon-32x32.png` / `favicon.ico` | 32x32 (+16,48) | PNG/ICO | Legacy browsers & bookmarks |
| `apple-touch-icon.png` | 180x180 | PNG (opaque bg) | iOS home screen (no transparent corners!) |
| `icon-192.png` & `icon-512.png` | 192x192, 512x512 | PNG | Android / PWA `site.webmanifest` |
| `og-image.png` | 1200x630 | PNG/JPG (<1MB) | Open Graph & Twitter large summary card |

## Workflow

1. **Locate Existing Brand Source:** Check `public/`, `assets/`, `src/assets/`, or `design-src/` for an existing logo/SVG. Never invent an off-brand color palette if one already exists in CSS tokens.
2. **Generate Programmatically:**
   - If Node + `sharp` is available, resize/composite from the master SVG/PNG cleanly.
   - If Python + `Pillow` is available, generate raster sizes & OG cards deterministically.
   - For rich OG cards (1200x630), render a dedicated crisp HTML/CSS card or crisp SVG-to-PNG with ≥60px safe margins and high-contrast headline + subhead + logo (legible at thumbnail size).
3. **Wire HTML `<head>` Tags:**
   - `<link rel="icon" href="/favicon.svg" type="image/svg+xml" />`
   - `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`
   - `<link rel="manifest" href="/site.webmanifest" />`
   - `og:title`, `og:description`, `og:type`, `og:url`, `og:image` (absolute HTTPS URL!), `og:image:width="1200"`, `og:image:height="630"`, `twitter:card="summary_large_image"`.
4. **Verify Before Finishing:**
   - Confirm every referenced file exists in the built `dist/` or `public/` output.
   - Confirm `og:image` is `< 1 MB` and uses an absolute URL (relative paths break WhatsApp/LinkedIn/X scrapers).
