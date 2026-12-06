# AGENTS.md — Developer Portfolio (Astro + Tailwind CSS v4 + Vite+)

This repository is a mobile-first, SEO-optimized, multilingual personal developer portfolio featuring **About**, **Projects**, **Blog**, **Notes** (synced from an external GitHub repository), **Contact**, a FOUC-free **Dark/Light Mode** toggle, **one-click hot-swappable color themes** (each with light and dark variants), and **static i18n** (`en`, `hi`, plus curated global locales such as `ja` and `fr`).

Read and follow these instructions before exploring, planning, editing, or running commands.

## 1. Tech Stack & Rendering Strategy

- **Framework:** Astro (v7+, strict TypeScript) using **Static Site Generation (`output: 'static'`)** by default for maximum SEO and Core Web Vitals.
- **Islands Architecture & Progressive Enhancement:** Ship zero client JavaScript by default. Core reading, navigation, `<details>` TOCs, `LanguageSwitcher`, and form submission must remain usable even if JS fails or is disabled. Hydrate interactive islands only with `client:visible` or `client:idle` (avoid `client:load`). Opt into server rendering per-route (`export const prerender = false`) only when a dynamic API endpoint (e.g., Contact) is needed.
- **Internationalization (Astro Built-in i18n):** Static subfolder routing (`prefixDefaultLocale: false`, `trailingSlash: 'never'`) with zero runtime translation scripts:
  - **Tier 1 (Author-Native):** `en` (default, unprefixed) and `hi` (`/hi/...`).
  - **Tier 2 (Curated Static AI-Translated):** Pre-translated at authoring time into committed static files (e.g., `ja`, `fr`)—never call live translation APIs or inject third-party translation widgets at runtime.
  - **Tier 3 (Global Browser Translation):** Preserve clean native browser translation via accurate `<html lang>` and `translate="no"` (`notranslate`) on `<pre>`, `<code>`, CLI commands, and brand/repo identifiers.
- **Styling (Tailwind CSS v4 + Unified Token Files):** Use `@tailwindcss/vite` and `@tailwindcss/typography` with CSS-first configuration—**NEVER** install `@astrojs/tailwind` or create `tailwind.config.js`:
  - **`src/styles/fonts.css`:** Single unified file for all `@font-face` rules, font stacks (`--font-family-sans`, `--font-family-mono`, `--font-family-display`), fluid typography tokens, and script-scoped `:lang(...)` rules (`:lang(hi)`, `:lang(ja)`).
  - **`src/styles/colors.css`:** Single unified file for all hot-swappable color themes (`data-theme="<id>"`), each defining complete Light and Dark OKLCH semantic tokens.
  - **`src/styles/global.css`:** Wiring layer only—imports Tailwind v4, `@tailwindcss/typography`, `fonts.css`, and `colors.css`; defines `@custom-variant dark (&:where(.dark, .dark *));`; maps tokens via `@theme inline`; and binds `.prose` to semantic tokens.
  - **`src/features/theme/themes.ts`:** Typed manifest (`DEFAULT_THEME_ID`, `THEMES`) driving UI theme switching, pre-paint `meta[name="theme-color"]`, and multi-theme tests.
  - Prefer semantic token utilities and small `.astro` components over hardcoded colors/fonts, repetitive `dark:` utilities, or `@apply`.
- **Runtime & Toolchain:** Node.js `>= 22` and **Vite+ (`vp`)**.

## 2. Modular Feature Architecture & Strict Separation

Organize application code by **feature/domain** under `src/features/` while honoring Astro's mandatory top-level `src/pages/` and `src/content/` paths. Keep application source, committed tests, and generated logs strictly separated—**NEVER** place tests or logs inside `src/` or the repository root.

