import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { SELECTED_PROJECTS } from "../src/features/projects/projects.config.ts";
import {
  formatRepoDisplayTitle,
  githubRepoApiSchema,
  httpsUrlSchema,
  parseGitHubRepoUrl,
  selectedProjectConfigSchema,
  syncedProjectsManifestSchema,
  type SelectedProjectConfig,
  type SyncedProjectEntry,
} from "../src/features/projects/schema.ts";

export const GITHUB_API_BASE = "https://api.github.com";
export const DEFAULT_MAX_RETRIES = 3;
export const DEFAULT_BASE_RETRY_DELAY_MS = 500;

export interface SyncProjectsLogger {
  info: (message: string) => void;
  warn: (message: string) => void;
  error: (message: string) => void;
}

export interface SyncProjectsOptions {
  projects?: readonly SelectedProjectConfig[];
  env?: Record<string, string | undefined>;
  rootDir?: string;
  fetchFn?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  maxRetries?: number;
  baseRetryDelayMs?: number;
  logger?: SyncProjectsLogger;
}

export interface SyncProjectsResult {
  count: number;
  syncedCount: number;
  fallbackCount: number;
  manifestPath: string;
  items: SyncedProjectEntry[];
}

const defaultLogger: SyncProjectsLogger = {
  info: (msg) => console.info(msg),
  warn: (msg) => console.warn(msg),
  error: (msg) => console.error(msg),
};

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/** Redacts any GitHub token or Bearer credential from log/error text. */
export function sanitizeProjectSyncLog(text: string, token?: string): string {
  let sanitized = text;
  if (token && token.length > 0) {
    sanitized = sanitized.split(token).join("[REDACTED]");
  }
  sanitized = sanitized.replace(/(Bearer\s+)\S+/gi, "$1[REDACTED]");
  sanitized = sanitized.replace(/(token\s+)\S+/gi, "$1[REDACTED]");
  return sanitized;
}

/** Resolves `liveUrl` strictly from curated config (never falls back to GitHub `homepage`). */
export function resolveCuratedLiveUrl(liveUrl: string | null | undefined): string | null {
  if (!liveUrl) return null;
  const parsed = httpsUrlSchema.safeParse(liveUrl);
  return parsed.success ? parsed.data : null;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status < 600);
}

function buildGitHubHeaders(accept: string, token?: string): HeadersInit {
  const headers: Record<string, string> = {
    Accept: accept,
    "User-Agent": "Portfolio-Build-Projects-Sync",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token && token.length > 0) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  options: {
    fetchFn: typeof fetch;
    sleep: (ms: number) => Promise<void>;
    maxRetries: number;
    baseRetryDelayMs: number;
    token?: string;
  },
): Promise<Response> {
  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    const response = await options.fetchFn(url, init);
    if (response.ok || response.status === 404) {
      return response;
    }
    if (isRetryableStatus(response.status) && attempt < options.maxRetries) {
      const delayMs = options.baseRetryDelayMs * 2 ** attempt;
      if (delayMs > 0) {
        await options.sleep(delayMs);
      }
      continue;
    }
    throw new Error(
      sanitizeProjectSyncLog(`HTTP ${response.status} requesting ${url}`, options.token),
    );
  }
  throw new Error(sanitizeProjectSyncLog(`Request failed for ${url}`, options.token));
}

async function readExistingManifestMap(
  manifestPath: string,
): Promise<Map<string, SyncedProjectEntry>> {
  const bySlug = new Map<string, SyncedProjectEntry>();
  try {
    const raw = await readFile(manifestPath, "utf8");
    const parsed = syncedProjectsManifestSchema.safeParse(JSON.parse(raw));
    if (parsed.success) {
      for (const item of parsed.data) {
        bySlug.set(item.slug, item);
      }
    }
  } catch {
    // Missing or invalid manifest starts fresh
  }
  return bySlug;
}

