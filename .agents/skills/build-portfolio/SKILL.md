---
name: build-portfolio
description: Scaffolds and updates the mobile-first, SEO-optimized, multilingual Astro (SSG) + Tailwind CSS v4 developer portfolio following SOLID, feature-sliced architecture, semantic HTML5, Sharded Lazy Decks particles, progressive enhancement, security hardening, and Vite+ (vp). Use when building or modifying portfolio features, layouts, styles, SEO, particles, or data pipelines.
---

# Skill: Build Developer Portfolio

Inherits all stack, SOLID, semantic HTML5, feature-sliced directory (`src/features/` vs. `tests/` vs. `logs/`), i18n, mobile, SEO, security, performance, and CI invariants from root `AGENTS.md` and `.agents/rules/`. Do not duplicate or violate them.

## 1. Missing Inputs Gate

Before writing metadata-dependent files on a greenfield or unconfigured workspace, check existing config; if missing, ask once for:

- **Owner:** Name, 1-line positioning statement, GitHub username, LinkedIn URL, email, site/base URL (e.g., GitHub Pages `/Portfolio` base path or custom domain).
- **Locales:** Active author locales (currently `en`, `hi`; extensible to additional locales).
- **External sync sources:** Notes repo (`owner/notes-repo`), curated GitHub projects, Instagram sync token availability (`INSTAGRAM_ACCESS_TOKEN`).
- **Contact / Monitoring (optional):** Static form endpoint (if added) and privacy-friendly cookieless RUM provider or none.
- **Env check:** Verify Vite+ (`vp`) and Node `>= 22`.

## 2. Stack, Vite+ (`vp`), SOLID Feature Structure & Unified Styling

- **Vite+ (`vp`) rule:** Use `vp run <script>` (`vp run dev`, `vp run build`, `vp run preview`, `vp run sync:notes`, `vp run sync:projects`, `vp run sync:instagram`), `vp exec <bin>` (`vp exec astro ...`, `vp exec playwright test`), `vp test run` (importing strictly from `vite-plus/test`, never direct standalone test-runner packages), `vp add` / `vp add -D`, and `vp install` / `vp pm ci`. Run `vp check`, `vp lint`, and `vp test run` before finishing edits.
- **Packages:** Astro (strict TS, `output: 'static'`), `@tailwindcss/vite`, `@tailwindcss/typography`, `@astrojs/sitemap` (when enabled). **Never** install `@astrojs/tailwind` or create `tailwind.config.js`.
- **Feature-Sliced SOLID Organization:**
  - Group domain logic, components, types, Zod schemas, queries, and adapters under `src/features/<domain>/` (`particles`, `notes`, `projects`, `instagram`, `blog`, etc.).
  - Keep shared layouts in `src/layouts/` (`BaseLayout.astro`), reusable UI primitives in `src/components/`, global registries in `src/config/themes.ts`, and localization/base-path helpers in `src/i18n/{base,ui,utils}.ts`.
  - Keep every module single-responsibility (SRP), props narrow (ISP), registries open for extension (`THEMES`, `SITE_PAGES`, `PARTICLE_DECK_DOMAINS` — OCP), and external I/O behind typed adapters (DIP/LSP).
- **Astro i18n & Base-Path Safety (`astro.config.mjs` & `src/i18n/`):**
  - Configure `site`, `base` (when deployed under a subpath like `/Portfolio`), `trailingSlash: 'ignore'`, and `i18n: { defaultLocale: 'en', locales: ['en', 'hi'], routing: { prefixDefaultLocale: false } }`.
  - Resolve **all** internal URLs and static asset paths through `getLocalizedPath()` and `withBase()` (`src/i18n/utils.ts`, `src/i18n/base.ts`) without double-prefixing `astro:assets` `getImage().src` outputs. Delegate deep localization to `@.agents/skills/multilingual/SKILL.md`.
- **Unified Styling (Manual-Edit Friendly):**
  - **`src/styles/fonts.css`:** Single file owning `@font-face` (WOFF2 + `font-display: swap`), `--font-family-{sans,mono,display}`, fluid typography tokens, and `:lang(...)` script stacks (`unicode-range` scoped so English pages download `0 B` of non-Latin fonts).
  - **`src/styles/colors.css`:** Single file owning all hot-swappable color presets (`:root[data-theme="<id>"]` + `:root.dark[data-theme="<id>"]`) in OKLCH semantic tokens.
  - **`src/config/themes.ts`:** Typed manifest (`DEFAULT_THEME_ID`, `THEMES`) with light/dark `themeColor` hexes.
  - **`src/styles/global.css` (wiring layer only):** `@import "tailwindcss";`, `@plugin "@tailwindcss/typography";`, `@import "./fonts.css";`, `@import "./colors.css";`, `@custom-variant dark (&:where(.dark, .dark *));`, `@theme inline` token mapping, and `.prose` semantic bindings. Delegate palette/font edits to `@.agents/skills/portfolio-theme/SKILL.md`.

## 3. Data Pipelines, Content Sources & Sharded Particle Endpoints