```text
portfolio/
├── src/                         # Application code ONLY (zero tests or logs)
│   ├── features/                # Feature/domain-sliced modules (SRP, high cohesion)
│   │   ├── theme/               # themes.ts manifest, ThemeToggle.astro, ThemeSwitcher.astro
│   │   ├── i18n/                # locales.ts, ui.ts, utils.ts, LanguageSwitcher.astro
│   │   ├── seo/                 # SeoHead.astro, jsonld.ts builders
│   │   ├── projects/            # ProjectCard.astro, queries & domain types
│   │   ├── blog/                # PostCard.astro, queries & reading-time helpers
│   │   ├── notes/               # NoteList.astro, title-fallback & publish-gate helpers
│   │   └── contact/             # ContactForm.astro, Zod validation, rate-limit & provider adapters
│   ├── shared/                  # Cross-feature UI primitives & layouts ONLY
│   │   ├── layouts/             # BaseLayout.astro, ArticleLayout.astro
│   │   └── ui/                  # Header.astro, Footer.astro, TagPill.astro, SkipLink.astro
│   ├── styles/                  # Unified manual-edit token files + Tailwind wiring
│   │   ├── fonts.css            # Unified typography, @font-face & :lang() script stacks
│   │   ├── colors.css           # Unified color presets w/ light + dark variants
│   │   └── global.css           # Tailwind v4 wiring layer (@theme inline + .prose)
│   ├── content.config.ts        # Zod schemas + glob() loaders (blog, projects, notes)
│   ├── content/
│   │   ├── blog/<locale>/       # Localized long-form articles (shared slugs per locale)
│   │   ├── projects/<locale>/   # 3–4 deep engineering case studies per locale
│   │   └── notes/               # GITIGNORED: synced from external GitHub notes repo
│   └── pages/                   # Astro file-based routes (default locale + [locale]/ + optional api/)
├── tests/                       # Committed test suites ONLY, grouped by layer
│   ├── fixtures/                # Shared Playwright fixtures (console/pageerror capture)
│   ├── unit/                    # Vitest unit tests (business logic, i18n parity, validation, helpers)
│   ├── integration/             # Vitest integration tests (Astro Container rendering, API/rate-limit flows)
│   ├── e2e/                     # Playwright cross-browser flows (360px overflow, themes, i18n, JS-off, contact)
│   ├── seo/                     # Metadata, hreflang, x-default, canonical, JSON-LD, sitemap & robots
│   └── a11y/                    # axe-core WCAG 2A/2AA audits (all themes × light + dark + locales)
├── logs/                        # GITIGNORED: isolated output subfolder per tool
│   ├── astro/                   # check.log, build.log
│   ├── links/                   # lychee.md, lychee-external.md
│   ├── unit/                    # results.json, coverage/ (unit + integration)
│   ├── playwright/              # results.json, report/, artifacts/
│   └── lighthouse/              # Mobile Performance, A11y, Best Practices & SEO audits
├── .github/workflows/           # ci.yml, deploy.yml, external-links.yml
├── docs/                        # Companion Notes-repo workflow template (not active CI)
├── .agents/skills/              # Modular multi-step workflow skills
├── vitest.config.ts
├── playwright.config.ts
└── .lighthouserc.json
```

Ensure `.gitignore` always excludes `logs/`, `src/content/notes/`, and `dist/`.

## 3. Repository Guidelines: Tooling, Build & Testing

### Tooling & Workspace Navigation

- **Toolchain / Package Manager:** Use **Vite+ (`vp`)** for all package management (`vp install`, `vp pm ci`, `vp add`, `vp add -D`) and task execution (`vp run`, `vp exec`) instead of raw `npm`, `pnpm`, or `yarn` commands.
- **Navigation & Workspaces:** Use `vp list --only-projects` (or `vp list --filter <project_name>`) to inspect workspace packages instead of scanning directories with `ls`.
- **Target Specific Packages:** Run package tasks directly using `vp run <package_name>#<script>` or `-C <path>` (e.g., `vp run @org/web#build` or `vp build -C apps/web`).

### Development & Build (Astro)

