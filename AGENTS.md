# AGENTS.md — Developer Portfolio (Astro + Tailwind CSS v4 + Vite+)

This repository is a mobile-first, SEO-optimized personal developer portfolio featuring **About**, **Projects**, **Blog**, **Notes** (synced from an external GitHub repository), **Contact**, a FOUC-free **Dark/Light Mode** toggle, and **one-click hot-swappable color themes** (each with light and dark variants).

Read and follow these instructions before exploring, planning, editing, or running commands.

## 1. Tech Stack & Rendering Strategy

- **Framework:** Astro (v7+, strict TypeScript) using **Static Site Generation (`output: 'static'`)** by default for maximum SEO and Core Web Vitals.
- **Islands Architecture:** Ship zero client JavaScript by default. Hydrate interactive UI islands only with `client:visible` or `client:idle` (avoid `client:load`). Opt into server rendering per-route (`export const prerender = false`) only if a Contact API endpoint is needed.
- **Styling (Tailwind CSS v4 + Unified Token Files):** Use `@tailwindcss/vite` and `@tailwindcss/typography` with CSS-first configuration—**NEVER** install `@astrojs/tailwind` or create `tailwind.config.js`:
  - **`src/styles/fonts.css`:** Single unified file for all `@font-face` rules, font stacks (`--font-family-sans`, `--font-family-mono`, `--font-family-display`), and fluid typography tokens.
  - **`src/styles/colors.css`:** Single unified file for all hot-swappable color themes (`data-theme="<id>"`), each defining complete Light and Dark OKLCH semantic tokens.
  - **`src/styles/global.css`:** Wiring layer only—imports Tailwind v4, `@tailwindcss/typography`, `fonts.css`, and `colors.css`; defines `@custom-variant dark (&:where(.dark, .dark *));`; maps tokens via `@theme inline`; and binds `.prose` to semantic tokens.
  - **`src/config/themes.ts`:** Typed manifest (`DEFAULT_THEME_ID`, `THEMES`) driving UI theme switching, pre-paint `meta[name="theme-color"]`, and multi-theme tests.
  - Prefer semantic token utilities and small `.astro` components over hardcoded colors/fonts, repetitive `dark:` utilities, or `@apply`.
- **Runtime & Toolchain:** Node.js `>= 22` and **Vite+ (`vp`)**.

## 2. Repository Structure & Strict Separation

Keep application source, committed tests, and generated logs strictly separated. **NEVER** place test files or log outputs inside `src/` or the repository root.

