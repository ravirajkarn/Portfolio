---
name: portfolio-testing
description: Scaffolds, executes, and triages the multi-layer production-build testing suite (unit, integration, cross-browser E2E, progressive enhancement, security validation, SEO, semantic landmarks, WCAG a11y, Lighthouse) and isolated per-tool logging for the Astro portfolio using Vite+ (vp). Use when creating tests, configuring runners, running verification, or debugging failures.
---

# Skill: Robust Portfolio Testing & Isolated Logging

Inherits `AGENTS.md` boundaries and `.agents/rules/semantic-html.md`. Enforce strictly:

1. **Production builds only:** Run link, E2E, SEO, a11y, and Lighthouse tests exclusively against `./dist` or `vp exec astro preview`—**never** `astro dev` or bare `vp dev`/`vp build`.
2. **Strict isolation:** App in `src/`; tests in `tests/{fixtures,unit,integration,e2e,seo,a11y}/`; gitignored outputs strictly in `logs/{astro,links,unit,playwright,lighthouse}/`. Nothing writes to project root.
3. **Preserve exit codes:** Wrap stdout-logged commands (`astro check`, `astro build`) in `bash -o pipefail -c '... 2>&1 | tee ...'`.
4. **No weakened assertions:** Fix root causes; never lower thresholds, skip WCAG/best-practice rules, drop browsers, or silence failures.
5. **Clean runs:** Run `vp run clean:logs` before `vp run test:all`.

## 1. Dependencies & Runner Configs

Install missing dev deps via `vp add -D @playwright/test @axe-core/playwright @lhci/cli` (using Vite+ `vite-plus/test` rather than standalone test-runner installs), plus cross-browser engines (`vp exec playwright install --with-deps chromium firefox`). Confirm `lychee` locally if running link checks (CI uses `lycheeverse/lychee-action@v2`).

- **`vite.config.ts` (`test` block):** `include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts']`, `benchmark.include: ['tests/bench/**/*.bench.ts']` (always import test primitives strictly from `vite-plus/test`).
- **`playwright.config.ts`:**
  - `testDir: './tests'`, `testMatch: ['e2e/**/*.spec.ts', 'a11y/**/*.spec.ts']`, `outputDir: './logs/playwright/artifacts'`.
  - `fullyParallel: true`, `forbidOnly: !!process.env.CI`, `retries: process.env.CI ? 1 : 0`.
  - Reporters: `[process.env.CI ? 'github' : 'list']`, `['html', { outputFolder: './logs/playwright/report', open: 'never' }]`, and `['json', { outputFile: './logs/playwright/results.json' }]`.
  - `use`: `baseURL: 'http://127.0.0.1:4322'`, `trace: 'on-first-retry'`, `screenshot: 'only-on-failure'`.
  - `webServer`: `command: 'vp exec astro preview --ignore-lock --host 127.0.0.1 --port 4322'`, `url: 'http://127.0.0.1:4322/Portfolio/'`, `reuseExistingServer: false`, `timeout: 30_000`.
  - **Cross-browser projects:**
    - `mobile-chromium` (`devices['Pixel 7']`, viewport `360×800`) — full suite (`e2e`, `a11y`).
    - `desktop-chromium` (`devices['Desktop Chrome']`, viewport `1280×800`) — full suite.
    - `desktop-firefox` (`devices['Desktop Firefox']`, viewport `1280×800`) — `e2e/**/*.spec.ts`.
- **`.lighthouserc.json`:**
  - `collect`: `staticDistDir: './dist'`, `numberOfRuns: 3`, `url`: core routes (`index`, `about`, `projects`, `blog`, `notes`, `contact` + one non-Latin localized route such as `hi/index.html` or `ja/index.html`).
  - `assert.assertions`: `categories:performance >= 0.9`, `categories:accessibility >= 0.95`, `categories:best-practices >= 0.95`, `categories:seo >= 0.95`, `cumulative-layout-shift <= 0.1` (all `error`); `largest-contentful-paint <= 2500` (`warn`).
  - `upload`: `{ target: 'filesystem', outputDir: './logs/lighthouse' }`.

## 2. Multi-Layer Test Matrix (Required Specs)