- **Dev Server:** Run `vp run dev` for Astro's dev server (or `vp dev` when invoking Vite directly).
- **Production Build & Preview:** Run `vp run build` (executes `astro build`) and `vp run preview` (executes `astro preview`) to verify production builds.
- **Code Quality:** Run `vp check` before finishing tasks to execute formatting, linting, and type-checking together (alongside `vp run test:check` for `.astro` diagnostics).

### Testing (Vitest & Full Verification Suite)

- **Unit & Integration Tests (Vitest):** Use `vp test run` (powered by Vitest in non-watch run mode) so agents never get stuck in watch mode.
  - Filter a specific test file: `vp test run <path/to/file.test.ts>`
  - Filter a workspace project: `vp test run --project <project_name>`
- **Production-Build Rule:** Always run link, E2E, SEO, accessibility, and Lighthouse checks against `./dist` or `vp run preview`—**NEVER** against a dev server.

| Command                            | Purpose                                                                               | Isolated Log Output    |
| :--------------------------------- | :------------------------------------------------------------------------------------ | :--------------------- |
| `vp run sync:notes`                | Shallow-clone or `git pull --ff-only` external GitHub notes into `src/content/notes`  | —                      |
| `vp run clean:logs`                | Wipe stale artifacts and recreate all five `logs/` subfolders                         | `logs/*`               |
| `vp check`                         | Fast Vite+ formatting, linting, and TypeScript check                                  | —                      |
| `vp run test:check`                | TypeScript and `.astro` diagnostics (`bash -o pipefail` + `tee`)                      | `logs/astro/check.log` |
| `vp run test:build`                | Production SSG build + Zod Content Collection validation                              | `logs/astro/build.log` |
| `vp run test:links`                | Offline `lychee` check for internal routes, anchors, and note images                  | `logs/links/lychee.md` |
| `vp test run` / `vp run test:unit` | Vitest unit tests (core logic, i18n parity, validation) & coverage                    | `logs/unit/`           |
| `vp run test:integration`          | Vitest integration tests (feature boundaries, Container API, endpoints)               | `logs/unit/`           |
| `vp run test:e2e`                  | Playwright cross-browser (`Chromium`, `Firefox`, `WebKit`) + `360×800` + JS-off flows | `logs/playwright/`     |
| `vp run test:seo`                  | Playwright metadata, `hreflang`, canonical, JSON-LD, `robots.txt`, sitemap            | `logs/playwright/`     |
| `vp run test:a11y`                 | Playwright + `@axe-core/playwright` WCAG 2A/2AA across themes, modes & locales        | `logs/playwright/`     |
| `vp run test:lighthouse`           | Lighthouse CI mobile audits across core templates                                     | `logs/lighthouse/`     |
| `vp run test:all`                  | Clean logs + execute the full verification pipeline                                   | All `logs/*` folders   |

## 4. Core Engineering Guardrails

### SOLID, Semantic HTML & Version Control Discipline

- **SOLID Design:**
  - **Single Responsibility (SRP):** Keep every `.astro` component, helper, and service module small and focused on one responsibility; separate data querying/validation from presentation.
  - **Open/Closed (OCP):** Extend themes, locales, and content types through typed registries (`THEMES`, `LOCALES`, Zod collections) rather than modifying core layout/routing logic.
  - **Liskov Substitution (LSP):** Keep swappable adapters (e.g., mail providers, storage/rate-limit stores, collection mappers) strictly conformant to shared TypeScript contracts.
  - **Interface Segregation (ISP):** Define narrow, minimal component prop and service interfaces—never pass bloated god-objects or unused props.
  - **Dependency Inversion (DIP):** Inject or abstract external I/O (email transport, rate limiter, content loaders) behind TypeScript interfaces so business logic stays decoupled and unit-testable.
