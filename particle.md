# Particle System Architecture & Future Integration Guide

Reference specification for wiring new interactive features (such as `src/features/hero-portrait/particle-adapter.ts`) into the existing full-screen WebAssembly + Canvas 2D particle background without duplicating engines, loops, or canvases.

---

## 1. Discovered Existing System

### Module Map (`src/features/particles/` & Layout)

| File                                                                                               | Responsibility                                                                                                                                                                                                                                                                                                                                                       |
| :------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [src/layouts/BaseLayout.astro](src/layouts/BaseLayout.astro)                                       | Renders `<ParticleBackground />` inside `<body>` before `#main-content` (`z-10`), and runs the pre-paint `<script is:inline>` theme initializer (`html.dark`, `html[data-theme]`, `meta[name="theme-color"]`).                                                                                                                                                       |
| [src/features/particles/ParticleBackground.astro](src/features/particles/ParticleBackground.astro) | Full-screen mount wrapper (`#particles-bg`, `transition:persist="particles-bg"`, `pointer-events-none fixed inset-0 z-0 overflow-hidden`). Defers engine creation via `requestIdleCallback` (fallback `setTimeout(..., 1)`), observes `class` / `data-theme` mutations on `<html>`, listens to `astro:after-swap`, and rebuilds on `prefers-reduced-motion` changes. |
| [src/features/particles/index.ts](src/features/particles/index.ts)                                 | Public barrel exporting `ParticlesEngine`, `WasmKernel`, `createDefaultConfig`, `particlesJS`, `pJSDom`, `ParticleRecord`, and config types.                                                                                                                                                                                                                         |
| [src/features/particles/engine.ts](src/features/particles/engine.ts)                               | `ParticlesEngine` — owns the `<canvas class="particles-js-canvas-el">`, `CanvasRenderingContext2D`, single `requestAnimationFrame` loop, pointer/resize/visibility listeners, alpha-bucketed Canvas 2D renderer, and `WasmKernel` lifecycle.                                                                                                                         |
| [src/features/particles/particle.ts](src/features/particles/particle.ts)                           | `ParticleRecord` (`index`, `shape`, `color`, `fillStyleStr`, `img`), `SpawnTemplate`, `createParticleSlot()`, and `resolveColorState()`.                                                                                                                                                                                                                             |
| [src/features/particles/wasm-bridge.ts](src/features/particles/wasm-bridge.ts)                     | `WasmKernel` — compiles/instantiates the embedded Wasm binary, binds TypedArray SoA views (`x`, `y`, `vx`, `vy`, `vxI`, `vyI`, `radius`, `radiusBubble`, `vs`, `opacity`, `opacityBubble`, `vo`, `flags`, `params[44]`, link/grab buffers), and handles `ensureCapacity()` / `dispose()`.                                                                            |
| [src/features/particles/wasm/particles.cpp](src/features/particles/wasm/particles.cpp)             | Freestanding C++20 Wasm physics + 64×64 contiguous cell-sorted spatial-grid kernel (`step()`, `resolve_overlap()`).                                                                                                                                                                                                                                                  |
| [src/features/particles/theme-palette.ts](src/features/particles/theme-palette.ts)                 | `getParticleThemePalette(themeId, isDark)` — resolves `THEMES` / `DEFAULT_THEME_ID` from [src/config/themes.ts](src/config/themes.ts) into `{ particleColors, lineColor, particleOpacity, lineOpacity, grabOpacity }`.                                                                                                                                               |
| [src/features/particles/defaults.ts](src/features/particles/defaults.ts)                           | `createDefaultConfig()` baseline configuration.                                                                                                                                                                                                                                                                                                                      |
| [src/features/particles/types.ts](src/features/particles/types.ts)                                 | `ParticlesConfig`, `ParticlesParams`, color, shape, move, and interactivity types.                                                                                                                                                                                                                                                                                   |
| [src/features/particles/utils.ts](src/features/particles/utils.ts)                                 | `hexToRgb`, `isInModeList`, `deepExtend`, and cached polygon vertex helpers.                                                                                                                                                                                                                                                                                         |

