# Feature Spec: Extending Existing `src/features/particles/` (Site-Wide Interactive Particles + Landing Portrait Disintegration)

> **Purpose:** Future-reference engineering specification for extending the **existing** `src/features/particles/` WebAssembly + Canvas 2D feature. Inherit all constraints from `AGENTS.md`, `.agents/rules/semantic-html.md`, and `.agents/rules/performance-lazy-loading.md`.
>
> **Core Architectural Rules:**
>
> 1. **Do NOT create a separate `src/features/hero-portrait/` feature.** Extend and modify `src/features/particles/` directly.
> 2. **Site-Wide vs. Landing Scope:** General particle movement, full-screen background drift, magnetic hover-hold + growth, and click-to-expand content reveal apply across **all pages** (persisted via `transition:persist="particles-bg"`). Portrait display (10–20s hold) and disintegration into particles apply **only on the landing page**.
> 3. **Zero Duplicate Engines:** Never create a second `ParticlesEngine`, `WasmKernel`, `<canvas>`, or `requestAnimationFrame` loop.

---

## 1. Existing System Baseline (Ground Truth)

All modifications build directly on the existing modules already present in the repository:

| Existing File                                                            | Current Role & Constraints to Preserve                                                                                                                                                                                                                                                                                |
| :----------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/layouts/BaseLayout.astro`                                           | Mounts `<ParticleBackground />` inside `<body>` before `#main-content` (`z-10`) and runs the pre-paint theme script (`html.dark`, `html[data-theme]`, `meta[name="theme-color"]`).                                                                                                                                    |
| `src/features/particles/ParticleBackground.astro`                        | Owns `#particles-bg` (`transition:persist="particles-bg"`, `pointer-events-none fixed inset-0 z-0 overflow-hidden`, `aria-hidden="true"`), defers init via `requestIdleCallback`, syncs theme mutations, listens to `astro:after-swap`, and respects `prefers-reduced-motion`.                                        |
| `src/features/particles/engine.ts`                                       | Owns `<canvas class="particles-js-canvas-el">`, single `requestAnimationFrame` loop (`TARGET_FRAME_MS = 1000/60`, `MAX_DT_MS = 50`), DPR scaling (`max_dpr: 2`), pointer/resize/visibility listeners, alpha-bucketed renderer, and `WasmKernel` lifecycle.                                                            |
| `src/features/particles/particle.ts`                                     | Defines `ParticleRecord`, `SpawnTemplate`, `createParticleSlot()`, and `resolveColorState()`.                                                                                                                                                                                                                         |
| `src/features/particles/wasm-bridge.ts` & `wasm/particles.cpp`           | Freestanding C++20 Wasm physics + 64×64 spatial grid kernel with TypedArray SoA views (`x`, `y`, `vx`, `vy`, `radius`, `radiusBubble`, `opacity`, `opacityBubble`, `flags`, `params[44]`). All coordinates and pointer positions are in **canvas backing-store pixels (`0..canvasW`, `0..canvasH`)**, not CSS pixels. |
| `src/features/particles/theme-palette.ts`                                | Maps `THEMES` / `DEFAULT_THEME_ID` (`src/config/themes.ts`) to theme particle/line/grab colors and opacities.                                                                                                                                                                                                         |
| `src/features/particles/types.ts`, `defaults.ts`, `utils.ts`, `index.ts` | Shared types, baseline config (`value: 65`, `value_area: 900`, `line_linked.distance: 135`, `move.speed: 1.2`), helpers, and public barrel.                                                                                                                                                                           |

---

## 2. Scope Split: Global All-Pages Behavior vs. Landing Page Only

### A. Site-Wide Behavior (Every Page — Persistent Across Navigation)

Because `<ParticleBackground />` sits in `src/layouts/BaseLayout.astro` with `transition:persist="particles-bg"`, the full-screen background particle field runs continuously across every route (`/`, `/about`, `/projects`, `/blog`, `/notes`, `/contact`, and localized `/[locale]/...` routes):

