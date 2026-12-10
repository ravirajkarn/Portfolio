---
name: portfolio-i18n
description: Configures Astro built-in i18n subfolder routing, base-path-safe URL helpers, typed UI dictionaries, a 3-tier global translation workflow (author-native en/hi, curated static AI-translated locales like ja/fr, and browser-translation-safe markup), localized Sharded Lazy Decks particle endpoints, multilingual SEO (hreflang/sitemap), script-scoped fonts, and multi-locale tests. Use when adding languages, translating content, or fixing i18n SEO/routing.
---

# Skill: Multilingual Portfolio & Global Translation (i18n)

Inherits all stack, Astro SSG, Tailwind v4 (`src/styles/{fonts,colors,global}.css`), Vite+ (`vp`), Sharded Lazy Decks particles, and `src/`/`tests/`/`logs/` invariants from root `AGENTS.md` and `.agents/rules/`. Keep translations 100% static (zero runtime translation APIs or third-party widget scripts that hurt mobile Core Web Vitals).

## 1. Input Resolution Gate

Check workspace first; if missing, ask once for:

- **Author-native locales:** Currently `['en', 'hi']` (`en` as default unprefixed locale).
- **Curated global locales (Tier 2):** Which extra static languages to pre-translate (e.g., `['ja', 'fr']`, optional `es`/`de`).
- **Translation scope:** UI + core pages (`Home`, `About`, `Why Me`, `Projects`, `Notes`, `Blog`) + featured Blog posts (recommended), or all Blog posts.
- **Optional suggestion banner:** Include a tiny, dismissible non-redirecting banner suggesting a matching supported locale via `navigator.languages`? (`yes`/`no`, default `no`).

## 2. Three-Tier Global Content Strategy

1. **Tier 1 — Author-Native (`en`, `hi`):** Written or directly reviewed by the author. Default locale (`en`) serves unprefixed (`/about`, `/Portfolio/about` under a subpath base); `hi` serves at `/hi/about` (`/Portfolio/hi/about`).
2. **Tier 2 — Curated Static AI-Translated (`ja`, `fr`, etc.):** Translated offline/at authoring time (e.g., via Antigravity CLI) into committed static files in `src/i18n/ui.ts` and localized content files.
   - **Never** translate dynamically at request/build time via external paid APIs or inject Google Translate widgets.
   - **Quality & SEO rule:** Translate the _entire_ page (metadata, headings, body, alt text, particle UI strings, modal loading states)—never ship localized navigation wrapped around untranslated English body text as an indexed page.
   - Tag AI-translated Markdown with `translationStatus: 'ai-assisted'` (vs. `'native'`) so optional subtle disclosure notes can be shown cleanly.
3. **Tier 3 — Worldwide Fallback (Every Other Language):** Ensure clean native browser translation (Chrome, Safari, Edge, Firefox) for visitors outside configured locales by setting accurate `<html lang>` and adding `translate="no"` (plus `class="notranslate"`) to `<pre>`, `<code>`, CLI commands, repo identifiers, and personal/brand handles so browsers never corrupt code snippets.

## 3. Astro Routing, Base-Path Helpers, Sitemap & Typed Dictionaries

- **`astro.config.mjs`:**
  - Set `site`, `base` (when deployed under a subpath such as `/Portfolio`), `trailingSlash: 'ignore'`, and `i18n: { defaultLocale: 'en', locales: ['en', 'hi', ...], routing: { prefixDefaultLocale: false } }`.
  - When `@astrojs/sitemap` is configured, match BCP 47 `i18n.locales` (e.g., `{ en: 'en-US', hi: 'hi-IN', ... }`) and exclude drafts, `noindex` pages, `/particles/*.json` endpoints, and untranslated fallback URLs.