### Active Full-Screen `<canvas>`, Renderer & Loop

- **Container & Canvas:** `#particles-bg` is `position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden;` with `aria-hidden="true"`. Inside it, `ParticleBackground.astro` appends a single `<canvas class="particles-js-canvas-el">` (`width: 100%; height: 100%; display: block`).
- **Backing-Store Scaling (DPR):** `initRetina()` computes `pxRatio = Math.min(window.devicePixelRatio || 1, max_dpr)` (where `max_dpr` is `2` in `ParticleBackground.astro`), sets `canvasEl.width = Math.round(offsetWidth * pxRatio)` and `canvasEl.height = Math.round(offsetHeight * pxRatio)`, and scales size, speed, link distance, grab distance, bubble distance/size, and repulse distance by `pxRatio`. **All `kernel.x[i]`, `kernel.y[i]`, `mouse.pos_x`, and `mouse.pos_y` values are in canvas backing-store pixels (`0..canvasW`, `0..canvasH`), not CSS pixels.**
- **Single Animation Loop:** `ParticlesEngine.startLoop()` runs a single `requestAnimationFrame(this.loop)` (`TARGET_FRAME_MS = 1000 / 60`, `MAX_DT_MS = 50`, `dtScale = elapsed / TARGET_FRAME_MS`). The loop automatically stops on `document.hidden === true` (`visibilitychange`) or when `config.particles.move.enable === false` (e.g., `prefers-reduced-motion: reduce`), and resumes when visible.
- **Render Pipeline (`drawFrame`):**
  1. `syncDynamicParams(dtScale)` writes `COUNT`, `DT_SCALE`, pointer state, and bubble/repulse timers into `kernel.params`.
  2. `kernel.step()` integrates motion/opacity/size, runs the pointer interaction pass, and builds the spatial grid for `line_linked` / `attract` / `bounce`.
  3. Draws alpha-bucketed `line_linked` segments (`ALPHA_BUCKETS = 16`) and pointer `grab` lines.
  4. Draws particles via one of three paths:
     - **Uniform fast path** (`fastShape !== null && singleColorNoStroke && constantOpacity && !bubbleActive`) — single `fillStyle` + single `beginPath()`/`fill()` using `records[0].fillStyleStr` and `opacities[0]`.
     - **Bucketed single-color path** (`fastShape !== null && singleColorNoStroke`) — `PARTICLE_ALPHA_BUCKETS = 32`, reads `radiiBubble[i] >= 0 ? radiiBubble[i] : radii[i]` and `opacitiesBubble[i] >= 0 ? opacitiesBubble[i] : opacities[i]`, still using `records[0].fillStyleStr`.
     - **General per-record path** — iterates `records[i]` individually, switches `ctx.fillStyle` / `ctx.globalAlpha` only when `rec.fillStyleStr` or alpha changes, and supports mixed colors/shapes/strokes.

### Particle Cap, Density & Memory Budget

- **Initial Background Config (`ParticleBackground.astro`):**
  - `particles.number.value: 65`, `density: { enable: true, value_area: 900 }`
  - `line_linked: { enable: true, distance: 135, width: 1 }`
  - `size: { value: 2.8, random: true }`, `move: { speed: 1.2 }`
- **Dynamic Density Scaling (`densityAutoParticles()`):**
  - On init and every `handleResize()`, computes `area = (canvasEl.width * canvasEl.height) / 1000` (divided by `pxRatio * 2` when `retinaActive`), then computes `target = Math.round((area * value) / value_area)`.
  - Calls `pushParticles(Math.abs(diff))` or `removeParticles(diff)`.
  - **Important:** `removeParticles(nb)` currently truncates `this.records.length = Math.max(0, this.records.length - nb)` from the end of `records`.
