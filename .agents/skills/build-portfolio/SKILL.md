---
name: build-portfolio
description: Scaffolds and updates the mobile-first, SEO-optimized, multilingual Astro (SSG) + Tailwind CSS v4 developer portfolio following SOLID, feature-sliced architecture, semantic HTML5, progressive enhancement, security hardening, and Vite+ (vp). Use when building or modifying portfolio features, layouts, styles, SEO, or Content Collections.
---

# Skill: Build Developer Portfolio

Inherits all stack, SOLID, semantic HTML5, feature-sliced directory (`src/features/` vs. `tests/` vs. `logs/`), i18n, mobile, SEO, security, and CI invariants from root `AGENTS.md`. Do not duplicate or violate them.

## 1. Missing Inputs Gate

Before writing metadata-dependent files, check workspace; if missing, ask once for:

- **Owner:** Name, 1-line positioning statement, GitHub username, LinkedIn URL, email, domain (optional).
- **Locales:** Author-native (`en`, `hi`) + curated global Tier 2 locales (e.g., `ja`, `fr`).
- **Notes repo:** `owner/notes-repo`, visibility (`public`/`private`), frontmatter presence.
- **Contact backend:** Static service (Web3Forms/Formspree) OR single opt-in endpoint (`export const prerender = false`) on Cloudflare/Vercel.
- **Monitoring / RUM:** Privacy-friendly RUM provider (e.g., Cloudflare Web Analytics) or none.
- **Env check:** Verify Vite+ (`vp`) and Node `>= 22`.

## 2. Stack, Vite+ (`vp`), SOLID Feature Structure & Unified Styling

- **Vite+ (`vp`) rule:** Use `vp run <script>` (`vp run dev`, `vp run build`, `vp run preview`), `vp exec <bin>` (`vp exec astro ...`), `vp add` / `vp add -D`, and `vp install` / `vp pm ci`. Run `vp check` before finishing edits.
- **Packages:** Astro v7+ (strict TS, `output: 'static'`), `@tailwindcss/vite`, `@tailwindcss/typography`, `@astrojs/sitemap`. **Never** install `@astrojs/tailwind` or create `tailwind.config.js`.
- **Feature-Sliced SOLID Organization (`src/features/`):**
  - Group components, domain types, Zod schemas, queries, and service adapters by feature (`theme`, `i18n`, `seo`, `projects`, `blog`, `notes`, `contact`); keep only truly cross-feature shells/primitives in `src/shared/{layouts,ui}/`.
  - Keep every module single-responsibility (SRP), props narrow (ISP), registries open for extension (`THEMES`, `LOCALES` — OCP), and external I/O behind typed interfaces (`ContactMailer`, `RateLimiter` — DIP/LSP).
- **Astro i18n (`astro.config.mjs`):** Configure `site`, `trailingSlash: 'never'`, `i18n: { defaultLocale: 'en', locales: [...], routing: { prefixDefaultLocale: false } }`, and `@astrojs/sitemap` with matching `i18n` BCP 47 map + draft/`noindex` filter. Place locale metadata, dictionaries, and route helpers in `src/features/i18n/{locales,ui,utils}.ts`. Delegate deep localization to `@.agents/skills/portfolio-i18n/SKILL.md`.
- **Unified Styling (Manual-Edit Friendly):**
  - **`src/styles/fonts.css`:** Single file owning `@font-face` (WOFF2 + `font-display: swap`), `--font-family-{sans,mono,display}`, fluid typography tokens, and `:lang(...)` script stacks.
  - **`src/styles/colors.css`:** Single file owning all hot-swappable color presets (`:root[data-theme="<id>"]` + `:root.dark[data-theme="<id>"]`) in OKLCH semantic tokens.
  - **`src/features/theme/themes.ts`:** Typed manifest (`DEFAULT_THEME_ID`, `THEMES`) with light/dark `themeColor` hexes.
  - **`src/styles/global.css` (wiring layer only):** `@import "tailwindcss";`, `@plugin "@tailwindcss/typography";`, `@import "./fonts.css";`, `@import "./colors.css";`, `@custom-variant dark (&:where(.dark, .dark *));`, `@theme inline` token mapping, and `.prose` semantic bindings. Delegate palette/font edits to `@.agents/skills/portfolio-theme/SKILL.md`.

