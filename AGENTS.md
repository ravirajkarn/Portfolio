# AGENTS.md — Developer Portfolio

This repository is a mobile-first, bilingual (`en`, `hi`), static Astro portfolio deployed to GitHub Pages under `/Portfolio`. It features **About**, **Why Me**, **Projects**, **Blog** (placeholder), **Notes** (Obsidian Markdown + Canvas/Excalidraw synced from an external GitHub vault), **Instagram** (build-time Unified Login sync), FOUC-free **Dark/Light Mode**, OKLCH semantic theming, and a **C++20 WebAssembly + Canvas 2D interactive particle system**.

Read this document and the scoped rules before exploring, editing, or running commands.

## 1. Tech Stack & Commands

- **Framework:** Astro `^7.4.14` (`output: 'static'`), strict TypeScript (`astro/tsconfigs/strict`), React `19` (`@astrojs/react`), Tailwind CSS v4 (`@tailwindcss/vite`, `@tailwindcss/typography`). Never install `@astrojs/tailwind` or create `tailwind.config.js`.
- **Runtime & Toolchain:** Node.js `>=22.23.4`, `pnpm` `12.23.0`, and **Vite+ (`vp`)**. Always use `vp` (`vp pm ci`, `vp install`, `vp add`, `vp run`, `vp check`, `vp test`, `vp exec`) instead of raw `npm`, `pnpm`, or `npx`.
- **Routing & Subpath (`astro.config.mjs`):**
  - `site: "https://ravirajkarn.github.io"`, `base: "/Portfolio"`, `trailingSlash: "ignore"`.
  - Astro i18n: `locales: ["en", "hi"]`, `defaultLocale: "en"`, `prefixDefaultLocale: false`.
- **Configured `package.json` Scripts:**
  - `vp run dev` / `vp run build` / `vp run preview` — Dev server, SSG production build (`./dist`), and preview server.
  - `vp run sync:notes` — Runs `bash scripts/sync-notes.sh` to clone/fast-forward pull Obsidian notes into `src/content/notes/`.
  - `vp run sync:instagram` — Runs `node scripts/sync-instagram.ts` to sync Instagram media/manifest into `src/assets/instagram/`.
  - `vp run sync:projects` — Runs `node scripts/sync-projects.ts` to sync curated GitHub repositories into `src/assets/projects/`.
  - `vp run bench` — Runs `vp test bench --run` (`tests/bench/**/*.bench.ts`).
- **Verification & Quality Gates:**
  - `vp check` — Runs formatting (`fmt.astro: true`), `oxlint` (`typeAware: true`, `typeCheck: true`, `vite-plus/prefer-vite-plus-imports`), and TypeScript checking (`vite.config.ts`).
  - `vp test run` — Runs Vitest unit tests (`tests/unit/**/*.test.ts`) in non-watch mode. Always import test primitives from `vite-plus/test`, never directly from `vitest`.
  - `vp exec playwright test` — Runs E2E (`tests/e2e/**/*.spec.ts`) and axe-core accessibility (`tests/a11y/**/*.spec.ts`) against `vp exec astro preview --ignore-lock --host 127.0.0.1 --port 4322` (`http://127.0.0.1:4322/Portfolio/`). Never target a dev server for E2E/a11y checks.
  - Playwright projects (`playwright.config.ts`): `mobile-chromium` (`360×800`), `desktop-chromium` (`1280×800`), `desktop-firefox` (`1280×800`, `e2e/` only). Reports and failure artifacts write to `logs/playwright/`.

## 2. Repository Architecture

Keep application code (`src/`), build scripts (`scripts/`), committed tests (`tests/`), and generated outputs (`dist/`, `logs/`, synced assets/notes) strictly separated.