- **Wasm Capacity:**
  - `ParticlesEngine.create()` allocates `WasmKernel.create(initialCount * 2)` (minimum `256`).
  - `kernel.ensureCapacity(required, activeCount)` doubles `maxParticles` and sets `maxLinks = Math.min(newMax * 24, 131072)` while snapshotting and restoring active SoA buffers.
  - Link indices (`linkA`, `linkB`, `grabIdx`) use `Uint16Array` (hard ceiling `65535` particles), while 60 FPS frame budget with `line_linked` enabled expects keeping total active particles bounded (see Section 5).

### Pointer Handlers

- `ParticleBackground.astro` configures `interactivity.detect_on: "window"`, `onhover: { enable: !reducedMotion, mode: "grab" }`, `onclick: { enable: false, mode: "push" }`.
- Because `#particles-bg` has `pointer-events-none`, DOM interactions on `#main-content` (`z-10`) remain unobstructed while `ParticlesEngine.attachListeners()` reads `pointermove`, `pointerdown`, `pointerleave`, `pointercancel`, and touch `pointerup` on `window`.
- Pointer coordinates are converted to backing-store pixels (`clientX * pxRatio`, `clientY * pxRatio` when `detect_on === "window"`, or `(clientX - rect.left) * pxRatio` when `detect_on === "canvas"`).
- **Important:** Because `onclick.enable` is `false` in `ParticleBackground.astro`, `attachListeners()` does not currently bind a `click` listener unless enabled or added via interaction hooks. Also, `ParticleBackground.astro` stores `activeEngine` in a module-local variable rather than `pJSDom`, so a tiny accessor/registry export will be needed when wiring external modules.

### Theme-Color Handling

- `ParticleBackground.astro` observes `class` and `data-theme` attribute changes on `document.documentElement` via `MutationObserver` and calls `applyCurrentTheme()` → `activeEngine.setColors(...)`.
- **Important:** `setColors()` currently loops over every `records[i]` and overwrites `color` and `fillStyleStr` (and `kernel.opacity[i]` when `!opacity.random`). When custom-colored emitted particles (e.g., portrait pixels) coexist with ambient particles, `setColors()` must skip particles marked with custom/preserved color metadata unless they explicitly opt into theme recoloring.

---

## 2. Non-Negotiable Invariant: Zero Duplicate Engines

When integrating portrait particles or any future particle-driven UI:

1. **Never** create a second `requestAnimationFrame` loop.
2. **Never** instantiate a second `ParticlesEngine` or `WasmKernel`.
3. **Never** mount an extra `<canvas>` for particles.
4. **Always** acquire and share the single active `ParticlesEngine` instance owned by `ParticleBackground.astro` (exposed via a small accessor such as `getActiveParticleEngine()` / `onParticleEngineReady(cb)` in `ParticleBackground.astro`, or registered into `pJSDom`).

---

## 3. Adapter / Bridge Pattern (`src/features/hero-portrait/particle-adapter.ts`)

Follow **DIP & OCP**: keep portrait sampling, DOM layout measurement, and domain payloads inside `src/features/hero-portrait/`, and translate them through a thin adapter into the particle engine's public contract.

### Target Adapter Responsibilities

1. **DOM → Canvas Coordinate Mapping via `getBoundingClientRect()`:**
   - Measure both the portrait host element (`portraitRect = portraitEl.getBoundingClientRect()`) and the active canvas (`canvasRect = engine.canvasEl.getBoundingClientRect()`).
   - Derive the current scale factor directly from the canvas (`scaleX = engine.canvasW / Math.max(1, canvasRect.width)`, `scaleY = engine.canvasH / Math.max(1, canvasRect.height)`)—avoid hardcoding DPR so mobile/zoom/retina stay exact.
   - Map each normalized or element-local sampled pixel `(localX, localY)` into canvas backing-store coordinates:
     ```ts
     const canvasX = (portraitRect.left - canvasRect.left + localX) * scaleX;
     const canvasY = (portraitRect.top - canvasRect.top + localY) * scaleY;
     ```
