---
trigger: glob
globs: "src/**/*.{astro,tsx,ts,css}"
description: "Strict lazy-loading, viewport-conditional loading (client:media, link media), image optimization, content-visibility, and font subsetting rules for Astro + Tailwind CSS v4."
---

# Performance & Full Lazy-Loading Strategy (Strict)

Follow these rules whenever creating or editing UI components, layouts, media, or stylesheets in `src/`. Optimize for instant First Contentful Paint (FCP), `LCP <= 2.5s`, `INP <= 200ms`, and `CLS <= 0.1` on both mobile (`360px`) and desktop (`1280px+`).

## 1. Viewport-Conditional JavaScript (`client:media` & `client:visible`)

- **Zero-JS Default:** Prefer pure semantic HTML + CSS (`<details>`, `<a href>`, CSS Grid/Flexbox) over JavaScript components.
- **NEVER use `client:load`** unless strictly required for immediate above-the-fold interactivity.
- **Viewport-Specific Islands (`client:media`):**
  - Mobile-only interactive islands MUST use `client:media="(max-width: 767px)"` (0 bytes downloaded on desktop; automatically fetches and hydrates if a desktop window narrows to `<= 767px`).
  - Desktop-only interactive islands MUST use `client:media="(min-width: 768px)"` (0 bytes downloaded on mobile).
- **Below-the-Fold Islands:** MUST use `client:visible` so JS downloads and hydrates only when scrolled near the viewport.
- **Low-Priority Above-the-Fold Islands:** Use `client:idle` so hydration waits until the main thread is free.

```astro
<!-- Mobile-only interactive drawer: 0 JS on desktop until narrowed -->
<MobileNavDrawer client:media="(max-width: 767px)" />

<!-- Desktop-only interactive TOC: 0 JS on mobile -->
<DesktopTableOfContents client:media="(min-width: 768px)" />

<!-- Below-the-fold interactive widget: loads only on scroll -->
<ProjectFilter client:visible />
```

## 2. CSS Strategy (Keep Tailwind Unified, Split Only Heavy Optional CSS)

- **NEVER split core Tailwind CSS v4** (`src/styles/global.css`, `fonts.css`, `colors.css`) into separate mobile/desktop files—Tailwind is mobile-first and desktop utilities inherit unprefixed base classes.
- **Heavy Viewport-Only Custom CSS:** If adding standalone, heavy non-Tailwind stylesheets (e.g., complex desktop visual effects or mobile-only drawer animations), load them with native HTML `media` attributes so non-matching styles are **non-render-blocking**:
  ```html
  <link rel="stylesheet" href="/styles/desktop-effects.css" media="(min-width: 768px)" />
  <link rel="stylesheet" href="/styles/mobile-sheet.css" media="(max-width: 767px)" />
  ```
- **NEVER inject layout `<link rel="stylesheet">` via JS `matchMedia`** (causes FOUC on resize and breaks when JS is disabled).

## 3. Off-Screen Rendering (`content-visibility: auto`)

- Apply CSS `content-visibility: auto` with an estimated `contain-intrinsic-size` on heavy below-the-fold sections (project grids, blog/note lists, footer) so the browser skips off-screen layout and paint work until scrolled:
  ```css
  .lazy-section {
    content-visibility: auto;
    contain-intrinsic-size: auto 500px;
  }
  ```
- **NEVER** apply `content-visibility: auto` to above-the-fold hero sections or `<header>`.

## 4. Responsive Images & Media (`<Picture />`)

- **Above-the-Fold LCP Hero Image ONLY:**
  - Set `loading="eager"`, `fetchpriority="high"`, and `decoding="sync"`.
  - **NEVER** lazy-load the LCP hero image.
- **All Below-the-Fold Images:**
  - Set `loading="lazy"` and `decoding="async"`.
- **Responsive Sizing (Mandatory):**
  - Always use Astro's `<Picture />` with `formats={['avif', 'webp']}`, responsive `widths={[360, 640, 1024]}`, accurate `sizes`, and explicit `width`/`height` attributes (`CLS = 0`) so mobile devices never download desktop-resolution images.
- **Embeds & Iframes:**
  - Never place third-party iframes/embeds above the fold.
  - Always add `loading="lazy"` or wrap in a click-to-load static facade.

## 5. Fonts (`src/styles/fonts.css`)

- Preload **only** the primary above-the-fold Latin WOFF2 font if needed; always set `font-display: swap`.
- Scope non-Latin script fonts (Devanagari `:lang(hi)`, Japanese `:lang(ja)`) using `unicode-range` in `@font-face` or system font stacks so English/Latin pages download **0 bytes** of CJK/Devanagari font files.

## 6. Verification Checklist (Playwright & Lighthouse)

When testing changes with `vp run test:e2e` and `vp run test:lighthouse`:

- Confirm desktop-only JS chunks are **not** requested on `360×800` mobile loads.
- Confirm mobile-only JS chunks are **not** requested on `1280×800` desktop loads, and dynamically load when resized to `360×800`.
- Confirm all below-the-fold `<img>` elements have `loading="lazy"` and `width`/`height`, while the LCP hero image has `loading="eager"` and `fetchpriority="high"`.
- Confirm mobile Lighthouse scores remain `Performance >= 0.90` and `CLS <= 0.1`.