1. **General Movement:** Particles drift continuously across the entire viewport under `WasmKernel.step()` (`move.speed`, `line_linked`, `grab`, visibility pause).
2. **Interactive Content Particles Always Available:** Even when a visitor enters the site directly on a non-landing page (e.g., `/blog/post` or `/notes/topic`), a curated subset of background particles carries real content payloads (`ParticleContentItem`).
3. **Proximity Hover-Hold & Growth (Mouse / Fine Pointer):**
   - When the pointer enters a configurable proximity radius (e.g., `60–90` CSS px, scaled by `pxRatio`) around an interactive particle:
     - **Magnetic Hold:** Apply gentle velocity damping (viscous slowdown) plus soft spring pull toward the cursor so the particle feels subtly held/caught—never jittery or snapping.
     - **Smooth Growth:** Interpolate `kernel.radiusBubble[idx]` upward (e.g., `2.5×–4×` base radius) and boost `kernel.opacityBubble[idx]`, drawing a subtle theme-accent ring (`--color-accent`) and toggling `cursor: pointer`.
   - When the pointer moves away, smoothly release damping, restore drift velocity, and reset `radiusBubble[idx] = -1` / `opacityBubble[idx] = -1`.
4. **Click-to-Expand Content Reveal (`<dialog>`):**
   - Clicking a hovered/tapped interactive particle triggers a smooth bloom/expansion from the particle's screen coordinates into a native semantic `<dialog>` (`ParticleContentModal.astro` mounted once in `BaseLayout.astro`).
   - Background motion dims/softly pauses behind the backdrop while displaying the content card (with a link to the full page where applicable). Closing via `Escape`, backdrop click, or the `>= 44×44px` close button releases the particle cleanly back into the background field.
   - **Non-Blocking Foreground Priority:** Never intercept hover or clicks when the event target is inside interactive DOM controls in `#main-content` (`a`, `button`, `input`, `textarea`, `select`, `summary`, `label`, `[role="button"]`, `dialog`).

### B. Landing Page Only (`src/pages/index.astro` & `src/pages/[locale]/index.astro`)

1. **Static Portrait Hold (`10s–20s`, default `15000ms`):** Display the author's portrait via `<LandingPortrait />` with instant LCP and zero layout shift (`CLS = 0`). The existing global background particles continue drifting normally behind it.
2. **Disintegration Burst into the Active Engine:** After the hold duration elapses, sample the portrait once on a temporary offscreen canvas, convert sampled pixel positions into canvas backing-store coordinates via `getBoundingClientRect()` + canvas `scaleX`/`scaleY`, attach content payloads to designated points, release the offscreen canvas, and call `engine.emitParticles(points)` in organic waves while cross-fading the portrait `<img>` opacity to `0`.
3. **Seamless Persistence:** Once disintegrated, those emitted particles become part of the general site-wide background field (`transition:persist="particles-bg"`)—roaming across the whole screen and persisting even as the visitor navigates to other pages.
4. **Replay Control:** Provide an accessible `<button type="button">` (`>= 44×44px`) on the landing page to restore the portrait and replay the disintegration on demand.

---

## 3. Content Domains & Build-Time Data Sources

Keep the site **100% Static Site Generated (SSG)** with zero runtime API tokens, zero third-party embed SDKs, and zero expiring image URLs:

| Particle Domain | Build-Time Data Source                                                                                   | Represents                           | Click-to-Expand `<dialog>` Content                                               |
| :-------------- | :------------------------------------------------------------------------------------------------------- | :----------------------------------- | :------------------------------------------------------------------------------- |
| `notes`         | **GitHub Notes repo** (`src/content/notes/`, `published: true` only)                                     | Technical knowledge & digital garden | Note title, short excerpt, language badge & link to canonical note URL           |
| `social`        | **Instagram** (build-time synced cache in `src/assets/instagram/` + `src/content/social/instagram.json`) | Social life, travel & photography    | Optimized local photo (`avif`/`webp`, loaded on demand in modal), caption & date |
| `projects`      | `src/content/projects/<locale>/`                                                                         | Engineering case studies & builds    | Project title, summary, stack pills & link to case study                         |
| `blog`          | `src/content/blog/<locale>/`                                                                             | Long-form technical articles         | Post title, description, reading time & link to article                          |
| `achievements`  | `src/content/achievements/` (or typed config)                                                            | Milestones, hackathons & awards      | Title, date & concise highlight                                                  |
| `identity`      | `src/assets/portrait.*` + profile metadata                                                               | Core personal presence               | Short bio card & link to `/about`                                                |