```text
.
├── .agents/rules/               # Scoped semantic HTML & performance guardrails
├── .github/workflows/deploy.yml # Single CI + GitHub Pages deployment workflow
├── docs/specs/                  # Technical specs (hero-particle-disintegration.md)
├── public/                      # Static icons and avatar SVG
├── scripts/                     # Build-time sync scripts (notes, instagram, projects)
├── src/
│   ├── assets/
│   │   ├── instagram/           # Synced manifest.json & gitignored media/
│   │   └── projects/            # Synced manifest.json & gitignored images
│   ├── components/              # Shared Astro UI (Header, ThemeToggle, LanguageSwitcher, views)
│   ├── config/themes.ts         # DEFAULT_THEME_ID & THEMES manifest
│   ├── content/notes/           # GITIGNORED: Obsidian vault cloned by sync:notes
│   ├── features/
│   │   ├── instagram/           # Zod schema, Vite asset loader repository, gallery, particles
│   │   ├── notes/               # Disk vault loader, graph builder, exclusions, Markdown/Excalidraw renderer
│   │   ├── particles/           # C++20 Wasm kernel, TS physics engine, portrait disintegrator, modal
│   │   └── projects/            # SELECTED_PROJECTS manifest, Zod schema, repo queries, README sanitizer, JSON-LD
│   ├── i18n/                    # base.ts (withBase), locales.ts, ui.ts, utils.ts
│   ├── layouts/BaseLayout.astro # Shared shell (head/meta/theme init/particles/header/footer)
│   ├── pages/                   # Default locale routes, [locale]/ routes, notes-assets/[...asset].ts
│   └── styles/                  # fonts.css, colors.css, global.css (@theme inline + .prose)
└── tests/
    ├── a11y/                    # Playwright + @axe-core/playwright specs
    ├── bench/                   # Vitest benchmarks
    ├── e2e/                     # Playwright cross-browser & mobile overflow specs
    ├── fixtures/                # Shared Playwright console/pageerror fixtures
    └── unit/                    # Vitest unit tests
```

Never commit `dist/`, `logs/`, `src/content/notes/`, `src/assets/instagram/media/`, `src/assets/projects/*` images, `.astro/`, or `.env*` secrets (all excluded in `.gitignore`; committed `manifest.json` files remain tracked as build fallbacks).

## 3. Core Engineering Guardrails & Scoped Rules

Follow these cross-cutting architecture rules alongside the dedicated files in `.agents/rules/` and `docs/specs/`:

- **Semantic HTML5:** Strictly follow `.agents/rules/semantic-html.md` on every `.astro` file (`<header>`, `<nav>` with `<ul>/<li>/<a>`, `<main id="main-content">`, `<footer>`, skip link, single `<h1>`, sequential headings, `<button type="button">` vs `<a href>`, `<time>`, descriptive `alt`).
- **Performance & Lazy Loading:** Strictly follow `.agents/rules/performance-lazy-loading.md` for `client:media` / `client:visible` / `client:idle` hydration, `<Picture />` (`avif`/`webp`, explicit `width`/`height`), `content-visibility: auto`, and `:lang(...)` font scoping. Maintain zero horizontal overflow (`scrollWidth <= innerWidth`) at `360×800`, `>= 44×44px` tap targets, and `100dvh` (`min-h-dvh`).
- **SOLID & Feature Boundaries:** Separate data/parsing/sanitization modules (TypeScript, unit-tested in `tests/unit/`) from `.astro` presentation templates. Extend locales, themes, and curated projects via typed manifests rather than branching inside layouts.
- **Base-Path & Routing Safety (`src/i18n/`):**
  - Always resolve internal links and root-relative public assets through `withBase()` (`src/i18n/base.ts`) or `getLocalizedPath()` / `getEquivalentLocaleUrl()` (`src/i18n/utils.ts`) so routes work identically under `/Portfolio/`.
  - Render `LanguageSwitcher.astro` as static crawlable `<a href>` links in native script (`English`, `हिन्दी`) with no country flags and no `navigator.language` auto-redirects. Format dates/numbers with `Intl.DateTimeFormat` / `Intl.NumberFormat`.
- **Styling & FOUC-Free Themes (`src/styles/` + `src/config/themes.ts` + `BaseLayout.astro`):**
  - Define font stacks/tokens in `src/styles/fonts.css`, OKLCH light/dark palette tokens in `src/styles/colors.css`, and `@theme inline` + `@custom-variant dark` + `.prose` rules in `src/styles/global.css`. Prefer semantic utilities (`bg-page`, `text-ink`, `text-accent`, `border-border-subtle`) over hardcoded colors or repeated `dark:`.
  - Preserve the pre-paint `<script is:inline>` in `BaseLayout.astro` that sets `html.dark`, `html[data-theme]`, and `<meta name="theme-color">` on both initial load and `astro:after-swap` view transitions.