2. **Sampled Pixel & Payload Translation:**
   - Convert sampled RGB/hex pixel colors, initial anchor/scatter velocities, radius, and attached `ParticleContentPayload` metadata (e.g., project/skill/note card data for click-to-expand) into `EmittedParticlePoint[]`.
   - Call `engine.emitParticles(points)` to spawn them into the active background field.
3. **Interaction Bridging:**
   - Register `engine.setInteractionHooks({ onHover, onSelect })` to drive magnetic hover-hold, growth, and click-to-expand UI overlays from the adapter without embedding portrait UI logic inside `src/features/particles/`.
   - Return a cleanup handle (`dispose()`) that clears interaction hooks and releases emitted slots on view swap (`astro:before-swap` / unmount).

---

## 4. Minimal Additive Engine Extensions (`src/features/particles/`)

When ready to wire `hero-portrait` (or another interactive emitter), extend `ParticlesEngine` minimally via additive, backward-compatible methods—preserving default ambient behavior when unused.

### 4.1 `emitParticles(points: EmittedParticlePoint[]): EmittedParticleHandle`

- **Suggested Input Shape (`types.ts`):**
  - `x`, `y`: canvas backing-store coordinates (from the adapter).
  - `vx?`, `vy?`: optional initial velocity (defaults to gentle ambient drift or `0` if anchored/transitioning).
  - `anchorX?`, `anchorY?`: optional portrait home position (used for initial formation or resize re-alignment before releasing into the ambient field).
  - `radius?`, `opacity?`: CSS-scaled via `pxRatio` or pre-scaled values (document convention clearly at the adapter boundary—prefer CSS-px inputs scaled inside `emitParticles` or backing-store inputs consistently).
  - `color?`: `ParticleColorValue` (sampled portrait color); set `preserveColor: true` on `ParticleRecord` so `setColors()` on theme toggle leaves portrait colors intact (or maps them cleanly).
  - `groupId?`: tag identifying the emitter (e.g., `"hero-portrait"`) for clean removal/re-anchoring on resize or unmount.
  - `payload?: unknown`: opaque `ParticleContentPayload` attached to `ParticleRecord` (never interpreted by `ParticlesEngine`).
- **Engine Adjustments Needed:**
  1. **Fast-path guard in `evaluateFastPath()` / `drawFrame()`:** If any emitted particle carries a custom color (`preserveColor`) or heterogeneous radius/opacity, bypass `drawUniformFastParticles` / `drawBucketedSingleColorParticles` (force `singleColorNoStroke = false` while emitted records are active) so per-particle `fillStyleStr` is respected.
  2. **Density protection in `densityAutoParticles()`:** Count only ambient (non-emitted) slots toward `particles.number.density` adjustments, and remove only ambient slots on shrink so window resizes never silently truncate emitted portrait particles from the end of `this.records`.
  3. **Budget / Cap enforcement:** Enforce a configurable total particle ceiling (e.g., `maxTotalParticles`) before calling `kernel.ensureCapacity(...)`; trim or subsample excess points instead of growing unboundedly.

### 4.2 `setInteractionHooks(hooks: ParticleInteractionHooks | null): void`

- **Callbacks:**
  - `onHover?(hit: ParticleHitEvent | null)`: fired when the pointer enters/moves near or leaves an interactive (payload-bearing) particle within hit radius.
  - `onSelect?(hit: ParticleHitEvent)`: fired when a user clicks/taps an interactive particle (with `payload` attached).
