---
trigger: glob
globs: "src/**/*.{astro,tsx,ts,css}"
description: "Strict lazy-loading, viewport-conditional loading (client:media, link media), sharded zero-fetch-on-boot data, image optimization, canvas/Wasm budgets, content-visibility, and font subsetting rules for Astro + Tailwind CSS v4."
---

# Performance & Full Lazy-Loading Strategy (Strict)

Follow these rules whenever creating or editing UI components, layouts, static data endpoints, media, or stylesheets in `src/`. Optimize for instant First Contentful Paint (FCP), `LCP <= 2.5s`, `INP <= 200ms`, and `CLS <= 0.1` on both mobile (`360px`) and desktop (`1280px+`).

## 1. Viewport-Conditional & Idle-Deferred JavaScript (`client:media`, `client:visible`, Dynamic `import()`)

- **Zero-JS Default:** Prefer pure semantic HTML + CSS (`<details>`, `<a href>`, CSS Grid/Flexbox) over JavaScript components.
- **NEVER use `client:load`** unless strictly required for immediate above-the-fold interactivity.
- **Viewport-Specific Islands (`client:media`):**
  - Mobile-only interactive islands MUST use `client:media="(max-width: 767px)"` (0 bytes downloaded on desktop; automatically fetches and hydrates if a desktop window narrows to `<= 767px`).
  - Desktop-only interactive islands MUST use `client:media="(min-width: 768px)"` (0 bytes downloaded on mobile).
- **Below-the-Fold Islands:** MUST use `client:visible` so JS downloads and hydrates only when scrolled near the viewport.
- **Low-Priority Above-the-Fold Islands & Ambient Effects:**
  - Use `client:idle` for React islands, or defer vanilla Astro scripts via `requestIdleCallback` (e.g., `ParticleBackground.astro`).
  - Split route-only heavy logic behind dynamic `import()` on idle (e.g., `LandingPortrait.astro` dynamically imports `portrait-disintegrator.ts` only on `/` and `/[locale]/` so non-landing routes download `0 bytes` of disintegration code).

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

## 4. Responsive Images, Modal Media & `<Picture />`

- **Above-the-Fold LCP Hero Image ONLY:**
  - Set `loading="eager"`, `fetchpriority="high"`, and `decoding="sync"`.
  - **NEVER** lazy-load the LCP hero image.
  - Reserve exact box dimensions (`width`/`height`) so animated fade-outs (such as `<LandingPortrait />` cross-fading to `opacity: 0`) cause `CLS = 0`.
- **All Below-the-Fold Images:**
  - Set `loading="lazy"` and `decoding="async"`.
- **On-Demand Modal Media (`<dialog>`):**
  - Never preload or embed modal images during initial page load. Assign `src` only when the user opens the modal (e.g., clicking an interactive particle in `ParticleContentModal.astro`), and clear it with `removeAttribute("src")` on dialog close.
  - Always resolve synced social/project media to build-time optimized local WebP/AVIF assets via `astro:assets` `getImage()` with a single `withBase()` prefix—never hotlink expiring third-party CDN URLs.
- **Responsive Sizing (Mandatory):**
  - Always use Astro's `<Picture />` with `formats={['avif', 'webp']}`, responsive `widths={[360, 640, 1024]}`, accurate `sizes`, and explicit `width`/`height` attributes (`CLS = 0`) so mobile devices never download desktop-resolution images.
- **Embeds & Iframes:**
  - Never place third-party iframes/embeds above the fold.
  - Always add `loading="lazy"` or wrap in a click-to-load static facade.

## 5. Sharded Static Data, Zero-Fetch Boot & Canvas/Wasm Budgets

- **NEVER Inline Large Content Manifests in HTML:**
  - Do **not** embed `<script type="application/json">` content manifests into layouts or shared components (duplicating JSON across 700+ SSG pages bloats every HTML payload and slows Astro builds).
- **Sharded Static JSON Endpoints ($O(1)$ Scaling to 5,000+ Items):**
  - Serve large dynamic datasets (such as Notes, Projects, Social, Blog, and Site Pages for the particle system) from compact, prerendered static endpoints (`src/pages/particles/[locale]/meta.json.ts` and `[domain]/[shard].json.ts`, `PARTICLE_SHARD_SIZE = 100`).
  - Cache build-time data assembly in memory per build/locale (`getNotesGraph()`, `getLocaleParticleDecks()`) so static routes and JSON shards share one pass with zero repeated disk reads or image transforms.
- **Zero-Fetch-on-Boot & Reading-Route Protection:**
  - Fetch `0 KB` of particle content JSON on initial page load and on `"ambient-only"` reading routes (`/notes`, `/notes/*`, `/blog`, `/blog/*`, `/projects/*`, across all locales).
  - Load `meta.json` and one random shard lazily on first user interaction (`domain-loader.ts`) with in-flight promise deduplication and sticky bind-once caching.
- **Canvas 2D & Wasm 60 FPS Guardrails (`src/features/particles/`):**
  - Keep a single persistent `ParticlesEngine` / `WasmKernel` / `<canvas>` (`transition:persist="particles-bg"`) and never raise `max_dpr` above `2`.
  - Pre-allocate `WasmKernel` capacity at startup up to viewport ceilings (`200` mobile `< 640px`, `400` desktop `>= 1280px`) to prevent mid-animation linear memory grows.
  - Keep `drawFrame()` zero-GC (reuse scratch buffers across frames, batch discrete session OKLCH fills via `drawBatchedMultiColorCircles()`, and never call `getBoundingClientRect()` inside the rAF loop).
  - Pre-sample portrait pixels during `requestIdleCallback` (guarded by `img.complete` / `img.decode()`), and immediately release temporary offscreen canvases (`offscreen.width = 0; offscreen.height = 0`).

## 6. Fonts (`src/styles/fonts.css`)

- Preload **only** the primary above-the-fold Latin WOFF2 font if needed; always set `font-display: swap`.
- Scope non-Latin script fonts (Devanagari `:lang(hi)` and any future non-Latin locale) using `unicode-range` in `@font-face` or system font stacks so English/Latin pages download **0 bytes** of non-Latin font files.

## 7. Verification Checklist (Playwright & Lighthouse)

When testing changes with `vp exec playwright test` (`vp run test:e2e`) and `vp run test:lighthouse`:

- Confirm desktop-only JS chunks are **not** requested on `360×800` mobile loads.
- Confirm mobile-only JS chunks are **not** requested on `1280×800` desktop loads, and dynamically load when resized to `360×800`.
- Confirm **zero** inline content manifests (`#particle-content-manifest` absent) exist in built HTML.
- Confirm **zero** `/particles/*.json` requests fire on initial load of `/` or on reading routes (`/notes`, `/projects/<slug>`), and that interacting with a particle lazily fetches `meta.json` + one shard.
- Confirm exactly one `canvas.particles-js-canvas-el` persists across navigations with zero duplicate engines.
- Confirm all below-the-fold `<img>` elements have `loading="lazy"` and `width`/`height`, while the LCP hero image has `loading="eager"` and `fetchpriority="high"`.
- Confirm mobile Lighthouse scores remain `Performance >= 0.90` and `CLS <= 0.1`.