## 4. Subsystems & Content Rules

### Interactive Particles & Landing Portrait (`src/features/particles/`)

- Follow `docs/specs/hero-particle-disintegration.md` alongside these non-negotiable engine invariants:
  - Modify TS/Astro modules directly (`engine.ts`, `particle.ts`, `shards.ts`, `site-pages.ts`, `domain-loader.ts`, `session-palette.ts`, `ParticleBackground.astro`, `LandingPortrait.astro`, `portrait-disintegrator.ts`, `ParticleContentModal.astro`); **do not** edit `wasm/particles.cpp` or `wasm/particles-bytes.ts` for JS/TS interaction or visual tweaks, and **never** create a second `ParticlesEngine`, `WasmKernel`, `requestAnimationFrame` loop, or `<canvas>`.
  - **Sharded Lazy Decks & Zero HTML Bloat:** Static endpoints `src/pages/particles/[locale]/meta.json.ts` and `src/pages/particles/[locale]/[domain]/[shard].json.ts` (`PARTICLE_SHARD_SIZE = 100`) are built once per build via cached `getLocaleParticleDecks()` (`shards.ts` + `site-pages.ts`). Never embed inline content JSON in HTML or auto-fetch `/particles/*.json` on initial page load or reading routes; bind items lazily on interaction via `domain-loader.ts` (in-flight deduplication, Fisher-Yates shuffled shard decks, sticky bind-once, and `fallbackHref` recovery).
  - **Runtime Physics, Colors & Reading Suppression:** Keep site-wide persistence (`transition:persist="particles-bg"`), `max_dpr: 2`, startup `WasmKernel` pre-allocation (`200` mobile / `400` desktop), unified interactive base particles (`~38` mobile / `~65` desktop), zero-GC multi-color batching (`drawBatchedMultiColorCircles`), and `evaluateFastPath()` / `densityAutoParticles()` protection. Use session-locked OKLCH domain color families (`session-palette.ts`, `portfolio-particle-hue` in `sessionStorage`, 5 theme-safe shades per domain) synced live with `getParticleThemePalette()` and `setDomainColors()`. Preserve weak-magnet hover with flick-to-escape (`engine.ts` / `particle.ts`) and two-layer reading suppression: `BaseLayout.astro`'s `particleInteraction?: "full" | "ambient-only"` prop (defaulting to `"ambient-only"` on locale-stripped `notes`, `notes/*`, `blog`, `blog/*`, and `projects/*`) plus `INTERACTIVE_DOM_SELECTOR` zone suppression.
  - **Landing Portrait Disintegration (`LandingPortrait.astro`, `portrait-disintegrator.ts`):** Strictly landing-page only (`src/pages/index.astro` and `src/pages/[locale]/index.astro`) with `9000ms` default hold (`?portraitHoldMs` override), idle pre-sampling with decode guard, `80 / 115 / 145` budgets, `400ms` CSS cross-fade, clamped `transitionClockMs` reveal gating, exponential velocity settling, and photo-to-domain OKLCH morphing. Check `hasGroup("landing-portrait")` synchronously on mount/swap to persist dissolved state across navigations without flashing or double-bursting; keep `#particle-content-dialog`, `#particle-hover-pill`, and Replay accessible, and respect `prefers-reduced-motion`.

### GitHub Notes (`src/features/notes/`, `scripts/sync-notes.sh`)

- `sync:notes` shallow-clones/pulls the external Obsidian vault into `src/content/notes/`. Notes are read via `node:fs` (`vault.ts`) rather than Astro Content Collections.
- Enforce `exclusions.ts`: never publish hidden dot-paths (`.git`, `.obsidian`, `.trash`), `Assets/`, `_drafts/`, `node_modules/`, or `README.md`.
- `src/features/notes/repository.ts` (`buildNotesGraph()`) is the **single source of truth** for published notes across Note routes and particle shards, using opt-out rules (`published !== false && draft !== true`).
- Sanitize rendered Obsidian Canvas/Excalidraw SVG colors/elements (`excalidraw.ts`), serve non-Markdown vault assets safely through `src/pages/notes-assets/[...asset].ts`, and wrap prose/code/tables for zero overflow at `360px`.