async function fetchReadmeMarkdown(params: {
  owner: string;
  repo: string;
  token?: string;
  fetchFn: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  maxRetries: number;
  baseRetryDelayMs: number;
}): Promise<string> {
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(params.owner)}/${encodeURIComponent(params.repo)}/readme`;
  const response = await fetchWithRetry(
    url,
    {
      method: "GET",
      headers: buildGitHubHeaders("application/vnd.github.raw+json", params.token),
    },
    {
      fetchFn: params.fetchFn,
      sleep: params.sleep,
      maxRetries: params.maxRetries,
      baseRetryDelayMs: params.baseRetryDelayMs,
      token: params.token,
    },
  );

  if (response.status === 404) {
    return "";
  }

  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (contentType.includes("application/json")) {
    const payload = (await response.json()) as { content?: unknown; encoding?: unknown };
    if (typeof payload.content === "string") {
      if (payload.encoding === "base64") {
        return Buffer.from(payload.content.replace(/\s+/g, ""), "base64").toString("utf8");
      }
      return payload.content;
    }
    return "";
  }

  return await response.text();
}

/**
 * Syncs curated GitHub repositories in strict `SELECTED_PROJECTS` array order,
 * preserving displayOrder `0..N-1` and never falling back `liveUrl` to GitHub `homepage`.
 */
export async function syncProjects(options: SyncProjectsOptions = {}): Promise<SyncProjectsResult> {
  const projects = options.projects ?? SELECTED_PROJECTS;
  const env = options.env ?? process.env;
  const rootDir = options.rootDir ?? process.cwd();
  const fetchFn = options.fetchFn ?? globalThis.fetch;
  const sleep = options.sleep ?? defaultSleep;
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const baseRetryDelayMs = options.baseRetryDelayMs ?? DEFAULT_BASE_RETRY_DELAY_MS;
  const logger = options.logger ?? defaultLogger;

  const projectsDir = path.join(rootDir, "src", "assets", "projects");
  const manifestPath = path.join(projectsDir, "manifest.json");
  await mkdir(projectsDir, { recursive: true });

  const token = env.GITHUB_TOKEN?.trim() || undefined;
  const cachedBySlug = await readExistingManifestMap(manifestPath);

  const items: SyncedProjectEntry[] = [];
  let syncedCount = 0;
  let fallbackCount = 0;

  for (let displayOrder = 0; displayOrder < projects.length; displayOrder++) {
    const config = selectedProjectConfigSchema.parse(projects[displayOrder]);
    const parsedRepo = parseGitHubRepoUrl(config.repoUrl);
    const title = config.title?.trim() || formatRepoDisplayTitle(parsedRepo.repo);
    const liveUrl = resolveCuratedLiveUrl(config.liveUrl);
    const featured = Boolean(config.featured);
    const highlights = config.highlights ?? [];
    const cached = cachedBySlug.get(parsedRepo.slug);

    try {
      const repoApiUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(parsedRepo.owner)}/${encodeURIComponent(parsedRepo.repo)}`;
      const repoResponse = await fetchWithRetry(
        repoApiUrl,
        {
          method: "GET",
          headers: buildGitHubHeaders("application/vnd.github+json", token),
        },
        {
          fetchFn,
          sleep,
          maxRetries,
          baseRetryDelayMs,
          token,
        },
      );

      if (repoResponse.status === 404) {
        throw new Error(`HTTP 404 requesting ${repoApiUrl}`);
      }

      const repoJson = (await repoResponse.json()) as unknown;
      const repoData = githubRepoApiSchema.parse(repoJson);

      const readmeMarkdown = await fetchReadmeMarkdown({
        owner: parsedRepo.owner,
        repo: parsedRepo.repo,
        token,
        fetchFn,
        sleep,
        maxRetries,
        baseRetryDelayMs,
      });

      items.push({
        displayOrder,
        owner: parsedRepo.owner,
        repo: parsedRepo.repo,
        slug: parsedRepo.slug,
        repoUrl: parsedRepo.canonicalRepoUrl,
        title,
        liveUrl,
        featured,
        ...(config.seoSummary ? { seoSummary: config.seoSummary } : {}),
        highlights,
        description: repoData.description?.trim() ?? "",
        topics: repoData.topics ?? [],
        language: repoData.language ?? null,
        stars: repoData.stargazers_count,
        forks: repoData.forks_count,
        defaultBranch: repoData.default_branch,
        ...(repoData.pushed_at || repoData.updated_at
          ? { updatedAt: (repoData.pushed_at ?? repoData.updated_at) || undefined }
          : {}),
        readmeMarkdown,
        syncStatus: "synced",
      });
      syncedCount += 1;
    } catch (error: unknown) {
      const msg = sanitizeProjectSyncLog(
        error instanceof Error ? error.message : String(error),
        token,
      );
      logger.warn(
        `[sync:projects] Failed to sync ${parsedRepo.owner}/${parsedRepo.repo} (${msg}); using ${cached ? "cached" : "fallback"} data.`,
      );

      items.push({
        displayOrder,
        owner: parsedRepo.owner,
        repo: parsedRepo.repo,
        slug: parsedRepo.slug,
        repoUrl: parsedRepo.canonicalRepoUrl,
        title,
        liveUrl,
        featured,
        ...(config.seoSummary ? { seoSummary: config.seoSummary } : {}),
        highlights,
        description: cached?.description ?? "",
        topics: cached?.topics ?? [],
        language: cached?.language ?? null,
        stars: cached?.stars ?? 0,
        forks: cached?.forks ?? 0,
        defaultBranch: cached?.defaultBranch ?? "main",
        ...(cached?.updatedAt ? { updatedAt: cached.updatedAt } : {}),
        readmeMarkdown: cached?.readmeMarkdown ?? "",
        syncStatus: cached?.syncStatus === "synced" ? "synced" : "fallback",
      });
      fallbackCount += 1;
    }
  }

  const validated = syncedProjectsManifestSchema.parse(items);
  await writeFile(manifestPath, `${JSON.stringify(validated, null, 2)}\n`, "utf8");
  logger.info(
    `[sync:projects] Wrote ${validated.length} curated projects (${syncedCount} synced, ${fallbackCount} fallback).`,
  );

  return {
    count: validated.length,
    syncedCount,
    fallbackCount,
    manifestPath,
    items: validated,
  };
}

function isExecutedDirectly(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return pathToFileURL(path.resolve(entry)).href === import.meta.url;
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  try {
    process.loadEnvFile?.();
  } catch {
    // Ignore missing .env file in CI or fresh dev environments
  }

  syncProjects().catch((error: unknown) => {
    const token = process.env.GITHUB_TOKEN;
    const rawMessage = error instanceof Error ? error.message : String(error);
    console.error(`[sync:projects] Failed: ${sanitizeProjectSyncLog(rawMessage, token)}`);
    process.exitCode = 1;
  });
}