- **Magnetic Hover-Hold, Growth & Click-to-Expand Behavior:**
  - **Hit Testing:** During pointer move / click (when `hooks` are registered), test pointer coordinates `(mouse.pos_x, mouse.pos_y)` against interactive emitted particles (spatial check in backing-store coords, taking into account `pxRatio`).
  - **Magnetic Hover-Hold & Growth:**
    - While an interactive particle is hovered, damp/hold its velocity (or softly spring it toward the pointer / anchor) in JS before or after `kernel.step()` (saving/restoring velocity on hover exit so it transitions back smoothly).
    - Drive smooth growth via `kernel.radiusBubble[idx]` and `kernel.opacityBubble[idx]` (the renderer already prioritizes `radiusBubble[i] >= 0 ? radiusBubble[i] : radius[i]`), resetting to `-1` on leave so ambient `grab` and other particles remain unaffected.
    - Respect `prefers-reduced-motion`: if motion is disabled, keep hover/select hit-testing and static highlight/expand working without velocity animation.
  - **Click-to-Expand (`onSelect`):**
    - Listen for `click` on `window` (when `hooks?.onSelect` is set, even if `config.interactivity.events.onclick.enable` is `false` for ambient `push`).
    - Only invoke `onSelect` when the click actually hits a payload-bearing particle and did not originate inside an interactive DOM control (e.g., `<a>`, `<button>`, `<input>`, dialog) at `z-10+` so normal page navigation and forms are never intercepted.
    - Note: Because `#particles-bg` has `pointer-events-none`, cursor feedback (`cursor: pointer`) on hover should be toggled cleanly by the adapter/hook only when a payload particle is hovered, or via the portrait overlay container.

---

## 5. Coordinate Alignment, Responsive Caps & 60 FPS Guardrails

### Mobile (`360px`) & Desktop (`1280px+`) Alignment + Resize

- **Portrait Re-Anchoring on Resize:**
  - `ParticlesEngine` already throttles `ResizeObserver` and `window` `resize` via `requestAnimationFrame` (`handleResize()`).
  - Expose a resize notification callback or hook (or listen in the adapter to `ResizeObserver` on the portrait element + `window` `resize` after `requestAnimationFrame`) so anchored/forming portrait particles re-read `portraitEl.getBoundingClientRect()` and `canvasEl.getBoundingClientRect()` and smoothly update their target positions when breakpoints shift between `360px` single-column and `1280px+` multi-column layouts.
- **Zero Horizontal Overflow (`360px` Baseline):**
  - `#particles-bg` is `fixed inset-0 overflow-hidden`, so particle coordinates never expand document `scrollWidth`. Still, clamp emitted anchor coordinates within `[radius, canvasW - radius]` and `[radius, canvasH - radius]`.

### Particle Budget & 60 FPS Performance

- **Keep `max_dpr: 2`:** Never raise `max_dpr` above `2`; high-DPR mobile GPUs otherwise fill 4×–9× pixels per frame.
- **Total Particle Budget (Ambient + Emitted):**
  - Baseline ambient density target is `65` (scaled by `value_area: 900`).
  - Cap portrait emissions responsively in the adapter before calling `emitParticles()`:
    - Mobile (`< 640px`, e.g. `360×800`): target **~80–140** emitted particles (total active `<= ~180–200`).
    - Desktop (`>= 1280px`): target **~180–300** emitted particles (total active `<= ~380–420`).
  - With `line_linked` active, keeping total active particles `<= ~400` ensures `WasmKernel.step()` + Canvas 2D batching stays comfortably under the `16.67ms` (60 FPS) frame budget on both mobile and desktop (avoiding `O(N²)` link saturation by keeping `line_linked.distance` at `135` CSS px).
- **Zero Per-Frame Allocations:**
  - Avoid allocating objects/arrays or calling `getBoundingClientRect()` inside `drawFrame()` / `loop()`. Cache `canvasRect` (invalidated on scroll/resize, just as `canvasRectDirty` already does in `engine.ts`).

### Progressive Enhancement & Accessibility

- `#particles-bg` is `aria-hidden="true"` and purely visual.
- Any interactive `ParticleContentPayload` exposed via `onSelect` **must** also be reachable via semantic HTML / keyboard navigation (e.g., accessible cards, buttons, or links inside the portrait feature DOM) so keyboard-only users, screen readers, and `prefers-reduced-motion` / JS-disabled visitors have full access to the same content.