```text
portfolio/
├── src/                         # Application code ONLY (zero tests or logs)
│   ├── config/
│   │   └── themes.ts            # Hot-swappable color theme manifest (THEMES)
│   ├── content.config.ts        # Zod schemas + glob() loaders (blog, projects, notes)
│   ├── content/
│   │   ├── blog/                # Polished long-form articles (.md / .mdx)
│   │   ├── projects/            # 3–4 deep engineering case studies
│   │   └── notes/               # GITIGNORED: synced from external GitHub notes repo
│   ├── components/              # Header, Footer, ThemeToggle, ThemeSwitcher, ProjectCard, SeoHead
│   ├── layouts/                 # BaseLayout (FOUC-free theme + preset), ArticleLayout (mobile TOC)
│   ├── pages/                   # index, about, contact, projects/, blog/, notes/
│   └── styles/
│       ├── fonts.css            # Unified typography & @font-face (manual-edit friendly)
│       ├── colors.css           # Unified color presets w/ light + dark variants
│       └── global.css           # Tailwind v4 wiring layer (@theme inline + .prose)
├── tests/                       # Committed test suites ONLY, grouped by layer
│   ├── fixtures/                # Shared Playwright fixtures (console/pageerror capture)
│   ├── unit/                    # Vitest tests (plugins, fallbacks, schema helpers)
│   ├── e2e/                     # Playwright flows (360px overflow, themes, contact)
│   ├── seo/                     # Metadata, canonical, JSON-LD, sitemap & robots checks
│   └── a11y/                    # axe-core WCAG 2A/2AA audits (all themes × light + dark)
├── logs/                        # GITIGNORED: isolated output subfolder per tool
│   ├── astro/                   # check.log, build.log
│   ├── links/                   # lychee.md, lychee-external.md
│   ├── unit/                    # results.json, coverage/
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

- **Unit Tests (Vitest):** Use `vp test run` (powered by Vitest in non-watch run mode) so agents never get stuck in watch mode.
  - Filter a specific test file: `vp test run <path/to/file.test.ts>`
  - Filter a workspace project: `vp test run --project <project_name>`
- **Production-Build Rule:** Always run link, E2E, SEO, accessibility, and Lighthouse checks against `./dist` or `vp run preview`—**NEVER** against a dev server.

| Command                            | Purpose                                                                              | Isolated Log Output    |
| :--------------------------------- | :----------------------------------------------------------------------------------- | :--------------------- |
| `vp run sync:notes`                | Shallow-clone or `git pull --ff-only` external GitHub notes into `src/content/notes` | —                      |
| `vp run clean:logs`                | Wipe stale artifacts and recreate all five `logs/` subfolders                        | `logs/*`               |
| `vp check`                         | Fast Vite+ formatting, linting, and TypeScript check                                 | —                      |
| `vp run test:check`                | TypeScript and `.astro` diagnostics (`bash -o pipefail` + `tee`)                     | `logs/astro/check.log` |
| `vp run test:build`                | Production SSG build + Zod Content Collection validation                             | `logs/astro/build.log` |
| `vp run test:links`                | Offline `lychee` check for internal routes, anchors, and note images                 | `logs/links/lychee.md` |
| `vp test run` / `vp run test:unit` | Vitest unit tests (non-watch) and coverage                                           | `logs/unit/`           |
| `vp run test:e2e`                  | Playwright mobile (`360×800`) + desktop behavioral tests                             | `logs/playwright/`     |
| `vp run test:seo`                  | Playwright metadata, JSON-LD, canonical, `robots.txt`, sitemap checks                | `logs/playwright/`     |
| `vp run test:a11y`                 | Playwright + `@axe-core/playwright` WCAG 2A/2AA across all themes × light & dark     | `logs/playwright/`     |
| `vp run test:lighthouse`           | Lighthouse CI mobile audits across core templates                                    | `logs/lighthouse/`     |
| `vp run test:all`                  | Clean logs + execute the full 6-layer verification pipeline                          | All `logs/*` folders   |

## 4. Core Engineering Guardrails

### Content & External GitHub Notes

- **Projects:** Focus on 3–4 deep engineering case studies (problem, architecture/trade-offs, stack/outcomes, next refactors). **NEVER** add percentage skill bars.
- **GitHub Notes Schema:** Load `src/content/notes` with Astro's `glob()` loader (excluding `README.md` and `_drafts/**`). Keep `title` and `description` optional in Zod (`astro/zod`) with a fallback to the first `# Heading` or formatted filename.
- **SEO Thin-Content Gate:** Publish/index only notes explicitly opted in (`published: true` or inside a `public/` folder). Mark scratchpads `noindex` and exclude them from `sitemap-index.xml`.

### Mobile-First UX (`360px` Baseline), Fonts & Hot-Swappable Themes

- **Zero Horizontal Overflow:** Maintain `document.documentElement.scrollWidth <= window.innerWidth` at `360×800` across all pages—including code- and table-heavy Notes. Apply `prose prose-zinc dark:prose-invert max-w-none prose-pre:overflow-x-auto`, wrap Markdown tables in scrollable containers, and apply `overflow-wrap: anywhere` to inline `code` and URLs.
- **Ergonomics:** Body copy `16px–18px` (`1.6–1.75` line-height), fluid `clamp()` headings, `100dvh` (never `100vh`), `prefers-reduced-motion` support, `>= 44×44px` tap targets (`48×48px` ideal, `>= 8px` spacing), no hover-only critical UI, and mobile article TOCs inside a collapsed `<details>` element.
- **Contact Form:** Require `type="email"`, `autocomplete="email"`, and `>= 16px` input font size (prevents iOS Safari auto-zoom).
- **FOUC-Free Theme & Mode Controls:** Keep color preset (`html[data-theme="<id>"]`) and brightness mode (`html.dark`) orthogonal so every theme supports both light and dark variants. Initialize both via `<script is:inline>` in `<head>` from `localStorage` (`theme`, `theme-preset`, with `prefers-color-scheme` and `DEFAULT_THEME_ID` fallbacks) and sync `<meta name="theme-color">` pre-paint. Keep both `ThemeToggle.astro` and `ThemeSwitcher.astro` directly reachable in 1 tap (never hidden in a collapsed mobile menu).

### Technical SEO & Core Web Vitals

- Emit unique `<title>` (~60 chars), unique meta description (~155 chars), single `<h1>` with sequential headings, self-referencing `<link rel="canonical">`, Open Graph / Twitter metadata, and valid JSON-LD (`Person`, `BlogPosting`, `BreadcrumbList`).
- Generate `sitemap-index.xml` via `@astrojs/sitemap` (excluding drafts/`noindex`) and keep `public/robots.txt` allowing CSS/JS crawling.
- Serve images via Astro `<Picture/>` (`avif`/`webp`, responsive `widths`, explicit `width`/`height`) and WOFF2 fonts with `font-display: swap`.
- Maintain Core Web Vitals targets: `LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1`.

### Testing, Logging & CI/CD Security

- **Never weaken assertions:** Do not lower Lighthouse thresholds (`Performance >= 0.90`, `Accessibility >= 0.95`, `Best Practices >= 0.95`, `SEO >= 0.95`, `CLS <= 0.1`), skip WCAG rules, or suppress exit codes—fix the root cause.
- **Structured Runtime Logs (No PII):** Any Contact server endpoint error branch must emit structured JSON (`console.error(JSON.stringify({ level, event, status, timestamp }))`) with all PII (sender email, name, message body) stripped. Avoid heavy client-side error SDKs on static pages.
- **Gated Deploys & Least Privilege:** In GitHub Actions, use pinned `voidzero-dev/setup-vp@v1.22.0` + `vp pm ci`, and require production `deploy` jobs to declare `needs: verify`. Declare minimal explicit `permissions:`, use fine-grained PATs (never commit secrets), write Markdown summaries to `$GITHUB_STEP_SUMMARY` (`if: always()`), upload all five `logs/*` folders as separate artifacts (`if: always()`, `retention-days: 14`), and alert via GitHub Issue when automated `repository_dispatch` (`notes-updated`) rebuilds fail.
- **External Workflow Isolation:** Keep the companion Notes-repo dispatch template in `docs/`—never place it inside `.github/workflows/`.

## 5. Agent Workflow & Workspace Skills

For non-trivial tasks, follow **Explore → Plan → Execute → Verify**:

1. **Explore:** Use `vp list --only-projects` (for workspaces) and inspect relevant files and existing conventions before proposing changes.
2. **Plan:** List files to create/modify and confirm any missing personal metadata (name, GitHub/notes repo, hosting target) before editing.
3. **Execute:** Apply minimal, clean edits respecting every boundary in this document.
4. **Verify:** Run `vp check` and the relevant verification layer(s) (using `vp test run` for targeted unit checks), then finish with `vp run test:all`, inspecting isolated files under `logs/` to resolve any failure before reporting completion.

Delegate full multi-step workflows to these workspace skills:

- **Scaffolding, pages, Tailwind v4, SEO & Notes sync:** @.agents/skills/build-portfolio/SKILL.md
- **Unified fonts & hot-swappable color themes (light + dark):** @.agents/skills/portfolio-theme/SKILL.md
- **6-layer testing setup, isolated logging & failure triage:** @.agents/skills/portfolio-testing/SKILL.md
- **GitHub Actions CI/CD, PR checks & Notes dispatch:** @.agents/skills/portfolio-github-actions/SKILL.md