- **`src/i18n/base.ts`, `src/i18n/locales.ts`, `src/i18n/utils.ts`:**
  - Centralize supported locales (`DEFAULT_LOCALE`, `LOCALES`, `Locale` union type with `bcp47`, native script label e.g. `English`, `हिन्दी`, `dir: 'ltr' | 'rtl'`).
  - Resolve **every** internal route and static asset through `getLocalizedPath(locale, path)` and `withBase(path)` so subpath deployments (`/Portfolio/...`) never break and visitors never drop back to English.
  - Never double-prefix `astro:assets` `getImage().src` outputs (Astro already prepends `base`), and never append trailing slashes after `#` hash anchors (e.g., `/Portfolio/about#instagram-gallery`).
  - Provide locale-stripping slug resolution (`currentSlug`) so route checks—including `BaseLayout.astro`'s reading-route detection (`notes`, `notes/*`, `blog`, `blog/*`, `projects/*`)—behave identically across `/...` and `/<locale>/...`.
  - Format dates and numbers using `Intl.DateTimeFormat(bcp47)` and `Intl.NumberFormat(bcp47)`.
- **`src/i18n/ui.ts`:**
  - Typed UI dictionary covering navigation, theme controls, section headings, page metadata (`home`, `about`, `whyMe`, `projects`, `blog`, `notes`, `instagram`), particle UI strings (domain badges including `domains.pages`, `modalLoading`, portrait `alt`, Replay, Close), SEO defaults, and fallback notices.

## 4. Content Sources, External GitHub Notes & Sharded Particle Endpoints

- **External GitHub Notes (`src/features/notes/repository.ts` & `src/content/notes/`):**
  - Read exclusively via cached `getNotesGraph()` using **opt-out publishing** (`published !== false && draft !== true`) and deduplicated slugs.
  - Do **not** mass auto-translate raw study notes into Tier 2 languages. Keep optional `lang` metadata on notes; on localized `/<locale>/notes` index pages, link notes with a compact language badge (`EN` / `HI`) and canonical URL handling.
  - If a localized fallback route is rendered for an untranslated note, display a localized notice, set `<link rel="canonical">` to the source-language URL, mark `<meta name="robots" content="noindex, follow">`, and omit it from `hreflang` and `sitemap-index.xml`.
- **Curated Projects, Instagram & Blog:**
  - Keep identical slugs across locales for clean `hreflang` pairing (`getCuratedProjects()`, `getSyncedInstagramPosts()`, and `src/content/blog/`).
- **Localized Sharded Lazy Decks (`src/pages/particles/[locale]/` & `src/features/particles/`):**
  - Every supported locale automatically generates prerendered static JSON endpoints via `getLocaleParticleDecks(locale)` (`src/features/particles/shards.ts`):
    - `/Portfolio/particles/<locale>/meta.json` (`src/pages/particles/[locale]/meta.json.ts`)
    - `/Portfolio/particles/<locale>/<domain>/<shard>.json` (`src/pages/particles/[locale]/[domain]/[shard].json.ts`)
  - Keep `src/features/particles/site-pages.ts` (`buildSitePageDeckItems(locale)`) driven by `getLocalizedPath()` and `src/i18n/ui.ts` so every locale's `pages` shard has localized titles, `<= 160`-char summaries, and valid routes.
  - Ensure `ParticleContentModal.astro` emits `data-locale` and `data-particles-base-url` (zero inline JSON content manifests in HTML), calls `unbindRecordsOnLocaleChange()` in `domain-loader.ts` whenever the active locale changes (`en` ↔ `hi`) so persistent particles (`transition:persist="particles-bg"`) lazily re-bind from the new locale's shards on next hover/click, and keeps `LandingPortrait.astro` (`9000ms` default hold, `hasGroup("landing-portrait")` guard) cleanly persistent across locale switches.
  - Verify `BaseLayout.astro` sets `particleInteraction="ambient-only"` consistently on both default and localized reading routes (`/notes`, `/hi/notes`, `/projects/<slug>`, `/hi/projects/<slug>`, `/blog/*`, `/hi/blog/*`).