### Instagram Sync Guardrails (`vp run sync:instagram`)

- Fetch recent media metadata at build time using `INSTAGRAM_ACCESS_TOKEN` (CI/local `.env` only—never exposed to client JS) and download images locally into gitignored `src/assets/instagram/` so Astro optimizes them into `avif`/`webp` and expiring Instagram CDN URLs never break the site.
- Validate `src/content/social/instagram.json` with Zod.
- **Graceful Fallback:** If `INSTAGRAM_ACCESS_TOKEN` is missing or rate-limited, fall back cleanly to committed static social photos without failing `vp run test:build`.

---

## 4. Exact Modifications Inside `src/features/particles/`

Do **not** create a new top-level feature directory. Keep all changes cohesive inside `src/features/particles/` (plus thin layout/page wiring):

```text
src/features/particles/
├── index.ts                     # [MODIFY] Export active engine accessor & new interactive/emitter types
├── types.ts                     # [MODIFY] Add ParticleDomain, ParticleContentItem, EmittedParticlePoint, ParticleInteractionHooks
├── particle.ts                  # [MODIFY] Extend ParticleRecord with preserveColor, groupId, payload, hold state
├── engine.ts                    # [MODIFY] Add emitParticles, removeGroup, setInteractionHooks, fast-path/density/color guards, hover-hold & click hit-testing
├── ParticleBackground.astro     # [MODIFY] Expose singleton engine accessor, seed global content particles, wire ParticleContentModal
├── ParticleContentModal.astro   # [ADD] Native <dialog> content viewer mounted once in BaseLayout.astro
├── content-manifest.ts          # [ADD] Build-time serializer for GitHub Notes, Instagram, Projects, Blog, Achievements & Identity
├── LandingPortrait.astro        # [ADD] Landing-page-only <figure> portrait, eager <Picture/>, replay button
└── portrait-disintegrator.ts    # [ADD] Lazy landing-page hold timer (10–20s), offscreen pixel sampler & coordinate mapper into active engine
```

_(Keep `wasm/particles.cpp`, `wasm-bridge.ts`, `theme-palette.ts`, `defaults.ts`, and `utils.ts` untouched unless a Wasm `flags` bit is explicitly needed; hover-hold physics can operate cleanly in `engine.ts` using existing `kernel.vx`, `kernel.vy`, `kernel.radiusBubble`, and `kernel.opacityBubble` views to avoid unnecessary Wasm rebuild churn.)_

### 4.1 `engine.ts` Required Modifications

1. **Singleton Accessor (in `ParticleBackground.astro` / `index.ts`):**
   - Export `getActiveParticleEngine(): ParticlesEngine | null` and `onParticleEngineReady(cb: (engine: ParticlesEngine) => void): () => void` so `portrait-disintegrator.ts` and `ParticleContentModal.astro` always attach to the single live `ParticlesEngine` instance.
2. **Additive Emission API — `emitParticles(points: EmittedParticlePoint[]): EmittedParticleHandle` & `removeGroup(groupId: string): void`:**
   - Accepts backing-store coordinates (`x`, `y`), optional velocity (`vx`, `vy`), CSS-scaled or backing-store `radius`/`opacity` (document convention explicitly in `types.ts`—prefer CSS px scaled by `pxRatio` inside `emitParticles`), `color`, `preserveColor`, `groupId` (e.g. `'landing-portrait'` or `'global-content'`), and opaque `payload?: ParticleContentItem`.
   - Enforces a responsive `maxTotalParticles` ceiling before calling `kernel.ensureCapacity(...)`, subsampling excess points rather than growing unboundedly.
3. **Fast-Path Guard (`evaluateFastPath()` / `drawFrame()`):**
   - If any active record has `preserveColor === true`, custom heterogeneous color/size, or an active hovered/held ring, force `singleColorNoStroke = false` so `drawFrame()` uses the general per-record path and respects per-particle `fillStyleStr` and accent hover rings.
4. **Theme Recoloring Guard (`setColors()`):**
   - Skip overwriting `color` and `fillStyleStr` on records where `rec.preserveColor === true` (preserving portrait pixel colors across light/dark and theme switches) while continuing to recolor ambient particles and reading the live theme accent color for hover glow rings.
