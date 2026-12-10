---
name: portfolio-github-actions
description: Creates, updates, and validates GitHub Actions CI/CD workflows for the Astro portfolio (using Vite+ / setup-vp) with monthly content syncs (Notes, Projects, Instagram), Sharded Lazy Decks verification, optional external GitHub Notes auto-rebuild triggers, pre-deploy gates, Job Summaries, and isolated log artifacts. Use when configuring CI/CD, PR checks, or deployment pipelines.
---

# Skill: Portfolio GitHub Actions CI/CD

Inherits `AGENTS.md` and `.agents/rules/` invariants. Enforce pre-deploy quality gates, zero-touch content syncing, isolated log artifacts, and least-privilege security across all workflows.

## 1. Missing Inputs Gate

Inspect the repo first; if missing, ask once for:

- **Portfolio repo:** `owner/portfolio-repo` + default branch (`main`) + deployment base path (e.g., `/Portfolio` for GitHub Pages project sites, or `/` for custom domains).
- **Notes repo:** `owner/notes-repo`, branch (`main`), visibility (`public`/`private`).
- **Host:** `GitHub Pages`, `Cloudflare Pages`, or `Vercel`.
- **Content sync cadence:** Monthly scheduled cron in `deploy.yml` (default for Notes, Projects, and Instagram) AND/OR instant `repository_dispatch` (`notes-updated`) / host Deploy Hook from the Notes repo.
- **Weekly external link audit:** Include `external-links.yml`? (`yes`/`no`).

## 2. Security & Architecture Guardrails

- **Vite+ CI setup:** Use pinned `voidzero-dev/setup-vp@v1.22.0` (`node-version: '24'`, `cache: true`, `run-install: false`) followed by `vp pm ci`—**never** use floating `@v1` and **never** mix `pnpm/action-setup` or `actions/setup-node`. Run Astro and test scripts via `vp run` / `vp exec` / `vp test run` / `vp check` / `vp lint` (never bare `vp build` or standalone test-runner binaries).
- **Gated deploys:** `deploy` MUST be a separate job with `needs: verify` deploying the exact tested `./dist` artifact (including prerendered `dist/particles/<locale>/meta.json` and shard JSON files—no rebuild in `deploy`).
- **Build-time tokens only (zero client leaks):** Keep `INSTAGRAM_ACCESS_TOKEN`, `NOTES_READ_TOKEN`, and `GITHUB_TOKEN` strictly in CI sync steps—never prefix with `PUBLIC_` or expose in client bundles. Sync scripts (`vp run sync:projects`, `vp run sync:instagram`) MUST fall back cleanly to committed manifests/assets when optional tokens are missing or rate-limited (e.g., on fork PRs).
- **Least privilege:** Explicit minimal `permissions:` on every workflow/job (`contents: read` default).
- **Fine-grained PATs only:** `NOTES_READ_TOKEN` (`Contents: Read-only` on Notes repo, only if private); `PORTFOLIO_DISPATCH_TOKEN` (`Contents: Read and write` on Portfolio repo only, if instant push dispatch is enabled).
- **Concurrency:** `ci.yml` → `cancel-in-progress: true`; `deploy.yml` → `cancel-in-progress: false`.
- **External workflow boundary:** Save any companion Notes-repo dispatch template in `docs/notes-repo-trigger-portfolio.yml`—**never** inside `.github/workflows/`.

## 3. Target Files & Exact Specs

### A. `.github/workflows/deploy.yml` (Production Sync → Verify → Deploy)