- **Semantic HTML5:** Always use meaningful landmarks and elements (`<header>`, `<nav>`, `<main>`, `<article>`, `<section>`, `<aside>`, `<footer>`, `<figure>`, `<figcaption>`, `<time>`, `<details>`) instead of generic `<div>` wrappers. Include a keyboard-accessible skip-to-content link, a single `<h1>` per page, and strictly sequential headings.
- **Version Control Discipline:** Use feature/fix branches (`feat/<scope>`, `fix/<scope>`, `refactor/<scope>`, `ci/<scope>`) merged via PRs; write small, atomic Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `ci:`, `chore:`); never commit secrets, `.env` files, synced notes, or `logs/`.

### Content, GitHub Notes & Multilingual (i18n)

- **Projects:** Showcase 3–4 deep engineering case studies (problem, architecture/trade-offs, stack/outcomes, next refactors). **NEVER** add percentage skill bars.
- **GitHub Notes Schema:** Load `src/content/notes` with `glob()` (excluding `README.md` and `_drafts/**`). Keep `title` and `description` optional in Zod (`astro/zod`) with a fallback to the first `# Heading` or formatted filename, plus optional `lang` (default `'en'`).
- **SEO Thin-Content Gate:** Publish/index only notes opted in (`published: true` or inside `public/`). Mark scratchpads `noindex` and exclude them from `sitemap-index.xml`. Keep raw notes in their source language without mass auto-translation; link localized `/notes` indexes to canonical source URLs with a language badge.
- **Crawlable i18n Links & Formatting:** Build all internal links via `getRelativeLocaleUrl()`. Render `LanguageSwitcher.astro` with plain `<a href>` links to the **equivalent page**, labeled in native script (`English`, `हिन्दी`, `日本語`, `Français`) with **no country flags**. Never auto-redirect visitors based on `navigator.language` or `Accept-Language`. Format dates/numbers via `Intl.DateTimeFormat` / `Intl.NumberFormat`.

### Performance, Mobile-First UX, Accessibility & Cross-Browser

- **Mobile-First Grid/Flexbox (`360px` Baseline):** Build base single-column layouts with modern CSS Grid and Flexbox (`sm:`, `md:`, `lg:` scale-up). Maintain zero horizontal overflow (`scrollWidth <= innerWidth`) at `360×800` across every route and locale—including code- and table-heavy Notes (`prose prose-zinc dark:prose-invert max-w-none prose-pre:overflow-x-auto`, scrollable table wrappers, `overflow-wrap: anywhere` on inline `code` and URLs).
- **Ergonomics & Core Web Vitals:** Body `16–18px` (`1.6–1.75` line-height), fluid `clamp()` headings, `100dvh` (never `100vh`), `prefers-reduced-motion`, `>= 44×44px` tap targets (`48×48px` ideal, `>= 8px` gap), no hover-only critical UI, collapsed `<details>` mobile TOC, and Contact inputs with `type="email"`, `autocomplete="email"`, `>= 16px` font-size. Serve images via Astro `<Picture/>` (`avif`/`webp`, responsive `widths`, explicit `width`/`height`, `loading="lazy"` on offscreen images, preload LCP hero) and WOFF2 fonts with `font-display: swap` (`:lang(...)`-scoped for non-Latin scripts). Targets: `LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1`.
- **Built-In Accessibility:** Meet WCAG 2A/2AA contrast (`>= 4.5:1` text, `>= 3:1` UI), descriptive `alt` text on every non-decorative image, full keyboard navigation (`Tab`/focus-visible/skip-link), and accessible ARIA states on interactive controls.
- **Cross-Browser & Progressive Enhancement:** Verify layouts and interactive flows across **Chromium, Firefox, and WebKit**; avoid non-standard CSS/JS without safe fallbacks.
- **FOUC-Free Theme & Mode Controls:** Keep `html[data-theme]` and `html.dark` orthogonal, initialized pre-paint via `<script is:inline>` in `<head>` (`localStorage` + `prefers-color-scheme` / `DEFAULT_THEME_ID` fallbacks + synced `<meta name="theme-color">`), with `ThemeToggle`, `ThemeSwitcher`, and `LanguageSwitcher` reachable in 1 tap.

### Technical SEO