## 3. Content Collections (`src/content.config.ts`)

Use `defineCollection` (`astro:content`), `glob` (`astro/loaders`), `z` (`astro/zod`):

- **`blog` (`src/content/blog/<locale>/`):** `title`, `description`, `pubDate`, `updatedDate?`, `tags[]`, `draft` (default `false`), `translationStatus` (`'native' | 'ai-assisted'`). Keep identical slugs across locales.
- **`projects` (`src/content/projects/<locale>/`):** `title`, `summary`, `stack[]`, `repoUrl`, `liveUrl?`, `featured` (bool), `order` (num), `translationStatus`. Feature 3–4 deep engineering case studies. **No** percentage skill bars.
- **`notes` (`src/content/notes/`):**
  - Loader: `glob({ base: './src/content/notes', pattern: ['**/*.md', '!README.md', '!**/README.md', '!**/_drafts/**'] })`.
  - Forgiving schema: `title?`, `description?`, `lang` (default `'en'`), `tags` (default `[]`), `updated` (`z.coerce.date().optional()`), `published` (default `false`).
  - Title fallback helper in `src/features/notes/`: `frontmatter.title` → first `# Heading` → formatted filename.
  - **Thin-content & i18n SEO gate:** Generate/index only `published === true` (or restrict `glob` to `public/`). Keep raw notes in source language; localized `/notes` indexes link untranslated notes to canonical URLs with a language badge.
- **Local sync (`package.json`):** Add `"sync:notes"` to shallow-clone (`--depth 1`) or `git pull --ff-only` into `src/content/notes`. Keep `logs/`, `src/content/notes/`, `dist/` in `.gitignore`.

## 4. Semantic HTML5, Layouts, Features & Progressive Enhancement

- **Semantic Landmarks (`src/shared/layouts/` & `src/shared/ui/`):**
  - `BaseLayout.astro`: Include `<SkipLink />` to `#main-content`, `<Header />` (`<header>` + `<nav aria-label="...">`), `<main id="main-content">`, and `<Footer />` (`<footer>`). Use `<article>`, `<section>`, `<aside>`, `<figure>`, `<time>`, and `<details>` everywhere appropriate—no `<div>` soup.
  - `BaseLayout.astro` `<head>`: Import `global.css`; set `<html lang={bcp47} dir={dir}>`; inject `<script is:inline>` reading `localStorage.theme` (fallback `prefers-color-scheme: dark`) and `localStorage['theme-preset']` (validated against `THEMES`, fallback `DEFAULT_THEME_ID`) + syncing `<meta name="theme-color">` pre-paint; re-sync on `astro:after-swap` if View Transitions enabled.
  - `ArticleLayout.astro`: Wrap `<Content />` inside `<article class="prose prose-zinc dark:prose-invert max-w-none prose-pre:overflow-x-auto">`; scrollable Markdown table wrappers; `overflow-wrap: anywhere` on inline `code`/links; collapsed `<details>` mobile TOC; ensure `<pre>`/`<code>` carry `translate="no"` (`notranslate`).
- **Progressive Enhancement Controls (`src/features/{theme,i18n}/`):**
  - `ThemeToggle.astro`, `ThemeSwitcher.astro`, `LanguageSwitcher.astro`: 1-tap reachable in header, `>= 44×44px` tap targets (`>= 8px` gap). `LanguageSwitcher` uses crawlable plain `<a href>` links in native script (no flags, no auto-redirects) so it works with zero JS.
  - All internal links via `getRelativeLocaleUrl()`. Zero JS default; hydrate interactive islands only with `client:visible` or `client:idle`.
