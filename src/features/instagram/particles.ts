import type { Locale } from "../../i18n/locales.ts";
import { useTranslations } from "../../i18n/ui.ts";
import { getLocalizedPath } from "../../i18n/utils.ts";
import type { ParticleContentItem } from "../particles/types.ts";
import { deriveInstagramAltText, type InstagramPost } from "./repository.ts";
import type { InstagramManifestItem } from "./schema.ts";

export interface MapInstagramParticleOptions {
  /** Optional map of `localMediaPath` (or `/src/assets/instagram/...`) -> optimized image URL. */
  imageSrcByPath?: Record<string, string>;
  /** Optional internal portfolio destination URL (defaults to localized `/about#instagram-gallery`). */
  href?: string;
  /** Maximum number of social particle payloads to emit (defaults to 6). */
  limit?: number;
}

function truncateText(text: string, maxLength: number): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 3).trimEnd()}...`;
}

function resolveMappedImageSrc(
  localMediaPath: string,
  imageSrcByPath?: Record<string, string>,
): string | undefined {
  if (!imageSrcByPath) return undefined;
  const clean = localMediaPath.replace(/^\/+|^\.\//g, "");
  return (
    imageSrcByPath[localMediaPath] ??
    imageSrcByPath[clean] ??
    imageSrcByPath[`/src/assets/instagram/${clean}`]
  );
}

/**
 * Typed mapper feeding synced Instagram manifest items into the `social` domain payload
 * consumed by `src/features/particles/`.
 */
export function mapInstagramManifestToParticleItems(
  items: readonly InstagramManifestItem[],
  locale: Locale,
  options: MapInstagramParticleOptions = {},
): ParticleContentItem[] {
  const t = useTranslations(locale);
  const limit = options.limit ?? 6;
  const href = options.href ?? `${getLocalizedPath(locale, "about")}#instagram-gallery`;

  return items.slice(0, Math.max(0, limit)).map((item) => {
    const caption = item.caption?.trim();
    const title = caption ? truncateText(caption, 72) : t.particles.entries.socialTitle;
    const summary = caption ? truncateText(caption, 160) : t.particles.entries.socialSummary;
    const imageSrc = resolveMappedImageSrc(item.localMediaPath, options.imageSrcByPath);

    return {
      id: `social:${item.id}`,
      domain: "social",
      title,
      summary,
      href,
      ctaLabel: t.particles.modalOpenLink,
      badge: t.particles.domains.social,
      date: item.timestamp,
      ...(imageSrc ? { imageSrc } : {}),
      imageAlt: deriveInstagramAltText(caption, t.instagram.fallbackAlt),
    };
  });
}

/**
 * Typed mapper feeding hydrated `InstagramPost` objects (with matched Astro `ImageMetadata`)
 * into the `social` domain payload for `src/features/particles/`.
 */
export function mapInstagramPostsToParticleItems(
  posts: readonly InstagramPost[],
  locale: Locale,
  options: Omit<MapInstagramParticleOptions, "imageSrcByPath"> & {
    resolvedImageSrcById?: Record<string, string>;
  } = {},
): ParticleContentItem[] {
  const imageSrcByPath: Record<string, string> = {};
  for (const post of posts) {
    const resolved = options.resolvedImageSrcById?.[post.id] ?? post.image.src;
    if (resolved) {
      imageSrcByPath[post.localMediaPath] = resolved;
    }
  }
  return mapInstagramManifestToParticleItems(posts, locale, {
    ...options,
    imageSrcByPath,
  });
}