5. **Density & Resize Protection (`densityAutoParticles()` & `removeParticles()`):**
   - Count **only ambient** (`!rec.groupId`) particles when computing `particles.number.density` targets on init and `handleResize()`.
   - When shrinking on resize, compact/remove only ambient slots—never truncate emitted or payload-bearing particles from the end of `this.records`.
6. **Global Hover-Hold, Growth & Click-to-Expand (`setInteractionHooks(hooks)`):**
   - **Hit Testing (Zero Per-Frame Allocation):** Inside `drawFrame()` / pointer move, test `(mouse.pos_x, mouse.pos_y)` against payload-bearing records using squared distance (`dx*dx + dy*dy <= rSq`, avoiding `Math.sqrt` per particle). Never call `getBoundingClientRect()` inside `drawFrame()`; reuse cached `canvasRect` invalidated on resize/scroll.
   - **Magnetic Hover-Hold & Growth:**
     - Active on fine pointers (`matchMedia('(hover: hover) and (pointer: fine)')`) when `!reducedMotion`.
     - While hovered, apply viscous velocity damping + gentle spring pull toward `(mouse.pos_x, mouse.pos_y)` around `kernel.step()` (saving base drift velocity to restore smoothly on exit), smoothly interpolate `kernel.radiusBubble[idx]` (`2.5×–4×`) and `kernel.opacityBubble[idx]`, and draw a subtle theme-accent halo.
     - Toggle `cursor: pointer` cleanly only when a payload particle is hovered and the pointer is not over a foreground interactive element.
   - **Click-to-Expand (`onSelect`):**
     - Attach a `window` `click` listener whenever `hooks?.onSelect` is active (even while `config.interactivity.events.onclick.enable` remains `false` for ambient `push`).
     - Bail out immediately if `event.target` matches `a, button, input, textarea, select, summary, label, [role="button"], dialog` (via `.closest(...)`).
     - Emit `ParticleHitEvent` (`index`, `payload`, `clientX`, `clientY`, `radiusCss`) so `ParticleContentModal.astro` expands cleanly from `(clientX, clientY)`.

### 4.2 Landing-Page Portrait Disintegration (`LandingPortrait.astro` & `portrait-disintegrator.ts`)

- **Placement:** Rendered **only** in `src/pages/index.astro` and `src/pages/[locale]/index.astro`.
- **Coordinate Mapping via `getBoundingClientRect()`:**
  - Read `portraitRect = portraitEl.getBoundingClientRect()` and `canvasRect = engine.canvasEl.getBoundingClientRect()`.
  - Compute `scaleX = engine.canvasW / Math.max(1, canvasRect.width)` and `scaleY = engine.canvasH / Math.max(1, canvasRect.height)` (never hardcode DPR).
  - Map each element-local sampled pixel `(localX, localY)` into backing-store coordinates:
    ```ts
    const canvasX = (portraitRect.left - canvasRect.left + localX) * scaleX;
    const canvasY = (portraitRect.top - canvasRect.top + localY) * scaleY;
    ```
  - Clamp coordinates within `[radius, canvasW - radius]` and `[radius, canvasH - radius]`.
- **Lifecycle Hygiene:**
  - Pause the 10–20s hold timer whenever `document.hidden` (`visibilitychange`) or when the portrait scrolls out of view (`IntersectionObserver`).
  - Cancel timer cleanly on `astro:before-swap` if the visitor navigates away before disintegration starts; if disintegration has already happened, leave the emitted particles drifting in the persisted global engine.
  - Release the temporary offscreen sampling canvas immediately after extracting points.

---

## 5. Performance, 60 FPS Budgets & Lazy-Loading Compliance

- **Keep `max_dpr: 2`:** Never raise `max_dpr` above `2`.
- **Responsive Particle Ceilings (Ambient + Emitted):**
  - **Mobile (`< 640px`, e.g., `360×800`):** Cap landing portrait burst to **80–140** points (total active `<= 200`); disable continuous hover-hold on touch-only pointers while preserving tap-to-expand without interfering with vertical scrolling.
  - **Desktop (`>= 1280px`):** Cap landing portrait burst to **180–300** points (total active `<= 400`), keeping `WasmKernel.step()` + `line_linked` (`distance: 135` CSS px) safely under `16.67ms` (60 FPS).
