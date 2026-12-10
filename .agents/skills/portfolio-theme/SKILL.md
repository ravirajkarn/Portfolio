---
name: portfolio-theme
description: Manages unified typography (src/styles/fonts.css) and hot-swappable color themes with light and dark variants (src/styles/colors.css + src/config/themes.ts) for the Astro + Tailwind CSS v4 portfolio, including one-click UI switching, FOUC-free persistence, and automated multi-theme E2E/a11y verification. Use when changing fonts, adding/editing color schemes or hex palettes, or configuring theme switching.
---

# Skill: Unified Font & Hot-Swappable Color Theme Manager

Inherits all stack, Tailwind CSS v4 CSS-first, mobile-first (`360px`), Vite+ (`vp`), and separated `src/`/`tests/`/`logs/` invariants from root `AGENTS.md`. **Never** create `tailwind.config.js`, install `@astrojs/tailwind`, ship heavy client JS, or weaken accessibility assertions.

## 1. Input Resolution Gate

Determine the requested operation—`add-theme` / `update-theme` / `set-default` / `remove-theme` (colors) and/or `update-fonts` (typography)—and accept:

- **Colors:** Single accent/primary hex (e.g., `#0ea5e9`), explicit palette hexes, or a named scheme (`Nord`, `Catppuccin`, `Tokyo Night`, `Rose Pine`, `Solarized`, `Gruvbox`, `Warm Paper`), plus optional slug/label.
- **Fonts:** Sans, mono, and/or display font family names and source preference (self-hosted WOFF2 or system stack).

If required inputs are missing, ask once for:

1. Target color hex(es) or scheme name (plus optional label & default preference), and/or target font families.
2. Neutral base tone (`cool`, `warm`, or `pure neutral`) when deriving a new color preset.

## 2. Unified File Architecture (Manual-Edit Friendly)

Keep **all fonts in one file** and **all colors in one file** so a developer can edit typography or any theme palette directly from source code without hunting across components or multiple CSS files.

1. **`src/styles/fonts.css` (Single Unified Font File):**
   - Owns all `@font-face` declarations (self-hosted subsetted WOFF2 with `font-display: swap`), font stack variables (`--font-family-sans`, `--font-family-mono`, `--font-family-display`), and core fluid typography tokens (`--text-body`, `--leading-body`, `--text-h1`).
   - Include a concise top-of-file comment documenting how to swap a font manually.
   - Contains **zero** color values or layout rules.
2. **`src/styles/colors.css` (Single Unified Color File):**
   - Owns **every** hot-swappable color preset in one readable file, grouped by clear comment headers (`/* === Theme: <Label> (<id>) === */`).
   - Every theme defines both **Light** and **Dark** semantic token blocks:
     - **Default theme:** `:root, :root[data-theme="<default>"]` (light) and `:root.dark, :root.dark[data-theme="<default>"]` (dark).
     - **Additional themes:** `:root[data-theme="<id>"]` (light) and `:root.dark[data-theme="<id>"]` (dark).
   - **Never** split presets across scattered `src/styles/themes/*.css` files; consolidate any legacy theme files into `src/styles/colors.css`.
   - Contains **zero** font declarations.
3. **`src/styles/global.css` (Wiring Layer Only):**
   - Imports Tailwind v4 and the two unified token files:
     ```css
     @import "tailwindcss";
     @plugin "@tailwindcss/typography";
     @import "./fonts.css";
     @import "./colors.css";

     @custom-variant dark (&:where(.dark, .dark *));
     ```
   - Maps all variables to Tailwind utilities via **`@theme inline`** so runtime `data-theme` and `.dark` switches resolve dynamically (`--font-sans: var(--font-family-sans);`, `--font-mono: var(--font-family-mono);`, `--font-display: var(--font-family-display);`, `--color-page: var(--bg-page);`, etc.).
   - Binds `.prose` (`--tw-prose-*` and prose font families) to the semantic tokens so Blogs and synced GitHub Notes inherit font and color changes automatically.
   - Apply subtle color transitions only under `@media (prefers-reduced-motion: no-preference)` (disabled pre-paint to prevent FOUC).
   - **Never** hardcode hex/OKLCH values or font stacks inside `global.css` or `.astro` components.
