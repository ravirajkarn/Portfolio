---
name: portfolio-i18n
description: Configures Astro built-in i18n subfolder routing, typed UI dictionaries, a 3-tier global translation workflow (author-native en/hi, curated static AI-translated locales like ja/fr, and browser-translation-safe markup), multilingual SEO (hreflang/sitemap), script-scoped fonts, and multi-locale tests. Use when adding languages, translating content, or fixing i18n SEO/routing.
---

# Skill: Multilingual Portfolio & Global Translation (i18n)

Inherits all stack, Astro SSG, Tailwind v4 (`src/styles/{fonts,colors,global}.css`), Vite+ (`vp`), and `src/`/`tests/`/`logs/` invariants from root `AGENTS.md`. Keep translations 100% static (zero runtime translation APIs or third-party widget scripts that hurt mobile Core Web Vitals).

## 1. Input Resolution Gate

Check workspace first; if missing, ask once for:

- **Author-native locales:** Default `['en', 'hi']` (`en` as default unprefixed locale).
- **Curated global locales (Tier 2):** Which extra static languages to pre-translate (e.g., `['ja', 'fr']`, optional `es`/`de`).
- **Translation scope:** UI + core pages (`Home`, `About`, `Projects`, `Contact`) + featured Blog posts (recommended), or all Blog posts.
- **Optional suggestion banner:** Include a tiny, dismissible non-redirecting banner suggesting a matching supported locale via `navigator.languages`? (`yes`/`no`, default `no`).

## 2. Three-Tier Global Content Strategy

1. **Tier 1 — Author-Native (`en`, `hi`):** Written or directly reviewed by the author. Default locale (`en`) serves unprefixed (`/about`); `hi` serves at `/hi/about`.
2. **Tier 2 — Curated Static AI-Translated (`ja`, `fr`, etc.):** Translated offline/at authoring time (e.g., via Antigravity CLI) into committed static files in `src/i18n/ui.ts` and `src/content/{blog,projects}/<locale>/`.
   - **Never** translate dynamically at request/build time via external paid APIs or inject Google Translate widgets.
   - **Quality & SEO rule:** Translate the _entire_ page (metadata, headings, body, alt text, form errors)—never ship localized navigation wrapped around untranslated English body text as an indexed page.
   - Tag AI-translated Markdown with `translationStatus: 'ai-assisted'` (vs. `'native'`) so optional subtle disclosure notes can be shown cleanly.
3. **Tier 3 — Worldwide Fallback (Every Other Language):** Ensure clean native browser translation (Chrome, Safari, Edge, Firefox) for visitors outside configured locales by setting accurate `<html lang>` and adding `translate="no"` (plus `class="notranslate"`) to `<pre>`, `<code>`, CLI commands, repo identifiers, and personal/brand handles so browsers never corrupt code snippets.

## 3. Astro Routing, Sitemap & Typed Dictionaries

- **`astro.config.mjs`:**
  - Set `site`, `trailingSlash: 'never'`, and `i18n: { defaultLocale: 'en', locales: ['en', 'hi', 'ja', 'fr'], routing: { prefixDefaultLocale: false } }`.
  - Configure `@astrojs/sitemap` with matching BCP 47 `i18n.locales` (`{ en: 'en-US', hi: 'hi-IN', ja: 'ja-JP', fr: 'fr-FR' }`) and a `filter` excluding drafts, `noindex` pages, and untranslated fallback URLs.
- **`src/i18n/locales.ts`:** Single source of truth exporting `DEFAULT_LOCALE`, `LOCALES` (`code`, `bcp47`, `nativeLabel` in native script e.g. `English`, `हिन्दी`, `日本語`, `Français`, `dir: 'ltr' | 'rtl'`, `tier: 'native' | 'ai-assisted'`), and `Locale` union type.
- **`src/i18n/ui.ts`:** Typed UI dictionary (`satisfies Record<Locale, Record<string, string>>`) covering nav, buttons, theme controls, section headings, form labels/errors, SEO defaults, and fallback notices. Export `useTranslations(locale)`.
- **`src/i18n/utils.ts`:** Helpers built on `astro:i18n` (`getRelativeLocaleUrl`, `getAbsoluteLocaleUrl`) to:
  - Resolve current locale cleanly from `Astro.currentLocale`.
  - Map any current pathname to its equivalent translated URL in another locale (falling back to that locale's index only if a slug isn't translated).
  - Format dates and numbers using `Intl.DateTimeFormat(bcp47)` and `Intl.NumberFormat(bcp47)`.