- **Instant LCP (`<= 2.5s`) & Zero CLS (`<= 0.1`):**
  - Render `<LandingPortrait />` with Astro `<Picture />` (`formats={['avif', 'webp']}`, `widths={[360, 640, 1024]}`, explicit `width`/`height`, `loading="eager"`, `fetchpriority="high"`, `decoding="sync"`).
  - Reserve exact box dimensions so fading the portrait to `opacity: 0` causes zero layout shift.
- **Deferred JS & On-Demand Modal Media:**
  - Never use `client:load`. Keep `ParticleBackground.astro` deferred via `requestIdleCallback`, dynamically `import()` `portrait-disintegrator.ts` on idle/shortly before hold expiry on the landing page, and load full-resolution Instagram/project images inside `<dialog>` **only when a particle is clicked**.

---

## 6. Semantic HTML, Accessibility, Theme & i18n Compliance

- **Semantic HTML5:**
  - `<LandingPortrait />` uses `<figure>` + descriptive localized `alt` + native `<button type="button">` (`>= 44×44px`) for Replay.
  - `<ParticleContentModal />` uses native `<dialog>` (`showModal()` for focus trapping, `Escape` close, `::backdrop`) with a `>= 44×44px` close `<button type="button">`.
  - `#particles-bg` remains `aria-hidden="true"`.
- **Keyboard, Screen Reader & No-JS Parity:** Every `ParticleContentItem` accessible by clicking a particle **must** also be reachable via normal semantic HTML links/sections (`/projects`, `/blog`, `/notes`, `/about`). With `javaScriptEnabled: false`, the landing portrait remains statically visible and all navigation works normally.
- **`prefers-reduced-motion: reduce`:** Keep `ParticlesEngine` movement disabled, skip portrait disintegration and hover-hold spring motion, while keeping `<dialog>` content viewing static and accessible if triggered.
- **Themes & i18n:** Style `<dialog>` and hover rings purely via live CSS custom properties from `src/styles/colors.css` (`--color-accent`, `--bg-surface`, `--text-primary`, `--border-subtle`) and localize all UI strings (`alt`, Replay, Close, domain badges) in `src/features/i18n/ui.ts` across all configured locales (`en`, `hi`, `ja`, `fr`).

---

## 7. Automated Verification Plan (`portfolio-testing`)

Support a test-friendly override (`data-hold-ms` on `<LandingPortrait />` or `page.clock`) so automated runs never wait 20 real seconds:

- **Unit (`tests/unit/particles-interactive.test.ts`):**
  - Verify `densityAutoParticles()` / `removeParticles()` never truncate emitted or payload-bearing records on resize.
  - Verify `setColors()` skips `preserveColor: true` records while recoloring ambient particles.
  - Verify responsive emission caps (`<= 140` mobile, `<= 300` desktop) and `content-manifest.ts` normalization (published GitHub Notes only + Instagram fallback when token absent).
  - Verify magnetic hover-hold damping, `radiusBubble` growth, and release-to-drift math.
- **E2E & A11y (`tests/e2e/particles-interactive.spec.ts`):**
  - **Zero Duplicate Systems:** Assert exactly **one** `canvas.particles-js-canvas-el` exists before disintegration, after disintegration, and after navigating from `/` to `/projects` and `/notes`.
  - **All-Pages Interactivity:** Navigate directly to `/about` or `/projects` (without visiting `/`), verify interactive background particles are active, clicking one opens `<dialog>` without intercepting foreground `<a>`/`<button>` clicks, and `Escape`/close button dismisses it cleanly.
  - **Landing Disintegration & Persistence:** On `/` (with short `data-hold-ms`), verify portrait holds, disintegrates into the existing canvas, emitted particles persist across navigation to another page, and Replay restores the portrait on `/`.
  - **Fallbacks & Audits:** Verify `javaScriptEnabled: false`, `reducedMotion: 'reduce'`, zero horizontal overflow at `360×800`, zero `pageerror`/console errors, Lighthouse (`Performance >= 0.90`, `CLS <= 0.1`), and `@axe-core/playwright` (`0` violations across all themes × light/dark, including open `<dialog>`).
