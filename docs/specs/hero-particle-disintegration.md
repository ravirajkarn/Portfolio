# Feature Spec: `src/features/particles/` (Sharded Lazy Decks, Site-Wide Interactive Particles & Landing Portrait Disintegration)

> **Purpose:** Engineering specification for the `src/features/particles/` WebAssembly + Canvas 2D feature using the **Sharded Lazy Decks** architecture. Inherit all constraints from `AGENTS.md`, `.agents/rules/semantic-html.md`, and `.agents/rules/performance-lazy-loading.md`.
>
> **Core Architectural Rules:**
>
> 1. **Single Cohesive Feature:** Do **not** create a separate `src/features/hero-portrait/` feature. Keep all particle, deck-loading, palette, modal, and portrait-disintegration logic cohesive inside `src/features/particles/` (plus static Astro JSON endpoints under `src/pages/particles/`).
> 2. **Site-Wide vs. Landing Scope:** Unified domain-colored particles, weak-magnet hover with flick-to-escape, lazy content binding, and click-to-expand `<dialog>` reveals apply across **interactive pages** (persisted via `transition:persist="particles-bg"`), while reading routes suppress interactivity. Portrait hold (`9000ms`), disintegration burst, and photo-to-domain morphing apply **only on the landing page**.
> 3. **Zero Duplicate Engines & Zero Inline HTML Bloat:** Never create a second `ParticlesEngine`, `WasmKernel`, `<canvas>`, or `requestAnimationFrame` loop, and never serialize content manifests inline into HTML pages.

---

## 1. System Architecture Baseline (Ground Truth)