4. **`src/config/themes.ts` (Hot-Swap Manifest):**
   Export `DEFAULT_THEME_ID` and typed `THEMES`:
   ```ts
   export interface ThemePreset {
     id: string; // kebab-case slug matching data-theme in colors.css
     label: string; // human-readable name for aria-label/UI
     swatchLight: string; // accent preview hex (light variant)
     swatchDark: string; // accent preview hex (dark variant)
     themeColorLight: string; // --bg-page hex for mobile browser chrome (light)
     themeColorDark: string; // --bg-page hex for mobile browser chrome (dark)
   }
   ```
   Drives `ThemeSwitcher.astro`, `BaseLayout.astro` (inline pre-paint init + `meta[name="theme-color"]`), and automated Playwright/axe test loops.

## 3. Semantic Color Tokens (OKLCH) & WCAG AA Floors

Define these identical tokens in `src/styles/colors.css` for **both** light and dark variants of every theme using perceptually uniform `oklch(L C H)`:

- **Surfaces:** `--bg-page`, `--bg-surface`, `--bg-elevated`, `--bg-code`
- **Text:** `--text-primary`, `--text-secondary`, `--text-muted`, `--text-on-accent`
- **Accent & Focus:** `--color-accent`, `--color-accent-hover`, `--color-accent-subtle`, `--focus-ring`
- **Borders & Status:** `--border-subtle`, `--border-strong`, `--color-success`, `--color-error`

### Mandatory Contrast Floors (Every Theme × Both Modes)

- `--text-primary`, `--text-secondary`, `--text-muted` on `--bg-page` & `--bg-surface`: **`>= 4.5:1`** (`>= 7:1` target for primary body text).
- `--color-accent` text/links on `--bg-page` & `--bg-surface`: **`>= 4.5:1`**.
- `--text-on-accent` on `--color-accent` fills: **`>= 4.5:1`** (pick dark or light ink from accent lightness `L`).
- UI boundaries (`--border-strong`, inputs, icons, `--focus-ring`): **`>= 3:1`**.
- **Inaccessible hex fallback:** Preserve hue `H`, adjust lightness `L`/chroma `C` per mode until contrast passes, and report the exact adjustment.
- **Dark variant ergonomics:** Avoid pure `#000000`/`#ffffff`; use softly tinted deep surfaces (`L ~ 0.14–0.19`) with off-white text (`L ~ 0.92–0.96`).

## 4. Unified Typography Rules (`src/styles/fonts.css`)

- Keep body copy `16px–18px` (`1.6–1.75` line-height), headings fluid with `clamp()`, and monospace strictly for code blocks, inline code, and metadata.
- Use self-hosted subsetted WOFF2 files with `font-display: swap` (or clean system stacks) to protect Core Web Vitals (`LCP <= 2.5s`, `CLS <= 0.1`).
- Replace any arbitrary `font-[...]` utilities or inline font styles in `src/` with semantic Tailwind utilities (`font-sans`, `font-mono`, `font-display`).

## 5. One-Click Hot-Swap UI & FOUC-Free Persistence

Keep **color preset** (`data-theme="<id>"`) and **brightness mode** (`.dark`) orthogonal on `<html>` so every preset supports **both light and dark variants** and hot-swaps with zero reload and `CLS = 0`.

- **`src/components/ThemeSwitcher.astro` (Zero-framework inline script):**
  - Placed beside `ThemeToggle.astro` in the header (directly reachable in 1 tap on `360px` mobile—never hidden inside a collapsed menu).
  - One click cycles immediately to the next preset in `THEMES` (or selects a direct swatch when rendering `<= 4` swatches on desktop), setting `document.documentElement.dataset.theme = nextId`, saving `localStorage.setItem('theme-preset', nextId)`, updating `meta[name="theme-color"]`, and updating `aria-label`.
  - Enforce `>= 44×44px` tap target (`48×48px` ideal) with `>= 8px` gap from `ThemeToggle.astro`.
- **`src/layouts/BaseLayout.astro` (`<script is:inline>` in `<head>`):**
  - Read `localStorage.getItem('theme')` (fallback `prefers-color-scheme: dark`) → toggle `html.dark`.
  - Read `localStorage.getItem('theme-preset')` → validate against `THEMES` IDs (fallback `DEFAULT_THEME_ID`) → set `html.dataset.theme`.
  - Sync `<meta name="theme-color">` to the matching light/dark `themeColor*` hex before first paint; re-apply on `astro:after-swap` if View Transitions are enabled.
