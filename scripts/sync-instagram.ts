import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  httpsUrlSchema,
  instagramApiResponseSchema,
  instagramManifestSchema,
  type InstagramManifestChild,
  type InstagramManifestItem,
  type InstagramRawChild,
  type InstagramRawMedia,
} from "../src/features/instagram/schema.ts";

export const DEFAULT_API_VERSION = "v27.0";
export const FACEBOOK_GRAPH_HOST = "https://graph.facebook.com";
export const INSTAGRAM_GRAPH_HOST = "https://graph.instagram.com";
export const MEDIA_FIELDS =
  "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{id,media_type,media_url,thumbnail_url}";
export const PAGE_LIMIT = 100;
export const MAX_PAGES = 50;
export const DEFAULT_MAX_RETRIES = 3;
export const DEFAULT_BASE_RETRY_DELAY_MS = 500;

const KNOWN_IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "avif", "gif"] as const;

const CONTENT_TYPE_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

export interface SyncLogger {
  info: (message: string) => void;
  warn: (message: string) => void;
  error: (message: string) => void;
}

export interface SyncInstagramOptions {
  env?: Record<string, string | undefined>;
  rootDir?: string;
  fetchFn?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  maxPages?: number;
  maxRetries?: number;
  baseRetryDelayMs?: number;
  logger?: SyncLogger;
}

export interface SyncInstagramResult {
  status: "synced" | "skipped";
  reason?: "missing-credentials";
  host?: string;
  count: number;
  manifestPath: string;
  items: InstagramManifestItem[];
}

const defaultLogger: SyncLogger = {
  info: (msg) => console.info(msg),
  warn: (msg) => console.warn(msg),
  error: (msg) => console.error(msg),
};

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/** Redacts any raw access tokens, `access_token` params, or Bearer headers from log text. */
export function sanitizeLogText(text: string, token?: string): string {
  let sanitized = text;
  if (token && token.length > 0) {
    sanitized = sanitized.split(token).join("[REDACTED]");
  }
  sanitized = sanitized.replace(/([?&]access_token=)[^&\s"']+/gi, "$1[REDACTED]");
  sanitized = sanitized.replace(/(Bearer\s+)\S+/gi, "$1[REDACTED]");
  return sanitized;
}

/** Selects the Graph API host based on token prefix (`IGAA*` -> `graph.instagram.com`, SUAT -> `graph.facebook.com`). */
export function resolveGraphHost(accessToken: string): string {
  return accessToken.trim().startsWith("IGAA") ? INSTAGRAM_GRAPH_HOST : FACEBOOK_GRAPH_HOST;
}

/** Strips any `access_token` query parameter and enforces `https:` before following or logging a URL. */
export function stripAccessTokenParam(rawUrl: string): string {
  const parsedHttps = httpsUrlSchema.parse(rawUrl);
  const url = new URL(parsedHttps);
  url.searchParams.delete("access_token");
  return url.toString();
}

/** Builds the initial Unified Login `/<version>/<INSTAGRAM_USER_ID>/media` endpoint URL. */
export function buildMediaRequestUrl(params: {
  host: string;
  apiVersion: string;
  userId: string;
}): string {
  const userId = params.userId.trim();
  if (!/^\d+$/.test(userId)) {
    throw new Error(
      "INSTAGRAM_USER_ID must be a numeric Instagram User ID (never /me under Unified Login).",
    );
  }
  const apiVersion = params.apiVersion.trim() || DEFAULT_API_VERSION;
  if (!/^v\d+\.\d+$/.test(apiVersion)) {
    throw new Error(`Invalid INSTAGRAM_API_VERSION format: ${apiVersion}`);
  }
  const url = new URL(`/${apiVersion}/${userId}/media`, params.host);
  url.searchParams.set("fields", MEDIA_FIELDS);
  url.searchParams.set("limit", String(PAGE_LIMIT));
  return url.toString();
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status < 600);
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
  const safeUrl = stripAccessTokenParam(url);
  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    const response = await options.fetchFn(safeUrl, init);
    if (response.ok) {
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
      sanitizeLogText(`HTTP ${response.status} requesting ${safeUrl}`, options.token),
    );
  }
  throw new Error(sanitizeLogText(`Request failed for ${safeUrl}`, options.token));
}