| File                                                                         | Role & Constraints to Preserve                                                                                                                                                                                                                                                                                                                                                                                       |
| :--------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/layouts/BaseLayout.astro`                                               | Mounts `<ParticleBackground />` before `#main-content` (`z-10`) and `<ParticleContentModal />` after `<footer>`; runs the pre-paint theme script (`html.dark`, `html[data-theme]`, `meta[name="theme-color"]`); resolves `particleInteraction?: "full" \| "ambient-only"` from locale-stripped `currentSlug`.                                                                                                        |
| `src/features/particles/ParticleBackground.astro`                            | Owns `#particles-bg` (`transition:persist="particles-bg"`, `pointer-events-none fixed inset-0 z-0 overflow-hidden`, `aria-hidden="true"`), defers boot via `requestIdleCallback`, spawns the unified interactive base field, syncs theme mutations via `MutationObserver`, handles `astro:after-swap`, and respects `prefers-reduced-motion`.                                                                        |
| `src/features/particles/engine.ts`                                           | Owns `<canvas class="particles-js-canvas-el">`, single `requestAnimationFrame` loop (`TARGET_FRAME_MS = 1000/60`, `MAX_DT_MS = 50`), clamped `transitionClockMs`, DPR scaling (`max_dpr: 2`), startup `WasmKernel` pre-allocation (`200` mobile / `400` desktop), weak-magnet & flick-to-escape hit-testing, zero-GC multi-color batching (`drawBatchedMultiColorCircles`), `hasGroup()`, and `getDomainSchedule()`. |
| `src/features/particles/particle.ts`                                         | Defines `ParticleRecord` (`domain`, `shadeIndex`, `interactive`, `boundLocale`, `magnetCooldownUntil`, burst/settle/morph state), `createParticleSlot()`, `createEmittedParticleSlot()`, `stepHoverHold()`, `releaseHoverHold()`, and `stepEmittedTransitions()`.                                                                                                                                                    |
| `src/features/particles/wasm-bridge.ts` & `wasm/particles.cpp`               | Freestanding C++20 Wasm physics + `64×64` spatial grid kernel with TypedArray SoA views (`x`, `y`, `vx`, `vy`, `radius`, `radiusBubble`, `opacity`, `opacityBubble`, `flags`, `params[44]`). All coordinates and pointer positions are in **canvas backing-store pixels (`0..canvasW`, `0..canvasH`)**.                                                                                                              |
| `src/features/particles/theme-palette.ts` & `session-palette.ts`             | `theme-palette.ts` maps `THEMES` / `DEFAULT_THEME_ID` to link/grab colors and opacities. `session-palette.ts` persists one session anchor hue (`portfolio-particle-hue` in `sessionStorage`), spaces domains evenly around the color wheel, generates 5 contrast-safe OKLCH shades per domain via `oklchToHex()`, and provides weighted domain slot schedules.                                                       |
| `src/features/particles/shards.ts` & `site-pages.ts`                         | Build-time sharded deck builder (`PARTICLE_SHARD_SIZE = 100`, pure `buildLocaleParticleDecks()` + cached `getLocaleParticleDecks(locale)`) and localized static page registry (`buildSitePageDeckItems(locale)`).                                                                                                                                                                                                    |
| `src/pages/particles/[locale]/meta.json.ts` & `[domain]/[shard].json.ts`     | Prerendered static Astro APIRoutes emitting compact JSON manifests (`/Portfolio/particles/<locale>/meta.json` and `/Portfolio/particles/<locale>/<domain>/<shard>.json`).                                                                                                                                                                                                                                            |
| `src/features/particles/domain-loader.ts`                                    | Zero-fetch-on-boot browser loader with in-flight promise deduplication, shuffled shard queues, Fisher-Yates item decks, sticky bind-once (`bindParticle()`), locale-change unbinding (`unbindRecordsOnLocaleChange()`), and offline/empty `fallbackHref` recovery.                                                                                                                                                   |
| `src/features/particles/ParticleContentModal.astro`                          | Mounts `#particle-hover-pill` and native `<dialog id="particle-content-dialog">` with lightweight `data-*` config attributes (zero inline content JSON), lazy hover-pill/modal binding, loading state for fast taps, and monotonic async request-ID race protection.                                                                                                                                                 |
| `src/features/particles/LandingPortrait.astro` & `portrait-disintegrator.ts` | Landing-only `<figure>` with eager `<Picture />` (`400ms` cross-fade), Replay `<button>`, synchronous `hasGroup("landing-portrait")` return-navigation guard, `9000ms` hold timer, idle offscreen pre-sampling with decode guard, live `getBoundingClientRect()` projection, and photo-to-domain morph emission.                                                                                                     |
| `src/features/particles/types.ts`, `defaults.ts`, `utils.ts`, `index.ts`     | Shared types (including pure shard/deck and interaction types), baseline defaults, helpers, and public singleton accessors (`getActiveParticleEngine`, `setActiveParticleEngine`, `onParticleEngineReady`).                                                                                                                                                                                                          |

_(Legacy `src/features/particles/content-manifest.ts` and inline `<script id="particle-content-manifest">` have been removed.)_

---

## 2. Scope Split: Site-Wide Behavior vs. Landing Page Only

### A. Site-Wide Behavior (Persistent Across Navigation)

Because `<ParticleBackground />` mounts in `src/layouts/BaseLayout.astro` with `transition:persist="particles-bg"`, the full-screen background particle field runs continuously across every route (`/`, `/about`, `/why-me`, `/projects`, `/projects/*`, `/blog`, `/blog/*`, `/notes`, `/notes/*`, and localized `/hi/...` routes):

1. **Unified Interactive Base Field (Zero Dead Filler):**
   - Replaces the legacy "ambient filler + separate `global-content` group" split with a unified base count anchored to viewport size: **~38 particles on mobile (`< 640px`)** and **~65 particles on desktop (`>= 1280px`)**, moving freely from frame 1.
   - Every base particle receives a balanced `{ domain, shadeIndex }` at spawn and `interactive: true`, starting **unbound** (`payload: undefined`) with `0 KB` of content JSON fetched on page load.
   - `syncBaseParticleCount()` / `densityAutoParticles()` maintains responsive base counts on resize without letting `value_area` inflate counts on ultrawide monitors and without pruning emitted groups (`groupId`).