Keep the site **100% Static Site Generated (SSG)** with zero runtime API keys, zero expiring third-party CDN image URLs, and build-time in-memory caching so 700+ to 10,000+ pages build fast:

- **Notes (`src/features/notes/repository.ts` & `src/content/notes/`):**
  - Synced locally and monthly from `ravirajkarn/Notes` via `vp run sync:notes` (shallow clone/pull into gitignored `src/content/notes/`).
  - Read exclusively through cached `getNotesGraph()` (single parse per build) using **opt-out publishing** (`published !== false && draft !== true`) with collision-deduplicated slugs and title fallback (`frontmatter.title` → first `# Heading` → formatted filename); automatically sharded into `dist/particles/<locale>/notes/<shard>.json` (`PARTICLE_SHARD_SIZE = 100`) with zero manual particle edits.
  - Keep notes in source language; localized `/notes` indexes link cleanly with language badges and canonical URLs.
- **Projects (`src/features/projects/` & `src/assets/projects/manifest.json`):**
  - Driven by curated `SELECTED_PROJECTS` + synced GitHub metadata/READMEs (`getCuratedProjects()`, strictly ordered by `displayOrder`), feeding into sharded JSON endpoints automatically with no 3-item cap. **No** percentage skill bars.
- **Instagram / Social (`src/features/instagram/` & `src/assets/instagram/manifest.json`):**
  - Synced at build time via `vp run sync:instagram` (`getSyncedInstagramPosts()`) using CI/local `INSTAGRAM_ACCESS_TOKEN` only; images are stored locally, optimized into 640px local WebP (and gallery AVIF/WebP) via `astro:assets` `getImage()`, and sharded into JSON endpoints automatically with no 2-item cap.
  - Validate manifest with Zod and fall back cleanly to committed fallback assets when the token is absent or rate-limited.
- **Blog (`src/content/blog/`):**
  - Typed posts with `title`, `description`, `pubDate`, `updatedDate?`, `tags[]`, `draft` (default `false`), and locale support. Automatically activates the `blog` particle domain once published posts exist.
- **Site Pages Registry (`src/features/particles/site-pages.ts`):**
  - Central typed registry (`buildSitePageDeckItems(locale)`) for Home, About Me, Why Me, Projects, Notes, Blog, and Instagram (`#instagram-gallery`).
- **Sharded Static Particle Decks (`src/features/particles/shards.ts` & `src/pages/particles/[locale]/`):**
  - Prerender compact static JSON endpoints (`meta.json.ts` and `[domain]/[shard].json.ts`, `PARTICLE_SHARD_SIZE = 100`) from cached `getLocaleParticleDecks(locale)` (pure `buildLocaleParticleDecks()` kept separate for unit tests).
  - **NEVER** add or restore inline HTML JSON content manifest scripts inside layouts/pages or legacy static manifest serializer modules.

## 4. Semantic HTML5, Layouts, Interactive Particles & Progressive Enhancement

- **Semantic Landmarks (`src/layouts/BaseLayout.astro`):**
  - Include `<SkipLink />` to `#main-content`, `<ParticleBackground />` (`aria-hidden="true"`, `transition:persist="particles-bg"`, `pointer-events-none fixed inset-0 z-0`), `<Header />` (`<header>` + `<nav aria-label="...">` + `<ul>`/`<li>`/`<a>`), `<main id="main-content">` (`z-10+`), `<Footer />` (`<footer>`), and `<ParticleContentModal />` (native `<dialog>`).
  - Use `<article>`, `<section>`, `<aside>`, `<figure>`, `<time>`, and `<details>` appropriately—never `<div>` navigation or custom `<div role="dialog">` modals.
  - `<head>`: Import `global.css`; set `<html lang={bcp47} dir={dir}>`; inject pre-paint `<script is:inline>` reading `localStorage.theme` (fallback `prefers-color-scheme: dark`) and `localStorage['theme-preset']` (validated against `THEMES`, fallback `DEFAULT_THEME_ID`) + syncing `<meta name="theme-color">`; re-sync on `astro:after-swap`.
  - Expose `particleInteraction?: "full" | "ambient-only"`, defaulting to `"ambient-only"` on locale-stripped reading routes (`notes`, `notes/*`, `blog`, `blog/*`, `projects/*`) and `"full"` on `/`, `/about`, `/why-me`, and `/projects`.
  - Long-form reading views wrap Markdown inside `<article class="prose ...">` with scrollable table wrappers, `overflow-wrap: anywhere` on inline code/links, collapsed `<details>` mobile TOC, and `translate="no"` on `<pre>`/`<code>`.