- **SEO (`src/features/seo/`):** `SeoHead.astro` + pure `jsonld.ts` builders emitting localized `<title>` (~60 chars), meta description (~155 chars), single `<h1>` + sequential headings, self-referencing `canonical`, reciprocal `hreflang` + `x-default` (translated versions only), OG (`og:locale`) / Twitter tags, and JSON-LD (`Person` w/ `sameAs`, `BlogPosting`, `BreadcrumbList`, with `inLanguage`). Add `public/robots.txt` (allow CSS/JS, reference `sitemap-index.xml`).
- **Pages (`src/pages/`):** Default locale (`index`, `about`, `contact`, `projects/{index,[...slug]}`, `blog/{index,[...slug]}`, `notes/{index,[...slug]}`) + `[locale]/` localized equivalents.

## 5. Mobile-First (`360px`), Core Web Vitals, Security & Monitoring

- **Mobile-First Grid/Flexbox & Media:** Base `360px` single-column using CSS Grid/Flexbox; zero horizontal overflow across all locales; `16–18px` body (`1.6–1.75` line-height), fluid `clamp()` headings, `100dvh` (never `100vh`), `prefers-reduced-motion`, no hover-only critical UI. Serve images via Astro `<Picture/>` (`widths={[360, 640, 1024]}`, `formats={['avif', 'webp']}`, explicit `width`/`height`, `loading="lazy"` below the fold, preload LCP hero) and WOFF2 fonts with `font-display: swap`. Targets: `LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1`.
- **Security & Input Validation (`src/features/contact/` & `public/_headers`):**
  - Client form: Native HTML5 validation (`required`, `maxlength`, `type="email"`, `autocomplete="email"`, `>= 16px` font-size) + hidden honeypot field; works via standard POST even without JS.
  - Server endpoint (if opted in with `export const prerender = false`): Validate and sanitize every field via a shared Zod schema in `src/features/contact/schema.ts` (strip control chars, reject HTML/script payloads, cap lengths), enforce per-IP rate limiting (`429`), check `Origin`/CSRF headers, invoke delivery through an injected `ContactMailer` interface (DIP), never use `set:html` on user input, and log errors strictly as structured JSON (`{ level, event, status, timestamp }`) with **zero PII**.
  - Security headers (`public/_headers` or host config): Configure HTTPS enforcement (`Strict-Transport-Security`), `Content-Security-Policy` (no unsafe external scripts), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `frame-ancestors 'none'`.
- **Continuous Monitoring:** Support optional privacy-friendly, cookieless RUM (e.g., Cloudflare Web Analytics script injected only in production when env token is present) without bloating JS bundles, and expose a lightweight static `/health.json` (or `/` check) for uptime monitors.

## 6. Execution Order & Verification

1. Init Astro + Tailwind v4 (`vp exec astro add tailwind`, `vp add -D @tailwindcss/typography`, `vp exec astro add sitemap`).
2. Scaffold `astro.config.mjs`, `src/styles/{fonts,colors,global}.css`, `src/features/{theme,i18n,seo,projects,blog,notes,contact}/`, `src/shared/{layouts,ui}/`, `src/content.config.ts`, `public/_headers`, `public/robots.txt`, `sync:notes`, and `.gitignore`.
3. Build semantic, mobile-first localized pages and verify zero `<div>` landmark abuse or hardcoded colors/fonts.
4. Delegate theme/font tuning to `@.agents/skills/portfolio-theme/SKILL.md`, localization to `@.agents/skills/portfolio-i18n/SKILL.md`, testing to `@.agents/skills/portfolio-testing/SKILL.md`, and CI/CD to `@.agents/skills/portfolio-github-actions/SKILL.md`.
5. Confirm `vp check` and `vp run test:all` exit `0`, zero tests/logs exist in `src/` or root, and `dist/sitemap-index.xml` includes localized alternates while excluding drafts/`noindex`.