2. **Session-Locked OKLCH Domain Color Families:**
   - One random anchor hue `H0` (`0–360°`) is generated once per session and persisted in `sessionStorage` (`portfolio-particle-hue`, with an in-memory fallback when storage is unavailable).
   - Active domains (`notes`, `projects`, `social`, `blog`, `pages`) are spaced evenly around the color wheel `(H0 + domainIndex * (360 / domainCount)) % 360` so no two domains collide within a session.
   - Each domain has **5 discrete shades** (`shadeIndex: 0..4`, `±10°` hue shift) constrained to readable OKLCH contrast bands converted via pure `oklchToHex()`:
     - **Light mode:** `L: 0.42–0.58`, `C: 0.12–0.16`
     - **Dark mode:** `L: 0.70–0.84`, `C: 0.11–0.15`
   - Toggling `html.dark` or `html[data-theme]` recalculates all domain-colored particles from the same session anchor `H0` at the new theme's lightness band.
3. **Weak Magnet Physics With Flick-to-Escape (Fine Pointer):**
   - Tracks EMA-smoothed pointer speed (`px/ms`) on `pointermove` (ignoring sub-`4ms` duplicate frames and resetting speed to `0` after `> 150ms` idle gaps or `pointerleave`).
   - **Calm Engagement:** Engages only when pointer speed `< 0.9 px/ms` (`MAGNET_ENGAGE_MAX_SPEED`) and an interactive particle is within `56px` CSS (`HOVER_HIT_RADIUS_CSS`, scaled by `pxRatio`). Applies gentle spring pull (`0.028`) and light damping (`0.84^dtScale`), smoothly interpolating `kernel.radiusBubble[idx]` and `kernel.opacityBubble[idx]`, drawing a theme-accent halo (`--color-accent`), and toggling `cursor: pointer`.
   - **Flick-to-Escape Release:** If pointer speed exceeds `1.4 px/ms` (`MAGNET_FLICK_SPEED`) OR distance exceeds `72px` CSS (`MAGNET_RELEASE_RADIUS_CSS`), releases hold immediately, stamps a `250ms` per-particle cooldown (`MAGNET_COOLDOWN_MS`), and restores natural `(baseVx, baseVy)` drift.
   - **Touch Safety:** Touch taps without prior `pointermove` hit-test and open the modal directly without being blocked by hover-speed thresholds.
4. **Two-Layer Reading-Area Suppression:**
   - **Page-Level (`BaseLayout.astro`):** Exposes `particleInteraction?: "full" | "ambient-only"`. Defaults to `"ambient-only"` on locale-stripped reading routes (`notes`, `notes/*`, `blog`, `blog/*`, `projects/*`, covering both `/...` and `/hi/...`) and `"full"` on `/`, `/about`, `/why-me`, and `/projects`. In `"ambient-only"` mode, hover magnet, hover pill, cursor changes, click modals, and all `/particles/*.json` network fetches are completely disabled (`0 KB` fetched).
   - **Zone-Level (`engine.ts`):** Even on `"full"` pages, hovering or clicking over `a, button, input, textarea, select, summary, label, article, .prose, pre, code, [contenteditable], [role="button"], dialog, [data-no-particle-magnet]` immediately suppresses and releases any active magnet hold.
5. **Lazy Hover Pill & Instant Click-to-Expand `<dialog>`:**
   - **Hover:** Approaching an unbound particle triggers `domainLoader.bindParticle(record, locale)`. Once resolved, `#particle-hover-pill` renders only if the same particle is still hovered (guarded by a monotonic token).
   - **Click / Tap:** Opens `<dialog id="particle-content-dialog">` immediately—populating directly if already bound, or displaying a clean localized domain loading state if clicked before the shard resolves, then filling in title, summary, tags, optional lazy `<img>`, and `withBase()`-validated CTA link (`isSafeHref`). Monotonic `dialogRequestId` ignores stale promises if the dialog is closed or another particle is clicked mid-fetch.
   - Background animation pauses while `<dialog>` is open (`setPaused(true)`) and resumes cleanly on `Escape`, backdrop click, close button (`>= 44×44px`), or `astro:before-swap`.

### B. Landing Page Only (`src/components/HomePageView.astro` via `/` & `/[locale]/`)