- **Interactive Particle System (`src/features/particles/`):**
  - Single persistent `ParticlesEngine` / `WasmKernel` / `<canvas>`, `max_dpr: 2`, startup Wasm pre-allocation (`200` mobile / `400` desktop), unified interactive base field (`~38` mobile / `~65` desktop), and zero-GC multi-color batching (`drawBatchedMultiColorCircles`).
  - Session-locked OKLCH domain color families (`session-palette.ts`, `portfolio-particle-hue` in `sessionStorage`, 5 theme-safe shades per domain via `oklchToHex()`) and zero-fetch-on-boot lazy shard binding (`domain-loader.ts`, Fisher-Yates decks, sticky bind-once, monotonic async race guards, `fallbackHref` fallback).
  - Weak-magnet hover (`< 0.9 px/ms`, `56px` engage) with flick-to-escape (`> 1.4 px/ms`, `72px` release, `250ms` cooldown) in `engine.ts` / `particle.ts` plus zone-level suppression over `article`, `.prose`, `pre`, `code`, interactive controls, and `[data-no-particle-magnet]`.
  - Landing-only `<LandingPortrait />` (`portrait-disintegrator.ts`): eager LCP `<Picture />`, `9000ms` default hold (`?portraitHoldMs` override), idle pre-sampling with decode guard, `400ms` cross-fade, `80 / 115 / 145` budgets, pause-safe `transitionClockMs` `1350ms` velocity settling + photo-to-domain OKLCH morphing, persistent across navigations with synchronous `hasGroup("landing-portrait")` return-navigation guard and Replay `<button>`.
  - Do **not** modify `wasm/particles.cpp` or `wasm/particles-bytes.ts` for JS/TS interaction or visual changes.
- **Progressive Enhancement Controls:**
  - `ThemeToggle`, `ThemeSwitcher`, and `LanguageSwitcher`: 1-tap reachable in header, `>= 44×44px` tap targets (`>= 8px` gap). `LanguageSwitcher` uses crawlable plain `<a href>` links in native script (no flags, no auto-redirects) so navigation works with zero JS.
  - Zero-JS default; never use `client:load` unless strictly required above the fold. Use `client:media`, `client:visible`, `client:idle`, or `requestIdleCallback` + dynamic `import()`.
- **SEO & Pages (`src/pages/`):**
  - Default locale (`index`, `about`, `why-me`, `projects/{index,[...slug]}`, `blog/{index,[...slug]}`, `notes/{index,[...slug]}`) + `[locale]/` localized equivalents.
  - Emit localized `<title>` (~60 chars), meta description (~155 chars), single `<h1>` + sequential headings, self-referencing `canonical`, reciprocal `hreflang` + `x-default`, OG (`og:locale`) / Twitter tags, JSON-LD (`Person` w/ `sameAs`, `BlogPosting`, `BreadcrumbList`, with `inLanguage`), `public/robots.txt`, and `@astrojs/sitemap` (excluding drafts/`noindex`).

## 5. Mobile-First (`360px`), Core Web Vitals & Security

- **Mobile-First Grid/Flexbox & Media:** Base `360px` single-column using CSS Grid/Flexbox; zero horizontal overflow across all locales; `16–18px` body (`1.6–1.75` line-height), fluid `clamp()` headings, `100dvh` (never `100vh`), `prefers-reduced-motion`, no hover-only critical UI. Serve images via Astro `<Picture/>` (`widths={[360, 640, 1024]}`, `formats={['avif', 'webp']}`, explicit `width`/`height`, `loading="lazy"` below the fold, `loading="eager"` + `fetchpriority="high"` on LCP hero only, on-demand modal `<img>` `src` cleared on close). Targets: `LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1`.
- **Security & Safe URLs:**
  - Validate all dynamic modal/particle links via `isSafeHref()` (`/` or `https://`), never pass user-controlled input to `set:html`, and never expose build tokens (`INSTAGRAM_ACCESS_TOKEN`, `GITHUB_TOKEN`, etc.) to client bundles.
  - If adding an interactive contact form or server endpoint (`export const prerender = false`), validate/sanitize inputs with Zod, include honeypot + per-IP rate limiting (`429`), verify `Origin`/CSRF, keep delivery behind a typed `ContactMailer` interface (DIP), log structured JSON with **zero PII**, and configure strict security headers (`CSP`, `HSTS`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`).

## 6. Execution Order & Verification

1. Ensure Astro + Tailwind v4 (`@tailwindcss/vite`, `@tailwindcss/typography`) and `vp` scripts are configured cleanly.
2. Keep `src/styles/{fonts,colors,global}.css`, `src/config/themes.ts`, `src/i18n/`, `src/layouts/BaseLayout.astro`, `src/features/{particles,notes,projects,instagram}/`, and `src/pages/particles/` aligned with SOLID boundaries and zero inline manifest bloat.
3. Build semantic, mobile-first localized pages and verify zero `<div>` landmark abuse, zero hardcoded colors/fonts, and single-prefix `withBase()` URLs.
4. Delegate theme/font tuning to `@.agents/skills/portfolio-theme/SKILL.md`, localization to `@.agents/skills/multilingual/SKILL.md`, testing to `@.agents/skills/portfolio-testing/SKILL.md`, and CI/CD to `@.agents/skills/portfolio-github-actions/SKILL.md`.
5. Confirm `vp check`, `vp lint`, `vp test run`, `vp run build`, and `vp exec playwright test` all pass with `0` errors, zero tests/logs exist in `src/` or root, and zero `/particles/*.json` fetches occur on initial load or reading routes.