- **Hardcoded audit & Shiki:** Replace raw Tailwind color utilities in `src/` (e.g., `bg-blue-600`, `dark:bg-zinc-900`) with semantic token utilities, and keep `markdown.shikiConfig` harmonized via neutral dual themes (`github-light` / `github-dark-dimmed`) or CSS-variable Shiki styling bound to `--bg-code`.
- **Interactive Particle Themes & Session OKLCH Palette (`src/features/particles/`):**
  - `src/features/particles/theme-palette.ts` (`getParticleThemePalette()`) derives canvas link, grab, accent, and fallback ambient colors/opacities directly from each preset in `src/config/themes.ts` (`swatchLight` / `swatchDark`).
  - `src/features/particles/session-palette.ts` locks one session anchor hue (`portfolio-particle-hue` in `sessionStorage`), spaces active domains evenly around the color wheel, and generates 5 contrast-safe OKLCH shades per domain via `oklchToHex()` (`Light L: 0.42–0.58, C: 0.12–0.16`; `Dark L: 0.70–0.84, C: 0.11–0.15`).
  - `ParticleBackground.astro` observes `html.dark` and `html[data-theme]` mutations and calls `engine.setDomainColors()`, recalculating both settled domain particles and mid-morph landing portrait targets (`morphTargetRgb`) live without modifying `preserveColor: true` pixels before morph completion.

## 6. Execution & Multi-Theme Verification (Vite+)

1. **Inspect:** Read `src/styles/fonts.css`, `src/styles/colors.css`, `src/styles/global.css`, `src/config/themes.ts`, `BaseLayout.astro`, and `ThemeToggle.astro`; scan `src/` for hardcoded colors/fonts or legacy `src/styles/themes/*.css` files to consolidate.
2. **Derive & Validate:** Compute OKLCH light & dark tokens (verifying WCAG AA ratios) and/or validate font WOFF2 paths and fallback stacks.
3. **Apply:**
   - Update only `src/styles/fonts.css` for font changes.
   - Update `src/styles/colors.css` and `src/config/themes.ts` for color theme additions, edits, defaults, or removals.
   - Keep `src/styles/global.css` as the `@theme inline` wiring layer and verify `ThemeSwitcher.astro` + `BaseLayout.astro` stay synchronized.
4. **Ensure Automated Verification Coverage (in `tests/` only):**
   - `tests/e2e/theme-toggle.spec.ts`: Verify one-click hot-swap cycles every preset in `THEMES`, updates `html[data-theme]`, persists across `page.reload()`, stays synchronized with `html.dark` toggles, maintains `>= 44×44px` tap targets at `360×800`, and emits zero `pageerror`/console errors.
   - `tests/e2e/mobile-layout.spec.ts`: Confirm font changes introduce zero horizontal overflow (`scrollWidth <= innerWidth`) at `360×800`.
   - `tests/a11y/particles-a11y.spec.ts` / `tests/a11y/accessibility.spec.ts`: Run `@axe-core/playwright` (`wcag2a`, `wcag2aa`) across presets in `THEMES` × both `light` and `dark` modes (including open `#particle-content-dialog`), asserting `0` violations.
   - `tests/unit/particle-session-palette.test.ts` & `tests/unit/particles-interactive.test.ts`: Verify `oklchToHex()` Light/Dark contrast-safe bands and live `setDomainColors()` updates across base and morphing portrait particles.
5. **Run Production Verification:**
   ```bash
   vp check
   vp lint
   vp test run
   vp run build
   vp exec playwright test
   ```
   _(Also run `vp run test:all` if full audit scripts are configured so Lighthouse verifies LCP/CLS.)_
6. **Triage from isolated logs:**
   - Build/CSS errors → `logs/astro/build.log`
   - Hot-swap / overflow / tap-target failures → `logs/playwright/results.json` + `logs/playwright/artifacts/`
   - Contrast violations for any `<theme>` × `<light|dark>` pair → tune the matching block in `src/styles/colors.css` and re-run until `0` violations and exit `0`.
7. **Report:** Output a concise summary of modified files (`fonts.css`, `colors.css`, `themes.ts`), active font stacks, registered `THEMES` IDs, verified Light & Dark contrast ratios, and test results.