1. **Static Portrait Hold (`9000ms` Default) & Idle Pre-Sampling:**
   - Renders `<LandingPortrait />` with instant LCP and zero CLS (`CLS = 0`). Supports `?portraitHoldMs` query override and `data-hold-ms` attribute.
   - Pauses countdown whenever `document.hidden` (`visibilitychange`) or scrolled out of view (`IntersectionObserver`), and stays permanently static under `prefers-reduced-motion: reduce`.
   - Pre-samples `portrait.png` once during `requestIdleCallback` (guarded by `img.complete && img.naturalWidth > 0` / `img.decode()` / `load`, with on-trigger fallback) into cached normalized `(normX, normY)` offsets and sampled `(r, g, b)` colors, immediately zeroing the temporary offscreen canvas (`width = 0; height = 0`).
2. **Glitch-Free Disintegration Burst, Cross-Fade & Velocity Settling:**
   - On trigger, projects normalized samples through the **live** `portrait.getBoundingClientRect()` and `canvas.getBoundingClientRect()` so pre-burst scrolling never offsets spawn coordinates.
   - **No `revealAt` Mid-Air Drift:** Delayed burst particles (`delayMs > 0`) stay pinned at their exact spawn coordinates (`vx = 0, vy = 0`) until `transitionClockMs >= revealAt`, then activate burst velocity and fade in over `WAVE_FADE_MS` while clearing `revealAt` on completion to unlock weak-magnet hover/click.
   - **Zero-Blink Cross-Fade:** Portrait `<Picture />` transitions opacity to `0` smoothly over `400ms` (`duration-400` with a `90ms` synced delay offset, `pointer-events-none`) instead of snapping invisible on frame 0.
   - **Burst → Calm Drift Settling:** Each portrait particle spawns with a gentle outward burst `(vx, vy)` plus calm random drift target `(targetVx, targetVy)` (`[-0.5, 0.5]`), exponentially easing toward `(baseVx, baseVy)` over `1350ms` (driven by clamped `transitionClockMs`, pausing cleanly when modals open and yielding if grabbed by the weak magnet).
3. **Photo-to-Domain Color Morphing & Lazy Clickability:**
   - Every emitted portrait particle receives `interactive: true`, `payload: undefined`, and a balanced `(domain, shadeIndex)` from `session-palette.ts`.
   - Starts in its sampled `portrait.png` RGB color (`preserveColor: true`), holds briefly (`morphDelayMs: 150`), and smoothly morphs (`easeOutCubic` over `morphDurationMs: 1350`) toward its assigned canonical session OKLCH hex color.
   - If `html.dark` or `data-theme` toggles mid-morph, `morphTargetRgb` updates live to match the new theme.
   - When morph progress hits `1`, morph state is cleared, `preserveColor` flips to `false`, and the exact canonical hex `fillStyleStr` is assigned—collapsing all settled portrait particles straight into `drawBatchedMultiColorCircles()` and enabling automatic theme updates and lazy domain clicking just like base particles.
4. **Permanent Persistence & Flash-Free Return Navigation:**
   - Emitted `landing-portrait` particles remain alive permanently across all page navigations via `transition:persist="particles-bg"` and are protected from resize pruning.
   - On mount / `astro:after-swap` / `astro:page-load`, `LandingPortrait.astro` checks `getActiveParticleEngine()?.hasGroup("landing-portrait")` **synchronously** before scheduling idle imports—preventing any solid-image flash or double-burst when returning to `/`, and keeping the accessible **Replay** `<button type="button">` (`>= 44×44px`) visible. Clicking Replay calls `engine.removeGroup("landing-portrait")`, restores the `<img>`, and restarts the countdown (reusing cached normalized samples).

---

## 3. Content Domains & Sharded Lazy Decks Data Layer

Keep the site **100% Static Site Generated (SSG)** with a zero-touch workflow (pushing notes to `ravirajkarn/Notes` + monthly sync rebuilds shards automatically), zero runtime API tokens, zero third-party embed SDKs, and constant $O(1)$ runtime cost from 340 notes up to **5,000+ notes**.