function inferImageExtension(contentType: string | null, sourceUrl: string): string {
  if (contentType) {
    const mime = contentType.split(";")[0]?.trim().toLowerCase();
    if (mime && mime in CONTENT_TYPE_TO_EXT) {
      return CONTENT_TYPE_TO_EXT[mime];
    }
  }
  try {
    const pathname = new URL(sourceUrl).pathname.toLowerCase();
    const ext = path.extname(pathname).replace(/^\./, "");
    if (ext && (KNOWN_IMAGE_EXTENSIONS as readonly string[]).includes(ext)) {
      return ext === "jpeg" ? "jpg" : ext;
    }
  } catch {
    // Fall back to jpg when URL pathname has no extension
  }
  return "jpg";
}

function findCachedMediaFilename(existingFiles: ReadonlySet<string>, id: string): string | null {
  for (const ext of KNOWN_IMAGE_EXTENSIONS) {
    const candidate = `${id}.${ext}`;
    if (existingFiles.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

async function ensureCachedMediaFile(params: {
  id: string;
  sourceUrl: string;
  mediaDir: string;
  existingFiles: Set<string>;
  fetchFn: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  maxRetries: number;
  baseRetryDelayMs: number;
  token?: string;
}): Promise<string> {
  const cached = findCachedMediaFilename(params.existingFiles, params.id);
  if (cached) {
    const fullPath = path.join(params.mediaDir, cached);
    try {
      const info = await stat(fullPath);
      if (info.isFile() && info.size > 0) {
        return `media/${cached}`;
      }
    } catch {
      // Re-download if cached file cannot be read
    }
  }

  const safeMediaUrl = stripAccessTokenParam(params.sourceUrl);
  const response = await fetchWithRetry(
    safeMediaUrl,
    { method: "GET" },
    {
      fetchFn: params.fetchFn,
      sleep: params.sleep,
      maxRetries: params.maxRetries,
      baseRetryDelayMs: params.baseRetryDelayMs,
      token: params.token,
    },
  );

  const ext = inferImageExtension(response.headers.get("content-type"), safeMediaUrl);
  const filename = `${params.id}.${ext}`;
  const targetPath = path.join(params.mediaDir, filename);
  const bytes = new Uint8Array(await response.arrayBuffer());
  await writeFile(targetPath, bytes);
  params.existingFiles.add(filename);
  return `media/${filename}`;
}

function resolveChildImageUrl(child: InstagramRawChild): string | undefined {
  if (child.media_type === "VIDEO") {
    return child.thumbnail_url;
  }
  return child.media_url ?? child.thumbnail_url;
}

function resolvePostCoverUrl(post: InstagramRawMedia): string | undefined {
  if (post.media_type === "VIDEO") {
    return post.thumbnail_url;
  }
  if (post.media_type === "IMAGE") {
    return post.media_url ?? post.thumbnail_url;
  }
  // CAROUSEL_ALBUM: prefer cover media_url unless first slide is a video lacking an image media_url
  const firstChild = post.children?.data?.[0];
  const firstChildUrl = firstChild ? resolveChildImageUrl(firstChild) : undefined;
  if (post.media_url) {
    return post.media_url;
  }
  return post.thumbnail_url ?? firstChildUrl;
}

async function readExistingManifestOrEmpty(manifestPath: string): Promise<InstagramManifestItem[]> {
  try {
    const raw = await readFile(manifestPath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    const validated = instagramManifestSchema.safeParse(parsed);
    if (validated.success) {
      return validated.data;
    }
  } catch {
    // Missing or unreadable manifest falls back to []
  }
  return [];
}

async function listExistingFiles(dir: string): Promise<Set<string>> {
  try {
    const entries = await readdir(dir);
    return new Set(entries);
  } catch {
    return new Set();
  }
}

/**
 * Fetches all media pages via Unified Login SUAT (or IGAA token), downloads media locally,
 * validates with Zod, and writes `src/assets/instagram/manifest.json`.
 */
export async function syncInstagram(
  options: SyncInstagramOptions = {},
): Promise<SyncInstagramResult> {
  const env = options.env ?? process.env;
  const rootDir = options.rootDir ?? process.cwd();
  const fetchFn = options.fetchFn ?? globalThis.fetch;
  const sleep = options.sleep ?? defaultSleep;
  const maxPages = options.maxPages ?? MAX_PAGES;
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const baseRetryDelayMs = options.baseRetryDelayMs ?? DEFAULT_BASE_RETRY_DELAY_MS;
  const logger = options.logger ?? defaultLogger;

  const instagramDir = path.join(rootDir, "src", "assets", "instagram");
  const mediaDir = path.join(instagramDir, "media");
  const manifestPath = path.join(instagramDir, "manifest.json");

  await mkdir(mediaDir, { recursive: true });

  const accessToken = env.INSTAGRAM_ACCESS_TOKEN?.trim();
  const userId = env.INSTAGRAM_USER_ID?.trim();
  const apiVersion = env.INSTAGRAM_API_VERSION?.trim() || DEFAULT_API_VERSION;

  if (!accessToken || !userId) {
    logger.warn(
      "[sync:instagram] Missing INSTAGRAM_ACCESS_TOKEN or INSTAGRAM_USER_ID; preserving existing cache or writing empty manifest.",
    );
    const existing = await readExistingManifestOrEmpty(manifestPath);
    let hasManifestFile = false;
    try {
      const s = await stat(manifestPath);
      hasManifestFile = s.isFile();
    } catch {
      hasManifestFile = false;
    }
    if (!hasManifestFile) {
      await writeFile(manifestPath, `${JSON.stringify(existing, null, 2)}\n`, "utf8");
    }
    return {
      status: "skipped",
      reason: "missing-credentials",
      count: existing.length,
      manifestPath,
      items: existing,
    };
  }

  const host = resolveGraphHost(accessToken);
  let nextUrl: string | undefined = buildMediaRequestUrl({
    host,
    apiVersion,
    userId,
  });

  const rawPosts: InstagramRawMedia[] = [];
  for (let page = 0; page < maxPages && nextUrl; page++) {
    const requestUrl = stripAccessTokenParam(nextUrl);
    const response = await fetchWithRetry(
      requestUrl,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
      },
      {
        fetchFn,
        sleep,
        maxRetries,
        baseRetryDelayMs,
        token: accessToken,
      },
    );

    const json = (await response.json()) as unknown;
    const parsed = instagramApiResponseSchema.parse(json);
    rawPosts.push(...parsed.data);

    if (parsed.paging?.next) {
      const strippedNext = stripAccessTokenParam(parsed.paging.next);
      nextUrl = strippedNext === requestUrl ? undefined : strippedNext;
    } else {
      nextUrl = undefined;
    }
  }

  const existingFiles = await listExistingFiles(mediaDir);
  const manifestItems: InstagramManifestItem[] = [];

  for (const post of rawPosts) {
    const coverUrl = resolvePostCoverUrl(post);
    if (!coverUrl) {
      logger.warn(
        `[sync:instagram] Skipping ${post.media_type} post ${post.id}: no downloadable image URL.`,
      );
      continue;
    }

    const localMediaPath = await ensureCachedMediaFile({
      id: post.id,
      sourceUrl: coverUrl,
      mediaDir,
      existingFiles,
      fetchFn,
      sleep,
      maxRetries,
      baseRetryDelayMs,
      token: accessToken,
    });

    let normalizedChildren: InstagramManifestChild[] | undefined;
    if (post.media_type === "CAROUSEL_ALBUM" && post.children?.data?.length) {
      const childrenList: InstagramManifestChild[] = [];
      for (const child of post.children.data) {
        const childUrl = resolveChildImageUrl(child);
        if (!childUrl) {
          logger.warn(
            `[sync:instagram] Skipping carousel child ${child.id} (${child.media_type}) in post ${post.id}: no downloadable image URL.`,
          );
          continue;
        }
        const childLocalPath = await ensureCachedMediaFile({
          id: child.id,
          sourceUrl: childUrl,
          mediaDir,
          existingFiles,
          fetchFn,
          sleep,
          maxRetries,
          baseRetryDelayMs,
          token: accessToken,
        });
        childrenList.push({
          id: child.id,
          mediaType: child.media_type,
          localMediaPath: childLocalPath,
        });
      }
      if (childrenList.length > 0) {
        normalizedChildren = childrenList;
      }
    }

    manifestItems.push({
      id: post.id,
      mediaType: post.media_type,
      ...(post.caption !== undefined ? { caption: post.caption } : {}),
      permalink: post.permalink,
      timestamp: post.timestamp,
      localMediaPath,
      ...(normalizedChildren ? { children: normalizedChildren } : {}),
    });
  }

  const validatedManifest = instagramManifestSchema.parse(manifestItems);
  await writeFile(manifestPath, `${JSON.stringify(validatedManifest, null, 2)}\n`, "utf8");
  logger.info(`[sync:instagram] Synced ${validatedManifest.length} Instagram posts from ${host}.`);

  return {
    status: "synced",
    host,
    count: validatedManifest.length,
    manifestPath,
    items: validatedManifest,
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

  syncInstagram().catch((error: unknown) => {
    const token = process.env.INSTAGRAM_ACCESS_TOKEN;
    const rawMessage = error instanceof Error ? error.message : String(error);
    console.error(`[sync:instagram] Failed: ${sanitizeLogText(rawMessage, token)}`);
    process.exitCode = 1;
  });
}
