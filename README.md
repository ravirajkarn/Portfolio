# Sumit Kumar — Developer Portfolio

**Live Site:** [ravirajkarn.github.io/Portfolio](https://ravirajkarn.github.io/Portfolio)

A bilingual (`en` / `hi`) static developer portfolio built with **Astro 7** and **Tailwind CSS v4**, engineered around three core pillars: a custom **C++20 WebAssembly interactive particle engine**, a **zero-bloat lazy-loading architecture**, and **transparent, verification-gated AI-assisted development**.

---

## 1. Interactive C++20 WebAssembly Particle Engine

Instead of shipping a heavy third-party JavaScript animation library, the background particle field runs on a custom freestanding **C++20 WebAssembly kernel** paired with a **Canvas 2D** renderer:

- **Zero-Runtime C++ → WebAssembly Core (`src/features/particles/wasm/particles.cpp`, `src/features/particles/wasm-bridge.ts`):** Compiled with zero `libc` or Emscripten runtime dependencies into a compact `9,807`-byte base64-embedded module (`src/features/particles/wasm/particles-bytes.ts`). Physics state uses Structure-of-Arrays (SoA) linear memory shared directly with TypeScript via TypedArray views, backed by a `64×64` cell-sorted spatial grid and `16` alpha-bucketed link lists.
- **Persistent Field & Portrait Disintegration (`engine.ts`, `LandingPortrait.astro`, `portrait-disintegrator.ts`):** One persistent `<canvas>` (`max_dpr: 2`, startup capacity pre-allocated to `200` mobile / `400` desktop slots, responsive base counts of `38` / `52` / `65`) survives page navigations via Astro View Transitions. On the landing page, the hero portrait holds for `9,000ms`, pre-samples pixels during browser idle time within responsive budgets (`80` / `115` / `145` particles), dissolves smoothly into the live field, morphs pixels from sampled RGB into OKLCH domain shades, and stays dissolved across route changes.
- **Calm, Accessible Interaction (`ParticleContentModal.astro`):** Interactive particles respond with weak-magnet hover attraction, flick-to-escape pointer release (`> 1.4 px/ms`), floating hover previews, and click-to-open native `<dialog>` cards—while automatically suppressing hover magnetism over links, buttons, forms, articles, `.prose` blocks, code blocks, and `ambient-only` reading routes (`/notes`, `/blog`, `/projects/*`), and honoring `prefers-reduced-motion`.
- **Live Theme-Synced Palettes (`ParticleBackground.astro`, `theme-palette.ts`, `session-palette.ts`):** A `MutationObserver` watches `html.dark` and `html[data-theme]` changes and updates both base theme palettes and contrast-safe OKLCH domain color bands live without respawning the engine.

---

## 2. Lazy-Loading & Zero-Bloat Performance Architecture

Every layer follows [`.agents/rules/performance-lazy-loading.md`](.agents/rules/performance-lazy-loading.md) to keep initial HTML payloads small and avoid unused client-side JavaScript:

- **Zero-Framework Static Core:** Core navigation, the unified Preferences Menu, site search modals, the contact form, and the particle runtime run on static Astro SSG HTML plus scoped vanilla TypeScript (with `AbortController` cleanup across View Transitions)—downloading zero client-side UI framework bundles on standard routes. (`@astrojs/react` is configured for optional interactive islands if needed.)
- **Deferred Simulation & Landing Code Splitting:** `ParticleBackground.astro` defers Wasm initialization via `requestIdleCallback`, and `LandingPortrait.astro` dynamically `import()`s the portrait disintegrator module only on `/` and `/hi/` so subpages download zero portrait-sampling code.
- **Sharded Lazy Decks (`shards.ts`, `domain-loader.ts`):** Zero inline JSON content manifests are embedded in HTML, and zero particle content endpoints are fetched on initial load or reading routes. Static content shards (`PARTICLE_SHARD_SIZE = 100` items under `/particles/<locale>/meta.json` and `/particles/<locale>/<domain>/<shard>.json`) are fetched on demand with in-flight deduplication only when a visitor hovers or clicks an unbound particle.
- **On-Demand Search Bundle (`src/features/search/client.ts`):** Pagefind's headless JavaScript and Wasm index are never loaded on page boot; they import lazily only when the search modal opens or the Notes search bar receives input.
- **Media, Rendering & FOUC Hygiene:**
  - The above-the-fold hero portrait uses `loading="eager"`, `fetchpriority="high"`, and `decoding="sync"` with explicit aspect dimensions (`CLS = 0`).
  - Below-the-fold images use Astro `<Picture />` (`avif` / `webp`, responsive widths), `loading="lazy"`, and `decoding="async"`; modal preview images assign `src` only when opened and clear it on close.
  - Off-screen card grids, galleries, and note lists apply CSS `content-visibility: auto` with `contain-intrinsic-size` estimates.
  - A synchronous pre-paint `<script is:inline>` in [`BaseLayout.astro`](src/layouts/BaseLayout.astro) resolves `light`/`dark` mode and `data-theme` before first paint (re-applied on `astro:after-swap`), while `:lang(hi)` typography rules in [`src/styles/fonts.css`](src/styles/fonts.css) scope Devanagari font stacks cleanly to Hindi routes.

---

## 3. AI-Assisted Workflow & Guardrails

This codebase is intentionally built using **transparent, human-directed AI collaboration** backed by codified constraints and automated verification:

- **Human-in-the-Loop Engineering:** Architecture, design direction, visual QA, and content remain human-driven. Multi-file, architectural, or cross-domain changes go through inspect-first, plan-before-edit review gates before any code is modified.
- **Codified Project Context ([`AGENTS.md`](AGENTS.md) & `.agents/`):** Repository invariants live alongside the code so every session adheres to consistent standards:
  - **Rules:** [`.agents/rules/semantic-html.md`](.agents/rules/semantic-html.md) (HTML5 landmarks, native `<dialog>`, `>= 44×44px` tap targets, sequential headings, no-JS parity) and [`.agents/rules/performance-lazy-loading.md`](.agents/rules/performance-lazy-loading.md) (zero-fetch boot, sharded decks, image/font hygiene, Wasm budgets).
  - **Skills:** [`build-portfolio`](.agents/skills/build-portfolio/SKILL.md), [`multilingual`](.agents/skills/multilingual/SKILL.md), [`portfolio-theme`](.agents/skills/portfolio-theme/SKILL.md), [`portfolio-testing`](.agents/skills/portfolio-testing/SKILL.md), and [`portfolio-github-actions`](.agents/skills/portfolio-github-actions/SKILL.md).
- **Automated Verification as the Source of Truth:** Every change is validated by:
  - `vp check` and `vp lint` (Astro formatting, type-aware `oxlint`, strict TypeScript).
  - Vitest unit & hygiene tests (`vite-plus/test`), including automated enforcement in [`tests/unit/theme.test.ts`](tests/unit/theme.test.ts) confirming 43-token parity across all theme blocks and zero raw hex/OKLCH literals, palette classes, or font overrides outside token files.
  - Multi-browser Playwright E2E suites across `mobile-chromium` (`360×800`), `desktop-chromium` (`1280×800`), and `desktop-firefox` (`1280×800`), plus `@axe-core/playwright` WCAG 2AA contrast and landmark audits across themes and modes.

---

## Key Features

- **Bilingual (`en` / `hi`) Subpath Routing:** Dedicated English routes (`/`, `/why-me`, `/about`, `/projects`, `/blog`, `/notes`, `/connect`) and mirrored Hindi routes (`/hi/*`) with route-preserving locale links, localized `Intl` formatting, and bilingual `hreflang` / canonical SEO tags.
- **Unified Multi-Theme & Typography System:** Single-file OKLCH light/dark color tokens in [`src/styles/colors.css`](src/styles/colors.css), single-file font stacks in [`src/styles/fonts.css`](src/styles/fonts.css), and `@theme inline` wiring in [`src/styles/global.css`](src/styles/global.css), controlled via [`PreferencesMenu.astro`](src/components/PreferencesMenu.astro) (Mode, Theme, Language) next to the permanently visible Search button:
  - **Catppuccin Frappé** (`catppuccin-frappe` — default)
  - **Catppuccin Mocha** (`catppuccin-mocha`)
  - **Catppuccin Macchiato** (`catppuccin-macchiato`)
  - **Frosted** (`frosted`)
  - **Glacier** (`glacier`)
  - **Tokyo Night** (`tokyo-night`)
  - **Tokyo Night Storm** (`tokyo-night-storm`)
- **Full-Text Search:** Site-wide Pagefind palette modal (`Ctrl`/`Cmd + K`) with deterministic section ranking plus scoped Notes-only full-text search on `/notes`.
- **Content & Build Pipelines:**
  - **GitHub Notes Sync (`scripts/sync-notes.sh`):** Syncs an external Obsidian Markdown + Canvas/Excalidraw vault into `src/content/notes/` with sanitized SVGs, wikilinks/backlinks graph navigation, and exclusion filtering.
  - **Hybrid Blog (`src/features/blog/`):** Supports `.md`, `.mdx`, and custom `.astro` pages unified under `/blog`, RSS (`/rss.xml`), and filtered sitemap generation (`@astrojs/sitemap`).
  - **Curated Projects (`scripts/sync-projects.ts`):** Build-time GitHub metadata & sanitized README sync preserving curated display order and emitting `SoftwareSourceCode` JSON-LD.
  - **Build-Time Instagram Gallery Sync (`scripts/sync-instagram.ts`):** Fetches Instagram media metadata at build time, caches local optimized images with `astro:assets`, and strips sensitive query params/tokens from static outputs.
  - **Progressive Contact Page (`/connect`):** Direct contact channels plus a Web3Forms contact form that works with or without JavaScript.
- **Unified Layout & Accessibility:** Cohesive `90rem` (`1440px`) responsive shell, zero horizontal overflow down to `360px`, semantic HTML5 landmarks, and verified WCAG 2AA contrast.

---

## Tech Stack

| Layer                  | Technology                                                                                                         |
| :--------------------- | :----------------------------------------------------------------------------------------------------------------- |
| **Framework & Output** | `astro` (`^7.4.14`, static SSG) + optional `@astrojs/react` (`^7.1.9`)                                             |
| **Toolchain**          | **Vite+ (`vp`)**, Node.js (`>=22.23.4`), `pnpm` (`12.23.0`), strict TypeScript                                     |
| **Styling**            | Tailwind CSS v4 (`@tailwindcss/vite`, `@tailwindcss/typography`), OKLCH CSS custom properties                      |
| **Content & Search**   | `@astrojs/mdx`, `@astrojs/rss`, `@astrojs/sitemap`, `@astrojs/markdown-satteri`, `pagefind`, `marked`, `lz-string` |
| **Particles**          | Freestanding C++20 WebAssembly + Canvas 2D (`src/features/particles/`)                                             |
| **Testing & A11y**     | Vitest (`vite-plus/test`), `@playwright/test` (`Chromium` & `Firefox`), `@axe-core/playwright`                     |

---

## Project Structure

```text
.
├── .agents/
│   ├── rules/                   # Semantic HTML5 & lazy-loading/performance guardrails
│   └── skills/                  # Portfolio, i18n, theme, testing & CI/CD skills
├── .github/workflows/
│   └── deploy.yml               # Unified sync, check, build & GitHub Pages workflow
├── scripts/                     # Build-time sync scripts (notes, instagram, projects)
├── src/
│   ├── assets/                  # Hero portrait & synced projects/instagram media
│   ├── components/              # Shared Astro UI (Header, PreferencesMenu, views)
│   ├── config/                  # Theme manifest re-exports (src/config/themes.ts)
│   ├── content/                 # Blog posts (.md/.mdx) & gitignored synced Obsidian notes
│   ├── features/
│   │   ├── blog/                # Hybrid .md/.mdx/.astro blog repository & layouts
│   │   ├── connect/             # Contact channels & progressive Web3Forms adapter
│   │   ├── instagram/           # Zod schema, asset loader & gallery component
│   │   ├── notes/               # Vault loader, graph builder, exclusions & Excalidraw SVG
│   │   ├── particles/           # Engine, shards, domain loader, portrait & wasm/ kernel
│   │   ├── projects/            # Curated config, README sanitizer & JSON-LD
│   │   ├── search/              # Headless Pagefind client, ranking & search UI
│   │   └── theme/               # Typed theme registry (THEMES, DEFAULT_THEME_ID)
│   ├── i18n/                    # Base-path helpers, locale config & UI translations
│   ├── layouts/                 # BaseLayout.astro (FOUC-free pre-paint script, SEO)
│   ├── pages/                   # EN routes, [locale]/ routes, RSS & particle JSON endpoints
│   └── styles/                  # fonts.css, colors.css, global.css
└── tests/
    ├── a11y/                    # Playwright + @axe-core/playwright specs
    ├── bench/                   # Vitest particle benchmarks
    ├── e2e/                     # Cross-browser E2E & layout consistency specs
    ├── fixtures/                # Shared Playwright error/console fixtures
    └── unit/                    # Vitest unit & token-hygiene specs
```

---

## Local Development & Verification Commands

### Prerequisites

- **Node.js** `>= 22.23.4`
- **pnpm** `12.23.0`
- **Vite+ (`vp`)**

Pre-compiled WebAssembly bytecode is committed at `src/features/particles/wasm/particles-bytes.ts` (derived from `src/features/particles/wasm/particles.cpp`), so no local C++/Wasm compiler toolchain is required to run or build the site.

### Commands

| Command                   | Purpose                                                                |
| :------------------------ | :--------------------------------------------------------------------- |
| `vp install` / `vp pm ci` | Install dependencies (`vp pm ci` uses frozen lockfile)                 |
| `vp run dev`              | Start Astro dev server (serves `dist/pagefind` locally when built)     |
| `vp run build`            | Build static site into `./dist` and generate Pagefind search index     |
| `vp run preview`          | Preview the built static output locally                                |
| `vp check`                | Format check, type-aware `oxlint`, and TypeScript check                |
| `vp lint`                 | Run lint rules across the repository                                   |
| `vp test run`             | Run Vitest unit and source-hygiene tests (`tests/unit/*.test.ts`)      |
| `vp run bench`            | Run particle engine Vitest benchmarks (`tests/bench/*.bench.ts`)       |
| `vp exec playwright test` | Run full E2E and WCAG 2AA accessibility suites against `astro preview` |
| `vp run sync:notes`       | Clone or reset-pull the Obsidian notes vault into `src/content/notes/` |
| `vp run sync:instagram`   | Sync Instagram posts & media (`INSTAGRAM_ACCESS_TOKEN`, `_USER_ID`)    |
| `vp run sync:projects`    | Sync curated GitHub repositories & READMEs (`GITHUB_TOKEN` optional)   |

---

## Customizing Themes & Fonts

1. **Fonts:** Edit [`src/styles/fonts.css`](src/styles/fonts.css) to change `--font-family-sans`, `--font-family-display`, `--font-family-mono`, or `:lang(hi)` script stacks cleanly without touching components.
2. **Colors:** Duplicate a `:root[data-theme="<id>"]` + `:root.dark[data-theme="<id>"]` block in [`src/styles/colors.css`](src/styles/colors.css) defining all 43 matching CSS custom properties.
3. **Register & Verify:** Register the new theme in [`src/features/theme/themes.ts`](src/features/theme/themes.ts), add English/Hindi labels in [`src/i18n/ui.ts`](src/i18n/ui.ts), add particle palette hexes in [`src/features/particles/theme-palette.ts`](src/features/particles/theme-palette.ts), and run `vp check`, `vp test run`, `vp run build`, and `vp exec playwright test` to confirm token parity and WCAG 2AA contrast.

---

## Deployment & License

- **Deployment:** Automated via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) using `voidzero-dev/setup-vp@v1.22.0` (`node-version: "24"`), triggered on pushes to `main`, `repository_dispatch` (`notes-updated`), monthly on the 1st (`0 2 1 * *`), and `workflow_dispatch`, publishing `./dist` to GitHub Pages.
- **License:** [MIT License](LICENSE) © 2025 Sumit Kumar.