### 3.1 Build-Time Domains & Single Sources of Truth

| Deck Domain | Build-Time Source of Truth                                                         | Ingestion & Filtering Rules                                                                            |          Cap          |
| :---------- | :--------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- | :-------------------: |
| `notes`     | Cached `getNotesGraph()` (`src/features/notes/repository.ts`)                      | Opt-out publishing (`published !== false && draft !== true`), deduplicated slugs, `getLocalizedPath()` | None (sharded by 100) |
| `projects`  | `getCuratedProjects()` (`SELECTED_PROJECTS` + `src/assets/projects/manifest.json`) | Strictly ordered by `displayOrder`, localized links via `getLocalizedPath()`                           |         None          |
| `social`    | `getSyncedInstagramPosts()` (`src/assets/instagram/manifest.json`)                 | 640px local WebP resolved via `astro:assets` `getImage()` (single `/Portfolio/` prefix, no CDN URLs)   |         None          |
| `blog`      | Optional blog collection / entries (empty while placeholder)                       | Emits `{ count: 0, shards: 0, fallbackHref }` and `0` shard files while empty; auto-activates on posts |         None          |
| `pages`     | `buildSitePageDeckItems(locale)` (`src/features/particles/site-pages.ts`)          | Localized core routes: Home, About Me, Why Me, Projects, Notes, Blog, Instagram (`#instagram-gallery`) |    Static registry    |

### 3.2 Static Sharded JSON Endpoints

Generated once per supported locale (`en`, `hi`) using build-cached `getLocaleParticleDecks(locale)` with compact `JSON.stringify` (no whitespace bloat):

- **`/Portfolio/particles/<locale>/meta.json` (`src/pages/particles/[locale]/meta.json.ts`):**
  ```ts
  export interface ParticleDomainShardInfo {
    count: number;
    shards: number;
    fallbackHref: string; // e.g. /Portfolio/notes or /Portfolio/hi/notes
  }
  export interface ParticleDeckMeta {
    locale: Locale;
    shardSize: number; // 100
    domains: Record<ParticleDeckDomain, ParticleDomainShardInfo>;
  }
  ```
- **`/Portfolio/particles/<locale>/<domain>/<shard>.json` (`src/pages/particles/[locale]/[domain]/[shard].json.ts`):**
  - Splits every non-empty domain into chunks of `PARTICLE_SHARD_SIZE = 100` (`0.json`, `1.json`, ...).
  - Lean `ParticleDeckItem` payload: `id`, `domain`, `title`, `summary` (plain text clamped to `<= 160` chars), `href` (`withBase()`-safe), and optional `ctaLabel`, `badge`, `date`, `tags` (max 4), `imageSrc`, `imageAlt`.
  - At 5,000 notes, `notes` produces 50 shards of ~35 KB raw (~8 KB gzipped) each; a visitor only ever downloads **1 random shard** on first hover/click (~8 KB total for the next 100 note interactions).

### 3.3 Runtime Lazy Loading (`src/features/particles/domain-loader.ts`)

1. **Zero-Fetch Boot:** No requests fire on initial load or on `"ambient-only"` reading routes.
2. **In-Flight Deduplication & Caching:** Deduplicates concurrent fetches for `meta.json` and individual shards per `(locale, domain)`.
3. **Shuffled Shard Queue + Fisher-Yates Deck:** On first interaction with a domain, shuffles `[0..shards-1]`, fetches the first random shard, Fisher-Yates shuffles its items once, and pops sequentially (zero duplicates). When exhausted, advances to the next unseen shard; once all shards are visited, reshuffles cleanly.
4. **Sticky Bind-Once & Locale Safety:** `bindParticle(record, locale)` pins the popped `ParticleDeckItem` to `record.payload` so hover pill and click modal always match. `unbindRecordsOnLocaleChange()` clears bound payloads when switching between `en` and `hi`.
5. **Graceful Offline / Empty Fallback:** If `meta.json` or a shard fails to fetch (or `count === 0`), returns a safe fallback item linking to `fallbackHref`.