- **L1 — Static & Schemas:** `vp run sync:notes` (if configured) → `vp check` → `vp run test:check` (`vp exec astro check`) → `vp run test:build` (`vp exec astro build` validating Zod schemas & `getStaticPaths`).
- **L2 — Links & Assets:** `lychee --offline --root-dir ./dist` → `logs/links/lychee.md` (every localized route, anchor, and note asset). Optional `vp run test:links:external` → `logs/links/lychee-external.md`.
- **L3 — Unit (`tests/unit/`):** Vite+ tests (`vp test run`, importing strictly from `vite-plus/test`) covering pure domain logic:
  - `particle-shards.test.ts`: deterministic chunking (`PARTICLE_SHARD_SIZE = 100`), `buildShardMeta()`, opt-out notes, projects `displayOrder`, and base-path-safe `href` checks.
  - `particle-domain-loader.test.ts`: zero-fetch boot, in-flight deduplication, shuffled shard queues + Fisher-Yates draws, sticky bind-once, `unbindRecordsOnLocaleChange()`, and `fallbackHref` fallback.
  - `particle-session-palette.test.ts`: `portfolio-particle-hue` persistence in `sessionStorage`, evenly spaced domain hues, 5 OKLCH shades per domain via `oklchToHex()`, and light/dark bounds.
  - `particles.test.ts` & `particles-interactive.test.ts`: Wasm kernel/spatial grid, startup pre-allocation (`200` mobile / `400` desktop), weak-magnet (`< 0.9 px/ms`, `56px`) & flick-to-escape (`> 1.4 px/ms`, `72px`, `250ms` cooldown), `revealAt` velocity pinning, exponential velocity settling (`1350ms`), photo-to-domain OKLCH morph + mid-morph theme toggle + batch handoff, and reading-zone suppression.
  - `notes.test.ts`, `sync-projects.test.ts`, `sync-instagram.test.ts`: opt-out notes vault graph & XSS sanitization, project `displayOrder` & `liveUrl` rules, Unified Login (`SUAT`) Instagram sync & schema validation.
  - Optional UI/contact additions: `src/i18n/ui.ts` 100% key parity across locales and Zod validation tests when interactive endpoints are added.
- **L4 — Integration (`tests/integration/`):** Vite+ tests (`vp test run tests/integration`) testing feature boundaries:
  - Astro Container API tests verifying semantic HTML5 landmarks (`<header><nav aria-label><ul>`, `<main>`, `<article>`, `<footer>`), zero `<navbar>` or `div.navbar` containers, descriptive `alt` attributes, and localized rendering on core feature components.
  - Contact API endpoint integration tests (if opted in): mock injected `ContactMailer` & `RateLimiter` (DIP) to assert `200` valid flow, `400` invalid/XSS rejection, `403` bad `Origin`, `429` rate limit, and structured zero-PII JSON error logs on transport failure.
- **L5 — Fixtures, Cross-Browser E2E & Progressive Enhancement (`tests/fixtures/`, `tests/e2e/`):**
  - `fixtures/base.ts`: Fail on unexpected `pageerror`/`console.error`; attach `current-url.txt` + console logs via `testInfo.attach()` on failure.
  - `e2e/particles-interactive.spec.ts`: Using `?portraitHoldMs=300`, assert zero inline HTML content manifests, zero `/particles/*.json` fetches on initial boot or reading routes (`notes`, `notes/*`, `blog`, `blog/*`, `projects/*`), lazy shard binding on hover/click, portrait settling/morphing to canonical session hex colors, `/ -> /about -> /` persistence with zero double-burst, **Replay** cleanup, `prefers-reduced-motion: reduce` static fallback, and `javaScriptEnabled: false` progressive enhancement.
  - `e2e/notes.spec.ts` & `e2e/mobile-layout.spec.ts`: Assert `scrollWidth <= innerWidth` at `360×800` across core and note/project routes, `>= 44×44px` tap targets, and `translate="no"` on `<pre>`/`<code>`.
  - `e2e/theme-toggle.spec.ts`: Verify one-click reachability, `.dark` toggle, `THEMES` (`html[data-theme]`), `localStorage` persistence across `page.reload()`, pre-paint sync, and zero `pageerror`.
  - `e2e/i18n-switcher.spec.ts`: Verify `LanguageSwitcher` uses plain `<a href>` links in native script (no flags), navigates to equivalent localized routes, updates `<html lang>`, and never auto-redirects on visit.
