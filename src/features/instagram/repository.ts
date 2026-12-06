import type { ImageMetadata } from "astro";
import {
  instagramManifestSchema,
  type InstagramChildMediaType,
  type InstagramManifestItem,
  type InstagramMediaType,
} from "./schema.ts";

export interface InstagramPostChild {
  id: string;
  mediaType: InstagramChildMediaType;
  localMediaPath: string;
  image?: ImageMetadata;
}

export interface InstagramPost {
  id: string;
  mediaType: InstagramMediaType;
  caption?: string;
  permalink: string;
  timestamp: string;
  localMediaPath: string;
  image: ImageMetadata;
  children?: InstagramPostChild[];
}

export interface GetSyncedInstagramPostsOptions {
  manifest?: readonly InstagramManifestItem[];
  mediaMap?: Record<string, ImageMetadata>;
}

/** Validates and parses a raw manifest payload, returning `[]` if malformed or empty. */
export function parseInstagramManifest(raw: unknown): InstagramManifestItem[] {
  const result = instagramManifestSchema.safeParse(raw);
  return result.success ? result.data : [];
}

/** Loads the gitignored build-time Instagram manifest via Vite `import.meta.glob`. */
export function loadInstagramManifest(): InstagramManifestItem[] {
  if (typeof import.meta.glob !== "function") return [];
  const modules = import.meta.glob<{ default?: unknown }>("/src/assets/instagram/manifest.json", {
    eager: true,
  });
  const mod = modules["/src/assets/instagram/manifest.json"];
  const raw = mod?.default ?? mod;
  return parseInstagramManifest(raw);
}

/** Loads locally downloaded Instagram media assets via Vite `import.meta.glob`. */
export function loadInstagramMediaMap(): Record<string, ImageMetadata> {
  if (typeof import.meta.glob !== "function") return {};
  const modules = import.meta.glob<{ default?: ImageMetadata }>(
    "/src/assets/instagram/media/*.{jpg,jpeg,png,webp,avif,gif}",
    { eager: true },
  );
  const map: Record<string, ImageMetadata> = {};
  for (const [key, mod] of Object.entries(modules)) {
    const asset = mod?.default;
    if (asset && typeof asset === "object" && typeof asset.src === "string") {
      map[key] = asset;
    }
  }
  return map;
}

/** Resolves a safe relative `localMediaPath` (e.g. `media/123.jpg`) against the globbed media map. */
export function resolveMediaAsset(
  localMediaPath: string,
  mediaMap: Record<string, ImageMetadata>,
): ImageMetadata | undefined {
  const clean = localMediaPath.replace(/^\/+|^\.\//g, "");
  const fullKey = clean.startsWith("src/assets/instagram/")
    ? `/${clean}`
    : `/src/assets/instagram/${clean}`;
  return mediaMap[fullKey] ?? mediaMap[localMediaPath];
}

/** Derives concise, screen-reader-friendly `alt` text from an optional caption or localized fallback. */
export function deriveInstagramAltText(caption: string | undefined, fallbackAlt: string): string {
  const normalized = caption?.replace(/\s+/g, " ").trim();
  if (!normalized) return fallbackAlt;
  if (normalized.length <= 140) return normalized;
  return `${normalized.slice(0, 137).trimEnd()}...`;
}

/** Joins the build-time manifest with local Astro `ImageMetadata` entries sorted newest-first. */
export function getSyncedInstagramPosts(
  options: GetSyncedInstagramPostsOptions = {},
): InstagramPost[] {
  const manifest = options.manifest
    ? parseInstagramManifest(options.manifest)
    : loadInstagramManifest();
  if (manifest.length === 0) return [];

  const mediaMap = options.mediaMap ?? loadInstagramMediaMap();
  const posts: InstagramPost[] = [];

  for (const item of manifest) {
    const image = resolveMediaAsset(item.localMediaPath, mediaMap);
    if (!image) continue;

    const children: InstagramPostChild[] | undefined = item.children?.map((child) => ({
      id: child.id,
      mediaType: child.mediaType,
      localMediaPath: child.localMediaPath,
      image: resolveMediaAsset(child.localMediaPath, mediaMap),
    }));

    posts.push({
      id: item.id,
      mediaType: item.mediaType,
      caption: item.caption,
      permalink: item.permalink,
      timestamp: item.timestamp,
      localMediaPath: item.localMediaPath,
      image,
      ...(children && children.length > 0 ? { children } : {}),
    });
  }

  posts.sort((a, b) => {
    const ta = Date.parse(a.timestamp);
    const tb = Date.parse(b.timestamp);
    if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
    return tb - ta;
  });

  return posts;
}