### 3.4 Instagram & Notes Sync Guardrails

- **Notes (`vp run sync:notes`):** Monthly GitHub Actions schedule syncs `ravirajkarn/Notes`; `getNotesGraph()` caches the parsed vault once per Astro build so generating HTML routes + JSON shards performs zero redundant disk reads.
- **Instagram (`vp run sync:instagram`):** Downloads media locally into `src/assets/instagram/` using `INSTAGRAM_ACCESS_TOKEN` (CI/local `.env` only), validated with Zod, falling back cleanly to committed fallback assets when the token is absent or rate-limited.

---

## 4. Module Layout & Key Contracts

```text
src/pages/particles/
└── [locale]/
    ├── meta.json.ts                 # Prerendered locale deck metadata endpoint
    └── [domain]/
        └── [shard].json.ts          # Prerendered 100-item shard endpoints

src/features/particles/
├── index.ts                         # Public barrel + singleton active engine accessors
├── types.ts                         # Config, shard/deck, emitter, settling/morph, interaction & hook types
├── defaults.ts                      # Baseline physics & max_dpr: 2 defaults
├── utils.ts                         # Color helpers, deepExtend, polygon vertex cache
├── theme-palette.ts                 # Theme preset line/grab colors & opacities
├── session-palette.ts               # Session-locked OKLCH domain color families + weighted slot distribution
├── site-pages.ts                    # Localized static portfolio routes registry
├── shards.ts                        # Build-time 100-item shard chunker + cached getLocaleParticleDecks()
├── domain-loader.ts                 # Zero-fetch-on-boot browser shard fetcher, Fisher-Yates deck & sticky binder
├── particle.ts                      # ParticleRecord, slot creation, hover-hold physics, stepEmittedTransitions()
├── engine.ts                        # ParticlesEngine: Wasm pre-alloc, rAF, weak magnet, zero-GC batching
├── wasm-bridge.ts                   # WasmKernel module cache & TypedArray SoA memory views
├── wasm/
│   ├── particles.cpp                # Freestanding C++20 Wasm physics + 64×64 spatial grid
│   └── particles-bytes.ts           # Inline Base64 Wasm binary decoder
├── ParticleBackground.astro         # Persistent #particles-bg mount, unified base field & theme observer
├── ParticleContentModal.astro       # Hover pill + native <dialog> + lazy async binding & race protection
├── LandingPortrait.astro            # Landing-only <figure>, eager <Picture/> (400ms fade), Replay & sync return guard
└── portrait-disintegrator.ts        # 9s hold timer, idle pre-sampler, live rect projection & morphing wave emitter
```

_(Keep `wasm/particles.cpp`, `wasm/particles-bytes.ts`, `wasm-bridge.ts`, `defaults.ts`, and `utils.ts` untouched during JS/TS UX iterations; all hover-hold, flick-to-escape, settling, and color-morphing math runs cleanly on existing Wasm TypedArray views in JS with zero Wasm rebuild churn.)_

### 4.1 `engine.ts` Key Contracts

- **Startup Pre-Allocation:** `ParticlesEngine.create()` pre-allocates `WasmKernel` capacity up to the viewport ceiling (`DEFAULT_MAX_MOBILE_PARTICLES = 200` / `DEFAULT_MAX_DESKTOP_PARTICLES = 400`, respecting `max_total_particles`) so portrait emission triggers zero mid-animation linear memory growth.
- **Additive Emission & Group Queries:** `emitParticles(points, options)` scales CSS radii by `pxRatio`, enforces `maxTotalParticles` via `subsampleEmittedPoints()`, and supports `targetVx`, `targetVy`, `settleDurationMs`, `morphToDomainColor`, `morphDelayMs`, and `morphDurationMs`. Exposes `removeGroup(groupId)`, `hasGroup(groupId)`, and `getDomainSchedule()`.
- **Zero-GC Multi-Color Batching:** `drawBatchedMultiColorCircles()` reuses scratch buffers across frames to batch circular particles by `(fillStyleStr, alphaBucket)`—collapsing the `<= 25` discrete session OKLCH hex fills into minimal `ctx.beginPath()`/`ctx.fill()` calls while still rendering `preserveColor: true` mid-morph pixels cleanly.
- **Clamped Transition Clock:** `transitionClockMs` advances only by clamped active frame `elapsed` (never raw `performance.now()`), pausing reveal, velocity settling, and RGB morphs cleanly when modals open or tabs background.
- **Theme Recoloring (`setColors()` / `setDomainColors()`):** Recolors all non-`preserveColor` domain particles to the new theme's canonical session OKLCH hex strings and updates `morphTargetRgb` on any in-progress portrait morphs without overwriting active `preserveColor: true` pixels prematurely.
- **Resize Protection:** `densityAutoParticles()` / `syncBaseParticleCount()` only adds or removes base particles (`!rec.groupId`), assigning balanced `{ domain, shadeIndex, interactive: true }` metadata to any newly added base slots and never truncating `landing-portrait` records.