- **L6 — SEO (`tests/seo/seo-integrity.spec.ts`):** Across main routes + sample Blog/Note detail across configured locales: localized `<title>` & description, single `<h1>` + sequential headings, `<html lang dir>`, canonical URLs, reciprocal `hreflang` + `x-default`, OG (`og:locale`) tags, parseable JSON-LD (`Person`, `BlogPosting`, `BreadcrumbList`). On `./dist`: verify `robots.txt`, `sitemap-index.xml` (`xhtml:link` alternates; zero drafts/`noindex`), and `_headers` security headers (`CSP`, `HSTS`, `X-Content-Type-Options`, `Referrer-Policy`) when present.
- **L7 — Semantic Landmarks, A11y & Perf:**
  - `tests/a11y/` (`accessibility.spec.ts` / `particles-a11y.spec.ts`):
    - **Explicit Semantic Landmark Assertions:** Across core routes, assert `header nav[aria-label]` has count `1`, `header nav ul li a` has count greater than `0`, `main#main-content` has count `1`, `footer` has count `1`, and `div.navbar, navbar, div[role="button"], span[role="button"]` has count `0`.
    - **`axe-core` Audit:** Run `@axe-core/playwright` (`wcag2a`, `wcag2aa`) across core/note/project routes covering presets in `THEMES` × both `light` and `dark` modes, non-default locales, and open `#particle-content-dialog` modal state, asserting `0` violations.
  - Lighthouse CI (`vp exec lhci autorun`) mobile audits against `./dist`.

- Baseline repo checks: `vp check`, `vp lint`, `vp test run`, `vp run build`, and `vp exec playwright test`. When full suite scripts are wired in `package.json`:

```json
{
  "clean:logs": "rm -rf logs && mkdir -p logs/astro logs/links logs/unit logs/playwright logs/lighthouse",
  "test:check": "mkdir -p logs/astro && bash -o pipefail -c 'vp exec astro check 2>&1 | tee logs/astro/check.log'",
  "test:build": "mkdir -p logs/astro && bash -o pipefail -c 'vp exec astro build 2>&1 | tee logs/astro/build.log'",
  "test:links": "mkdir -p logs/links && lychee --offline --root-dir ./dist --format markdown --output logs/links/lychee.md './dist/**/*.html'",
  "test:links:external": "mkdir -p logs/links && lychee --root-dir ./dist --format markdown --output logs/links/lychee-external.md './dist/**/*.html'",
  "test:unit": "mkdir -p logs/unit && vp test run tests/unit",
  "test:integration": "mkdir -p logs/unit && vp test run tests/integration",
  "test:e2e": "mkdir -p logs/playwright && vp exec playwright test tests/e2e",
  "test:seo": "mkdir -p logs/playwright && vp exec playwright test tests/seo",
  "test:a11y": "mkdir -p logs/playwright && vp exec playwright test tests/a11y",
  "test:lighthouse": "mkdir -p logs/lighthouse && vp exec lhci autorun",
  "test:all": "vp run clean:logs && vp check && vp run test:check && vp run test:build && vp run test:links && vp run test:unit && vp run test:integration && vp run test:e2e && vp run test:seo && vp run test:a11y && vp run test:lighthouse"
}
```

## 4. Execution & Failure Triage Map

1. Audit workspace, install missing deps via `vp add -D`, scaffold isolated configs/tests/scripts, run `vp run sync:notes` + `vp run test:all`.
2. Triage strictly from isolated logs:
   - Lint/TS/schema → `vp check` stdout + `logs/astro/{check,build}.log`
   - Dead route/locale/asset → `logs/links/lychee.md`
   - Unit / integration / validation / i18n parity → `logs/unit/results.json`
   - Cross-browser / mobile / JS-off / theme / i18n / SEO / Landmarks & WCAG → `logs/playwright/results.json` + traces in `logs/playwright/artifacts/`
   - Core Web Vitals/SEO score → `logs/lighthouse/`
3. Fix root cause in `src/` or content, re-run failing layer, finish with clean `vp run test:all` (exit `0`).
