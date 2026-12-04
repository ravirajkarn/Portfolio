---
name: portfolio-github-actions
description: Creates, updates, and validates GitHub Actions CI/CD workflows for the Astro portfolio (using Vite+ / setup-vp) and external GitHub Notes auto-rebuild trigger with pre-deploy gates, Job Summaries, and isolated log artifacts. Use when configuring CI/CD, PR checks, or deployment pipelines.
---

# Skill: Portfolio GitHub Actions CI/CD

Inherits `AGENTS.md` rules. Enforce pre-deploy quality gates, isolated log artifacts, and least-privilege security across all workflows.

## 1. Missing Inputs Gate

Inspect repo first; if missing, ask once for:

- **Portfolio repo:** `owner/portfolio-repo` + default branch (`main`).
- **Notes repo:** `owner/notes-repo`, branch (`main`), visibility (`public`/`private`).
- **Host:** `GitHub Pages`, `Cloudflare Pages`, or `Vercel`.
- **Notes trigger:** `repository_dispatch` (`notes-updated`) OR host Deploy Hook URL (Cloudflare/Vercel).
- **Weekly external link audit:** Include `external-links.yml`? (`yes`/`no`).

## 2. Security & Architecture Guardrails

- **Vite+ CI setup:** Use pinned `voidzero-dev/setup-vp@v1.22.0` (`node-version: '24'`, `cache: true`, `run-install: false`) followed by `vp pm ci`—**never** use floating `@v1` and **never** mix `pnpm/action-setup` or `actions/setup-node`. Run Astro scripts via `vp run` / `vp exec` (never bare `vp build`).
- **Gated deploys:** `deploy` MUST be a separate job with `needs: verify` deploying the tested `./dist` artifact (no rebuild in `deploy`).
- **Least privilege:** Explicit minimal `permissions:` on every workflow/job (`contents: read` default).
- **Fine-grained PATs only:** `NOTES_READ_TOKEN` (`Contents: Read-only` on Notes repo, only if private); `PORTFOLIO_DISPATCH_TOKEN` (`Contents: Read and write` on Portfolio repo only).
- **Concurrency:** `ci.yml` → `cancel-in-progress: true`; `deploy.yml` → `cancel-in-progress: false`.
- **External workflow boundary:** Save the companion Notes-repo workflow in `docs/notes-repo-trigger-portfolio.yml`—**never** inside `.github/workflows/`.

## 3. Target Files & Exact Specs

### A. `.github/workflows/deploy.yml` (Production Verify → Deploy)

- **Triggers:** `push` (`main`), `repository_dispatch` (`types: [notes-updated]`), `workflow_dispatch`.
- **Concurrency:** `group: portfolio-production-deploy`, `cancel-in-progress: false`.
- **Job `verify` (`ubuntu-latest`, `permissions: { contents: read, issues: write }`):**
  1. `actions/checkout@v4` (portfolio) + `actions/checkout@v4` (`repository: <notes>`, `path: src/content/notes`, add `token: ${{ secrets.NOTES_READ_TOKEN }}` only if private).
  2. `voidzero-dev/setup-vp@v1.22.0` (`node-version: '24'`, `cache: true`, `run-install: false`).
  3. `vp pm ci` + `vp exec playwright install --with-deps chromium` + `vp run clean:logs`.
  4. Gated layers (with step IDs `check`, `build`, `links`, `unit`, `playwright`, `lighthouse`):
     - `vp run test:check`
     - `vp run test:build`
     - `lycheeverse/lychee-action@v2` (`args: --offline --root-dir ./dist --format markdown './dist/**/*.html'`, `output: logs/links/lychee.md`, `fail: true`)
     - `vp run test:unit`
     - `vp run test:e2e && vp run test:seo && vp run test:a11y`
     - `vp run test:lighthouse`
  5. **Job Summary (`if: always()`):** Append Markdown table of step outcomes + `logs/links/lychee.md` (if exists) to `$GITHUB_STEP_SUMMARY`.
  6. **5 Isolated Log Artifacts (`if: always()`, `actions/upload-artifact@v4`, `retention-days: 14`, `if-no-files-found: ignore`):**
     `logs-astro` (`logs/astro/`), `logs-links` (`logs/links/`), `logs-unit` (`logs/unit/`), `logs-playwright` (`logs/playwright/`), `logs-lighthouse` (`logs/lighthouse/`).
  7. **Silent failure alert (`if: failure()`):** `actions/github-script@v7` opening a `ci-failure`-labeled issue with `context.eventName`, `context.sha`, run URL, and artifact reminder.
  8. **Build handoff (on success):** Upload Pages artifact (`actions/upload-pages-artifact@v3` for GitHub Pages) OR `dist/` artifact (`actions/upload-artifact@v4` for Cloudflare/Vercel).
- **Job `deploy` (`needs: verify`):**
  - _GitHub Pages:_ `environment: github-pages`, `permissions: { pages: write, id-token: write }`, `actions/deploy-pages@v4`.
  - _Cloudflare Pages:_ Download `dist/`, deploy via `cloudflare/wrangler-action@v3` (`pages deploy dist --project-name=...`) using `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`.
  - _Vercel:_ Download `dist/`, deploy via `vercel deploy --prebuilt --prod` using `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.

### B. `.github/workflows/ci.yml` (PR Gate)

- Trigger: `pull_request` (`branches: [main]`); `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }`; `permissions: { contents: read }`.
- Runs identical checkout + `setup-vp@v1.22.0` + `vp pm ci` + 6-layer verification + `$GITHUB_STEP_SUMMARY` + 5 `logs-*` artifacts. No deploy job and no issue creation.

### C. `.github/workflows/external-links.yml` (Optional Weekly Audit)

- Trigger: `schedule: [{ cron: '0 3 * * 1' }]` + `workflow_dispatch`; `permissions: { contents: read, issues: write }`.
- Checkout portfolio + notes → `voidzero-dev/setup-vp@v1.22.0` (`node-version: '24'`, `cache: true`, `run-install: false`) → `vp pm ci` → `vp run test:build` → `lycheeverse/lychee-action@v2` **online** (`--root-dir ./dist --format markdown './dist/**/*.html'`, `output: logs/links/lychee-external.md`) → Job Summary → upload `logs-links-external` (`retention-days: 14`) → open `broken-links` issue on failure.

### D. `docs/notes-repo-trigger-portfolio.yml` (Copy-Ready Notes Repo Template)

- Trigger: `push` (`main`, `paths: ['**/*.md', '**/*.png', '**/*.jpg', '**/*.webp', '**/*.svg']`); `permissions: { contents: read }`.
- `curl --fail-with-body -X POST` calling GitHub `dispatches` (`{"event_type":"notes-updated"}`) with `secrets.PORTFOLIO_DISPATCH_TOKEN` (or `secrets.DEPLOY_HOOK_URL` if using host Deploy Hook).

## 4. Execution, Secrets Output & Validation

1. Verify `package.json` contains all referenced scripts (`clean:logs`, `test:*`) wired to `vp`; fix mismatches before writing YAML.
2. Generate requested workflows with **zero** unreplaced placeholders (`OWNER/NOTES-REPO`, etc.).
3. Validate every YAML via `actionlint` (if installed) or Node/Python YAML parser.
4. Output a concise checklist of required secrets (`NOTES_READ_TOKEN`, host creds, `PORTFOLIO_DISPATCH_TOKEN`/`DEPLOY_HOOK_URL`), GitHub Pages source (`GitHub Actions` if chosen), and issue labels (`ci-failure`, `broken-links`).