---

## 5. Performance, 60 FPS Budgets & Lazy-Loading Compliance

- **Keep `max_dpr: 2`:** Never raise `max_dpr` above `2`.
- **Responsive Particle Budgets:**
  | Layer                                                    | Mobile (`< 640px`) | Tablet (`640..1279px`)  | Desktop (`>= 1280px`) |
  | :------------------------------------------------------- | :----------------: | :---------------------: | :-------------------: |
  | **Unified interactive base field**                       |       `~38`        | Interpolated (`~38–65`) |         `~65`         |
  | **Landing portrait burst (`getPortraitParticleBudget`)** |        `80`        |          `115`          |         `145`         |
  | **Combined post-burst active total**                     |       `~118`       |       `~160–175`        |        `~210`         |
  | **Engine hard ceiling & Wasm pre-alloc**                 |       `200`        |          `400`          |         `400`         |
- **Constant $O(1)$ Payload Scaling:**
  - **HTML size:** `0 B` of inline particle content JSON across all built pages.
  - **Initial page load & reading routes:** `0 KB` of particle JSON fetched.
  - **First interaction on a domain:** `meta.json` (~250 B) + 1 random 100-item shard (~7–9 KB gzipped), followed by `0 KB` / `0 ms` for the next 99 interactions in that domain—whether the vault holds 340 notes or 5,000+.
- **Instant LCP (`<= 2.5s`) & Zero CLS (`<= 0.1`):**
  - `<LandingPortrait />` uses Astro `<Picture />` (`formats={['avif', 'webp']}`, `widths={[360, 640, 1024]}`, explicit `width`/`height`, `loading="eager"`, `fetchpriority="high"`, `decoding="sync"`).
  - Reserving fixed layout dimensions guarantees fading the portrait to `opacity: 0` causes `CLS = 0`.
- **Deferred JS & On-Demand Modal Media:**
  - Never use `client:load`. Keep `ParticleBackground.astro` deferred via `requestIdleCallback`, dynamically `import()` `portrait-disintegrator.ts` during idle on `/`, and load modal `<img>` sources strictly on click (clearing `removeAttribute("src")` on dialog close).

---

## 6. Semantic HTML, Accessibility, Theme & i18n Compliance

- **Semantic HTML5:**
  - `<LandingPortrait />` uses `<figure>` + localized `alt` + native `<button type="button">` (`>= 44×44px`) for Replay.
  - `<ParticleContentModal />` uses native `<dialog>` (`showModal()` focus trap, `Escape` dismissal, `::backdrop`) with a `>= 44×44px` close `<button type="button">`.
  - `#particles-bg` remains `aria-hidden="true"`.
- **Keyboard, Screen Reader & No-JS Parity:** Every item reachable via particles is also reachable through standard semantic HTML routes (`/`, `/about`, `/why-me`, `/projects`, `/notes`, `/blog`). With `javaScriptEnabled: false`, the landing portrait remains statically visible and all navigation works normally.
- **`prefers-reduced-motion: reduce`:** Disables `ParticlesEngine` movement, skips portrait disintegration (`data-portrait-state="static"`) and hover-hold spring motion, while keeping `<dialog>` viewing static and accessible if triggered.
- **Themes & i18n:** Style `<dialog>`, `#particle-hover-pill`, and hover halos exclusively with live CSS custom properties from `src/styles/colors.css` (`--color-accent`, `--bg-surface`, `--text-primary`, `--border-subtle`). Localize all UI strings (including `domains.pages`, `modalLoading`, `alt`, Replay, and Close) in `src/i18n/ui.ts` across all active locales (`en`, `hi`).