- **Internal links rule:** Never hardcode root-relative links like `href="/about"` inside shared components—always use `getRelativeLocaleUrl(locale, 'about')` so visitors never drop back to English.

## 4. Content Collections & External GitHub Notes

- **Local collections (`blog`, `projects`):** Organize by locale subfolder (`src/content/blog/<locale>/<slug>.md`) using **identical slugs** across translations for clean `hreflang` pairing. Add `translationStatus: z.enum(['native', 'ai-assisted']).default('native')`.
- **External GitHub Notes (`src/content/notes/`):**
  - Do **not** mass auto-translate raw study notes into Tier 2 languages. Keep optional `lang: z.string().default('en')` in the `notes` Zod schema.
  - On localized `/<locale>/notes` index pages, show translated notes when present and link untranslated notes directly to their canonical source URL (e.g., `/notes/<slug>`) with a compact language badge (`EN` / `HI`).
  - If a localized fallback route is ever rendered for an untranslated note, display a localized banner, set `<link rel="canonical">` to the source-language URL, mark `<meta name="robots" content="noindex, follow">`, and omit it from `hreflang` and `sitemap-index.xml`.

## 5. Multilingual SEO, Script Fonts & Mobile UX (`360px`)

- **`BaseLayout.astro` / `SeoHead.astro`:**
  - Set `<html lang={bcp47} dir={dir}>` dynamically.
  - Emit reciprocal `<link rel="alternate" hreflang="<bcp47>" href="<absUrl>">` for **every actually translated version** of the current page (including itself) plus `hreflang="x-default"` pointing to `DEFAULT_LOCALE`. Never emit `hreflang` for untranslated slugs.
  - Translated pages are **self-canonical**. Localize `<title>`, meta description, Open Graph (`og:locale`, `og:locale:alternate`), image `alt`, and JSON-LD `inLanguage`.
- **Never auto-redirect:** Do not force-redirect visitors via `navigator.language` or cookies (breaks Googlebot crawling and locks out users who prefer English).
- **`src/components/LanguageSwitcher.astro`:**
  - Plain `<a href>` links (crawlable, zero JS required) linking to the **equivalent current page** in each locale.
  - Native language names only (`English`, `हिन्दी`, `日本語`, `Français`)—**never** use country flags.
  - Compact `<details>` dropdown or pill positioned cleanly in the header alongside `ThemeToggle` and `ThemeSwitcher`, enforcing `>= 44×44px` tap targets (`>= 8px` spacing) with zero horizontal overflow at `360×800`.
- **Script-scoped fonts (`src/styles/fonts.css`):**
  - Add `:lang(hi)` (Devanagari stack / unicode-range WOFF2) and `:lang(ja)` (clean system CJK stack such as `"Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif` or subsetted WOFF2) rules inside `src/styles/fonts.css` so English/French pages load **zero** extra CJK/Devanagari font bytes.
  - Adjust line-height slightly for Devanagari (`:lang(hi)`) and Japanese (`:lang(ja)`) prose where needed to prevent clipped diacritics (matras) or cramped kanji lines.

## 6. Authoring-Time Translation Workflow & Verification

When asked to add or update a Tier 2 locale (e.g., `ja` or `fr`):

1. Register the locale in `src/i18n/locales.ts`, `astro.config.mjs` (`i18n.locales` + `@astrojs/sitemap`), and `src/styles/fonts.css` (if non-Latin script).
2. Translate every key in `src/i18n/ui.ts` into natural, idiomatic native copy (avoid literal word-for-word translation).
3. Translate target `projects` and `blog` Markdown files into `src/content/{projects,blog}/<locale>/<same-slug>.md` with `translationStatus: 'ai-assisted'`, strictly preserving:
   - Exact filenames/slugs, YAML frontmatter keys, URLs, and image paths.
   - Fenced code blocks, inline code, CLI flags, API identifiers, and Markdown table syntax untouched.
   - Natural technical tone appropriate for developers in that language.
4. Ensure `tests/unit/i18n.test.ts` checks 100% UI key parity across all locales (zero missing/empty strings), and verify Playwright tests cover all locales (`360×800` overflow, `LanguageSwitcher` navigation, `<html lang>`, reciprocal `hreflang` + `x-default`, `translate="no"` on code blocks, sitemap alternates, and WCAG 2A/2AA).
5. Run `vp check && vp run test:all` and resolve any failures from `logs/` before reporting completion.