- Emit localized unique `<title>` (~60 chars), meta description (~155 chars), self-referencing `canonical` (on translated pages), reciprocal `hreflang` + `x-default` (translated versions only), OG (`og:locale`) / Twitter tags, and valid JSON-LD (`Person`, `BlogPosting`, `BreadcrumbList` with `inLanguage`).
- Generate localized `sitemap-index.xml` via `@astrojs/sitemap` (`i18n` config + filter excluding drafts/`noindex`/untranslated fallbacks) and keep `public/robots.txt` allowing CSS/JS crawling.

### Security, CI/CD & Continuous Monitoring

- **Input Validation & Sanitization:** Validate and sanitize all user inputs on **both client** (HTML5 attributes) and **server** (strict Zod schemas, length caps, control-char stripping, honeypot check) to prevent XSS and injection attacks. Never pass untrusted input into `set:html` or raw HTML/SQL strings (if a database is ever used, enforce strictly parameterized queries/prepared statements).
- **HTTPS, Auth & API Protection:** Enforce HTTPS everywhere (`HSTS`) and ship strict security headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `frame-ancestors 'none'`). Protect server/API endpoints with rate limiting, `Origin`/CSRF checks, and scoped token management via environment secrets. If authentication is ever added, hash passwords strictly with `Argon2id` or `scrypt` and store tokens in `HttpOnly; Secure; SameSite=Lax` cookies.
- **Automated CI/CD & Never Weaken Gates:** Use pinned `voidzero-dev/setup-vp@v1.22.0` + `vp pm ci`, gate production `deploy` on `needs: verify` (zero manual deploys), declare minimal `permissions:`, use fine-grained PATs, write `$GITHUB_STEP_SUMMARY` (`if: always()`), upload all five `logs/*` artifacts (`retention-days: 14`), and alert on `repository_dispatch` (`notes-updated`) failures. Never lower Lighthouse (`Performance >= 0.90`, `Accessibility >= 0.95`, `Best Practices >= 0.95`, `SEO >= 0.95`, `CLS <= 0.1`) or WCAG thresholds. Keep the external Notes-repo dispatch template in `docs/`—never inside `.github/workflows/`.
- **Continuous Production Monitoring:** Emit structured zero-PII JSON error logs (`{ level, event, status, timestamp }`) on server endpoints (strip emails/names/bodies), monitor uptime via automated post-deploy/scheduled health checks, monitor indexing/crawl errors in Google Search Console, and track privacy-friendly real-user Core Web Vitals (RUM, e.g., Cloudflare Web Analytics) without adding heavy client SDKs.

## 5. Agent Workflow & Workspace Skills

For non-trivial tasks, follow **Explore → Plan → Execute → Verify**:

1. **Explore:** Use `vp list --only-projects` (for workspaces) and inspect relevant feature modules before proposing changes.
2. **Plan:** List files to create/modify (respecting feature boundaries and SOLID) and confirm any missing personal metadata before editing.
3. **Execute:** Apply minimal, atomic edits respecting every boundary in this document.
4. **Verify:** Run `vp check` and targeted tests (`vp test run <file>`), then finish with `vp run test:all`, inspecting isolated files under `logs/` to resolve any failure before reporting completion.

Delegate full multi-step workflows to these workspace skills:

- **Scaffolding, feature architecture, semantic HTML, SEO & security:** @.agents/skills/build-portfolio/SKILL.md
- **Unified fonts & hot-swappable color themes (light + dark):** @.agents/skills/portfolio-theme/SKILL.md
- **Multilingual i18n, global translations & hreflang SEO:** @.agents/skills/portfolio-i18n/SKILL.md
- **Multi-layer testing (unit/integration/cross-browser E2E/SEO/a11y/LHCI) & isolated logging:** @.agents/skills/portfolio-testing/SKILL.md
- **GitHub Actions CI/CD, PR checks, Notes dispatch & health checks:** @.agents/skills/portfolio-github-actions/SKILL.md