## 5. Multilingual SEO, Script Fonts & Mobile UX (`360px`)

- **`BaseLayout.astro` / SEO Metadata:**
  - Set `<html lang={bcp47} dir={dir}>` dynamically.
  - Emit reciprocal `<link rel="alternate" hreflang="<bcp47>" href="<absUrl>">` for **every actually translated version** of the current page (including itself) plus `hreflang="x-default"` pointing to `DEFAULT_LOCALE`. Never emit `hreflang` for untranslated slugs.
  - Translated pages are **self-canonical**. Localize `<title>`, meta description, Open Graph (`og:locale`, `og:locale:alternate`), image `alt`, and JSON-LD `inLanguage`.
- **Never auto-redirect:** Do not force-redirect visitors via `navigator.language` or cookies (breaks Googlebot crawling and locks out users who prefer English).
- **`LanguageSwitcher`:**
  - Plain `<a href>` links (crawlable, zero JS required) linking to the **equivalent current page** in each locale via `getLocalizedPath()`.
  - Native language names only (`English`, `हिन्दी`, `日本語`, `Français`)—**never** use country flags.
  - Positioned cleanly in `<header>` alongside `ThemeToggle` and `ThemeSwitcher`, enforcing `>= 44×44px` tap targets (`>= 8px` spacing) with zero horizontal overflow at `360×800`.
- **Script-scoped fonts (`src/styles/fonts.css`):**
  - Keep `:lang(hi)` (Devanagari stack / `unicode-range` WOFF2) and any Tier 2 non-Latin script (e.g., `:lang(ja)`) scoped inside `src/styles/fonts.css` so English/Latin pages download **0 bytes** of non-Latin font files.
  - Adjust line-height slightly for Devanagari (`:lang(hi)`) and CJK prose where needed to prevent clipped diacritics (matras) or cramped lines.

## 6. Authoring-Time Translation Workflow & Verification

When adding or updating a locale (e.g., updating `hi` or adding `ja`/`fr`):

1. Register the locale in `src/i18n/` (`locales.ts` / `utils.ts` / `ui.ts`), `astro.config.mjs` (`i18n.locales` + sitemap map if enabled), `src/pages/[locale]/` routes, and `src/styles/fonts.css` (if non-Latin script).
2. Translate every key in `src/i18n/ui.ts` into natural, idiomatic native copy—including particle domain labels (`domains.pages`, `modalLoading`), Replay/Close buttons, and portrait `alt` text (avoid literal word-for-word translation).
3. Translate target `projects` and `blog` Markdown files with `translationStatus: 'ai-assisted'`, strictly preserving:
   - Exact filenames/slugs, YAML frontmatter keys, URLs, and image paths.
   - Fenced code blocks, inline code, CLI flags, API identifiers, and Markdown table syntax untouched.
   - Natural technical tone appropriate for developers in that language.
4. Update and run tests (importing unit test primitives strictly from `vite-plus/test`, never direct standalone test-runner packages):
   - Verify 100% UI key parity across all locales (zero missing/empty strings).
   - Verify `tests/unit/particle-shards.test.ts` checks `buildShardMeta()` and localized `/Portfolio/...` `fallbackHref` for every configured locale, and `tests/unit/particle-domain-loader.test.ts` covers locale-switch unbinding.
   - Verify Playwright E2E and a11y specs cover all locales (`360×800` overflow, `LanguageSwitcher` navigation, `<html lang>`, reciprocal `hreflang` + `x-default`, `translate="no"` on code blocks, localized `/particles/<locale>/meta.json` lazy fetches, reading-route suppression on `/<locale>/projects/<slug>` & `/<locale>/notes`, and WCAG 2AA).
5. Run `vp check`, `vp lint`, `vp test run`, `vp run build`, and `vp exec playwright test`, confirming `dist/particles/<locale>/meta.json` and shard files emit cleanly for every locale before reporting completion.