---

## 7. Automated Verification Suite

All unit tests import strictly from `vite-plus/test`; E2E/a11y tests use Playwright (`vp exec playwright test`) with `?portraitHoldMs=300` so runs never wait 9 real seconds:

- **Unit Tests (`tests/unit/`):**
  - `tests/unit/particles.test.ts`: Wasm kernel physics, memory/leak safety, theme palettes, and fast-path invariants.
  - `tests/unit/particle-shards.test.ts`: `chunkItemsIntoShards()` at `0`, `1`, `100`, `101`, and `5000` items; `buildShardMeta()` for `en`/`hi`; opt-out Notes ingestion (`published !== false && draft !== true`); `> 3` Projects `displayOrder`; `<= 160`-char summary clamping; empty-array short-circuits; and single `/Portfolio/` URL safety.
  - `tests/unit/particle-domain-loader.test.ts`: Zero-fetch boot, in-flight promise deduplication, shuffled shard queues + Fisher-Yates zero-duplicate draw, rollover to subsequent shards, sticky bind-once behavior, locale switch unbinding, and offline/empty `fallbackHref` fallback.
  - `tests/unit/particle-session-palette.test.ts`: `sessionStorage` hue persistence, even wheel spacing across domains, 5 light/dark contrast-safe OKLCH shades per domain, and `preserveColor: true` protection during theme toggles.
  - `tests/unit/particles-interactive.test.ts`: Startup Wasm capacity pre-allocation (`200`/`400`), weak-magnet speed engagement (`< 0.9 px/ms`), flick-to-escape (`> 1.4 px/ms`) + `250ms` cooldown, `.prose`/`article`/`[data-no-particle-magnet]` suppression, `revealAt` velocity pinning + pause-safe clock freeze + click unlock, exponential velocity settling (`1350ms`) + magnet hold yield, photo-to-domain RGB morphing + mid-morph theme toggle + canonical batch handoff, and responsive portrait budgets (`80 / 115 / 145`).
- **E2E & Accessibility (`tests/e2e/particles-interactive.spec.ts`, `tests/e2e/notes.spec.ts`, `tests/a11y/particles-a11y.spec.ts`):**
  - **Zero Inline Manifest & Zero Eager Fetches:** Assert `#particle-content-manifest` does not exist in HTML and zero `/particles/*.json` requests fire on initial load of `/` or on reading routes (`/notes`, `/projects/<slug>`).
  - **Single Engine & Lazy Interactivity:** Assert exactly one `canvas.particles-js-canvas-el` persists across navigations; hovering/clicking a base particle lazily fetches `meta.json` + one shard, displays matching content in `#particle-hover-pill` and `<dialog>`, never intercepts foreground interactive elements, and closes cleanly via `Escape`/button/backdrop.
  - **Reading-Route Suppression:** Verify `/notes`, `/notes/*`, and `/projects/*` keep hover magnet, pill, modal, and shard fetches disabled.
  - **Portrait Disintegration, Morph & Persistence:** Using `?portraitHoldMs=300` on `/`, verify smooth morph onto canonical session domain hex colors, clicking a scattered `landing-portrait` particle lazily opens `<dialog>` with real content, navigating `/` → `/about` → `/` preserves particles without double-bursting or flashing, Replay resets cleanly, and `prefers-reduced-motion: reduce` keeps the portrait static.
  - **Fallbacks & Audits:** Verify `javaScriptEnabled: false`, zero horizontal overflow at `360×800`, zero console/`pageerror` errors, and `@axe-core/playwright` (`0` WCAG 2AA violations across themes × light/dark, including open `<dialog>`).