- **Triggers:** `push` (`main`), monthly `schedule` (e.g., `cron: '0 2 1 * *'` for automatic zero-touch Notes, Projects, and Instagram refreshes), `workflow_dispatch`, and optional `repository_dispatch` (`types: [notes-updated]`).
- **Concurrency:** `group: portfolio-production-deploy`, `cancel-in-progress: false`.
- **Job `verify` (`ubuntu-latest`, `permissions: { contents: read, issues: write }`):**
  1. `actions/checkout@v7` (portfolio) + `vp run sync:notes` (cloning/pulling Notes into `src/content/notes`, optionally passing `NOTES_READ_TOKEN` if private).
  2. `voidzero-dev/setup-vp@v1.22.0` (`node-version: '24'`, `cache: true`, `run-install: false`).
  3. `vp pm ci` + install Playwright browsers matching `playwright.config.ts` (if E2E/a11y jobs are enabled in CI) + `vp run clean:logs` (if logging scripts are configured).
  4. **Zero-Touch Content Sync (before build):**
     - Run `vp run sync:instagram` (with `INSTAGRAM_ACCESS_TOKEN: ${{ secrets.INSTAGRAM_ACCESS_TOKEN }}`, `INSTAGRAM_USER_ID: ${{ vars.INSTAGRAM_USER_ID }}`, `INSTAGRAM_API_VERSION: v27.0`; graceful fallback to committed `src/assets/instagram/manifest.json` + local assets if unset or rate-limited).
     - Run `vp run sync:projects` (with `GITHUB_TOKEN: ${{ secrets.PROJECTS_PAT || secrets.GITHUB_TOKEN }}`; graceful fallback to committed `src/assets/projects/manifest.json`).
  5. **Gated Verification Layers** (with step IDs `check`, `build`, `shards`, `links`, `unit`, `playwright`, `lighthouse`):
     - `check`: `vp run test:check` (or `vp check && vp lint`)
     - `build`: `vp run test:build` (`vp run build`, generating HTML pages + prerendered `dist/particles/<locale>/meta.json` and `<domain>/<shard>.json` via cached `getNotesGraph()` & `getLocaleParticleDecks()`)
     - `shards`: Smoke-check that `dist/particles/en/meta.json` and `dist/particles/hi/meta.json` exist and are valid non-empty JSON (confirming Sharded Lazy Decks built cleanly)
     - `links`: `lycheeverse/lychee-action@v2` (`args: --offline --root-dir ./dist --format markdown './dist/**/*.html'`, plus `--remap '^/Portfolio/(.*) file:///.../dist/$1'` if deployed under a subpath `base`, `output: logs/links/lychee.md`, `fail: true`)
     - `unit`: `vp run test:unit` (`vp test run`, covering shards, domain-loader, session-palette, particles-interactive, notes, sync-projects, sync-instagram)
     - `playwright`: `vp run test:e2e && vp run test:seo && vp run test:a11y` (or `vp exec playwright test`, verifying zero inline HTML content manifests, zero boot/reading-route `/particles/*.json` fetches, lazy shard binding, portrait morphing/persistence, and WCAG 2AA)
     - `lighthouse`: `vp run test:lighthouse` (`Performance >= 0.90`, `CLS <= 0.1`)
  6. **Job Summary (`if: always()`):** Append Markdown table of step outcomes + `dist/particles/en/meta.json` domain counts (if built) + `logs/links/lychee.md` (if exists) to `$GITHUB_STEP_SUMMARY`.
  7. **5 Isolated Log Artifacts (`if: always()`, `actions/upload-artifact@v4`, `retention-days: 14`, `if-no-files-found: ignore`):**
     `logs-astro` (`logs/astro/`), `logs-links` (`logs/links/`), `logs-unit` (`logs/unit/`), `logs-playwright` (`logs/playwright/`), `logs-lighthouse` (`logs/lighthouse/`).
  8. **Silent failure alert (`if: failure()`):** `actions/github-script@v7` opening a `ci-failure`-labeled issue with `context.eventName`, `context.sha`, run URL, and artifact reminder.
  9. **Build handoff (on success):** Upload Pages artifact (`actions/upload-pages-artifact@v5` for GitHub Pages) OR `dist/` artifact (`actions/upload-artifact@v4` for Cloudflare/Vercel).
- **Job `deploy` (`needs: verify`):**
  - _GitHub Pages:_ `environment: github-pages`, `permissions: { pages: write, id-token: write }`, `actions/deploy-pages@v5`.
  - _Cloudflare Pages:_ Download `dist/`, deploy via `cloudflare/wrangler-action@v3` (`pages deploy dist --project-name=...`) using `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`.
  - _Vercel:_ Download `dist/`, deploy via `vercel deploy --prebuilt --prod` using `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.

### B. `.github/workflows/ci.yml` (PR Gate)

- Trigger: `pull_request` (`branches: [main]`); `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }`; `permissions: { contents: read }`. - Runs identical checkout + `setup-vp@v1.22.0` + `vp pm ci` + Playwright browser install + graceful fallback build/verification layers (`check`, `build`, `shards`, `links`, `unit`, `playwright`, `lighthouse`) + `$GITHUB_STEP_SUMMARY` + 5 `logs-*` artifacts.
- Never require private secrets on fork PRs (skip or allow graceful fallback for `sync:instagram` when `INSTAGRAM_ACCESS_TOKEN` is absent). No deploy job and no issue creation.

### C. `.github/workflows/external-links.yml` (Optional Weekly Audit)

- Trigger: `schedule: [{ cron: '0 3 * * 1' }]` + `workflow_dispatch`; `permissions: { contents: read, issues: write }`.
- Checkout portfolio + notes → `voidzero-dev/setup-vp@v1.22.0` (`node-version: '24'`, `cache: true`, `run-install: false`) → `vp pm ci` → `vp run test:build` → `lycheeverse/lychee-action@v2` **online** (`--root-dir ./dist --format markdown './dist/**/*.html'`, `output: logs/links/lychee-external.md`) → Job Summary → upload `logs-links-external` (`retention-days: 14`) → open `broken-links` issue on failure.

### D. `docs/notes-repo-trigger-portfolio.yml` (Optional Copy-Ready Notes Repo Template)

- Only needed if switching from monthly scheduled sync to instant rebuild-on-note-push.
- Trigger: `push` (`main`, `paths: ['**/*.md', '**/*.png', '**/*.jpg', '**/*.webp', '**/*.svg']`); `permissions: { contents: read }`.
- `curl --fail-with-body -X POST` calling GitHub `dispatches` (`{"event_type":"notes-updated"}`) with `secrets.PORTFOLIO_DISPATCH_TOKEN` (or `secrets.DEPLOY_HOOK_URL` if using host Deploy Hook).

## 4. Execution, Secrets Output & Validation

1. Verify `package.json` contains all referenced scripts (`clean:logs`, `sync:notes`, `sync:projects`, `sync:instagram`, `test:*`) wired to `vp`, and that Playwright browser installs match `playwright.config.ts`; fix mismatches before writing YAML.
2. Generate requested workflows with **zero** unreplaced placeholders (`OWNER/NOTES-REPO`, etc.).
3. Validate every YAML via `actionlint` (if installed) or a Node/Python YAML parser.
4. Output a concise checklist of required/optional secrets (`INSTAGRAM_ACCESS_TOKEN`, `NOTES_READ_TOKEN` if private, host creds, optional `PORTFOLIO_DISPATCH_TOKEN`/`DEPLOY_HOOK_URL`), GitHub Pages source (`GitHub Actions` if chosen), and issue labels (`ci-failure`, `broken-links`).