### Instagram Sync & Gallery (`src/features/instagram/`, `scripts/sync-instagram.ts`)

- Unified Login (SUAT) build-time sync only: read `INSTAGRAM_ACCESS_TOKEN`, `INSTAGRAM_USER_ID`, and optional `INSTAGRAM_API_VERSION` (default `v27.0`) strictly in Node—never expose via `PUBLIC_*` or client bundles.
- Default host is `https://graph.facebook.com` (auto-switch to `https://graph.instagram.com` for `IGAA*` tokens). Always query `<host>/<version>/<INSTAGRAM_USER_ID>/media` (never `/me/media`), authenticate via `Authorization: Bearer` header, strip any `access_token` query params before logging or following `paging.next`, validate via Zod (`schema.ts`), and persist local media files rather than expiring CDN URLs in `manifest.json`.
- If `INSTAGRAM_ACCESS_TOKEN` is absent, exit cleanly and preserve the committed `manifest.json` fallback.

### Curated GitHub Projects (`src/features/projects/`, `scripts/sync-projects.ts`)

- `SELECTED_PROJECTS` (`projects.config.ts`, validated by `schema.ts`) is the **single source of truth**. Preserve exact array-index `displayOrder` (`0, 1, 2...`) everywhere—never sort by stars, name, or `updated_at`.
- Render the "Visit Site" action **only** when `liveUrl` in `SELECTED_PROJECTS` is a valid `https://` URL (never fall back to GitHub's `homepage` field).
- Read optional `GITHUB_TOKEN` strictly in Node (never `PUBLIC_*`), sanitize rendered README HTML with `sanitizeReadmeHtmlBlock()` (`render.ts`), emit `SoftwareSourceCode` + `BreadcrumbList` JSON-LD (`seo.ts`), and keep offline/cached fallback behavior intact.

## 5. SEO, Security & CI/CD

- **Metadata & SEO:** `BaseLayout.astro` emits canonical URLs, bilingual `hreflang` + `x-default`, and Open Graph tags (with `noindex, follow` support). Project detail pages emit JSON-LD via `buildProjectDetailJsonLd()`. Keep untrusted HTML/Markdown sanitized before rendering (`set:html` is restricted to sanitized README/Note HTML and escaped JSON-LD).
- **CI/CD (`.github/workflows/deploy.yml`):**
  - Single workflow (`Build & Deploy Portfolio`) triggered by `push` (`main`), `repository_dispatch` (`notes-updated`), monthly `schedule` (`0 2 1 * *`), and `workflow_dispatch`.
  - Runs with minimal permissions (`contents: read`, `pages: write`, `id-token: write`), `actions/checkout@v7`, `voidzero-dev/setup-vp@v1.22.0` (`node-version: "24"`), `vp pm ci`, `sync:notes`, `sync:instagram`, `sync:projects` (`PROJECTS_PAT || GITHUB_TOKEN`), `vp check`, `vp run build`, `$GITHUB_STEP_SUMMARY` (`if: always()`), and `if: ${{ !env.ACT }}` Pages artifact upload/deploy. Keep this as the sole Pages deployment workflow.

## 6. Agent Workflow & Scope Guardrails

- **Strict Scope Discipline:** Modify only files directly required by the prompt. Never perform unrequested refactors, file renames, cleanups, or speculative abstractions.
- **Plan-Before-Edit Gate:** If a task touches more than 3 files, modifies shared architecture (`BaseLayout.astro`, `src/features/particles/`, `.github/workflows/deploy.yml`), or spans multiple domains, present a brief file-by-file plan and wait for user confirmation before editing.
- **Verification Gate:** Run `vp check`, `vp test run`, and `vp run build` after code changes—plus `vp exec playwright test` for UI, layout, or accessibility changes—and report exact command outputs and counts. Never claim passing checks without running them after the final edit.
