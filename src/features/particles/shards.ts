import type { ImageMetadata } from "astro";
import type { Locale } from "../../i18n/locales.ts";
import { DEFAULT_LOCALE } from "../../i18n/locales.ts";
import { useTranslations } from "../../i18n/ui.ts";
import { getLocalizedPath, withBase } from "../../i18n/utils.ts";
import {
  getSyncedInstagramPosts,
  mapInstagramPostsToParticleItems,
  type InstagramPost,
} from "../instagram/index.ts";
import { getNotesGraph } from "../notes/repository.ts";
import type { NoteSummary } from "../notes/types.ts";
import {
  getCuratedProjects,
  mapProjectsToParticleItems,
  type CuratedProject,
} from "../projects/index.ts";
import { buildSitePageDeckItems } from "./site-pages.ts";
import {
  PARTICLE_DECK_DOMAINS,
  PARTICLE_SHARD_SIZE,
  type ParticleDeckDomain,
  type ParticleDeckItem,
  type ParticleDeckMeta,
  type ParticleDomainShardInfo,
} from "./types.ts";

export {
  PARTICLE_DECK_DOMAINS,
  PARTICLE_SHARD_SIZE,
  type ParticleDeckDomain,
  type ParticleDeckItem,
  type ParticleDeckMeta,
  type ParticleDomainShardInfo,
};

export interface BuiltLocaleParticleDecks {
  meta: ParticleDeckMeta;
  shardsByDomain: Record<ParticleDeckDomain, ParticleDeckItem[][]>;
}

export interface RawBlogDeckPost {
  slug: string;
  title: string;
  summary: string;
  lang?: Locale;
  date?: string;
  tags?: readonly string[];
  draft?: boolean;
}

export interface BuildLocaleParticleDecksOptions {
  notes?: readonly NoteSummary[];
  projects?: readonly CuratedProject[];
  socialPosts?: readonly InstagramPost[];
  blogPosts?: readonly RawBlogDeckPost[];
  pages?: readonly ParticleDeckItem[];
  resolveSocialImageSrc?: (image: ImageMetadata) => Promise<string | undefined>;
  shardSize?: number;
}

function clampSummary(raw: string, fallback: string, maxLength = 160): string {
  const normalized = (raw || fallback).replace(/\s+/g, " ").trim() || fallback;
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 3).trimEnd()}...`;
}

function sanitizeTags(tags: readonly string[] | undefined): string[] | undefined {
  if (!tags || tags.length === 0) return undefined;
  const cleaned: string[] = [];
  for (const tag of tags) {
    const trimmed = tag.trim();
    if (!trimmed || cleaned.includes(trimmed)) continue;
    cleaned.push(trimmed);
    if (cleaned.length >= 4) break;
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function resolveHrefWithBase(rawHref: string): string {
  if (!rawHref) return withBase("/");
  if (rawHref.startsWith("https://") || rawHref.startsWith("http://")) return rawHref;
  const [pathPart, hashPart] = rawHref.split("#");
  const normalizedPath = withBase(pathPart || "/");
  return hashPart ? `${normalizedPath}#${hashPart}` : normalizedPath;
}

/** Split `items` into deterministic, non-overlapping shards of length `<= shardSize`. */
export function chunkItemsIntoShards<T>(
  items: readonly T[],
  shardSize = PARTICLE_SHARD_SIZE,
): T[][] {
  if (items.length === 0) return [];
  const size = Math.max(1, Math.floor(shardSize));
  const shards: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    shards.push(items.slice(i, i + size));
  }
  return shards;
}

/** Build deterministic domain metadata describing total items, shard counts, and fallback URLs. */
export function buildShardMeta(
  locale: Locale,
  domainItems: Record<ParticleDeckDomain, readonly ParticleDeckItem[]>,
  shardSize = PARTICLE_SHARD_SIZE,
): ParticleDeckMeta {
  const resolvedShardSize = Math.max(1, Math.floor(shardSize));
  const fallbackHrefs: Record<ParticleDeckDomain, string> = {
    notes: getLocalizedPath(locale, "notes"),
    projects: getLocalizedPath(locale, "projects"),
    social: `${getLocalizedPath(locale, "about")}#instagram-gallery`,
    blog: getLocalizedPath(locale, "blog"),
    pages: getLocalizedPath(locale, ""),
  };

  const domains = {} as Record<ParticleDeckDomain, ParticleDomainShardInfo>;
  for (const domain of PARTICLE_DECK_DOMAINS) {
    const count = domainItems[domain].length;
    domains[domain] = {
      count,
      shards: count === 0 ? 0 : Math.ceil(count / resolvedShardSize),
      fallbackHref: fallbackHrefs[domain],
    };
  }

  return {
    locale,
    shardSize: resolvedShardSize,
    domains,
  };
}

async function defaultResolveSocialImageSrc(image: ImageMetadata): Promise<string | undefined> {
  try {
    const { getImage } = await import("astro:assets");
    const optimized = await getImage({
      src: image,
      width: 640,
      format: "webp",
    });
    return optimized.src ? resolveHrefWithBase(optimized.src) : undefined;
  } catch {
    return image.src ? resolveHrefWithBase(image.src) : undefined;
  }
}

function mapNotesToDeckItems(notes: readonly NoteSummary[], locale: Locale): ParticleDeckItem[] {
  const t = useTranslations(locale);
  const items: ParticleDeckItem[] = [];
  for (const note of notes) {
    if (!note.published) continue;
    const tags = sanitizeTags(note.tags);
    const date = note.updatedAt ?? note.createdAt;
    items.push({
      id: `note:${note.slug}`,
      domain: "notes",
      title: note.title,
      summary: clampSummary(note.description, t.particles.entries.noteSummary),
      href: getLocalizedPath(locale, `notes/${note.slug}`),
      ctaLabel: t.particles.modalOpenLink,
      badge: `${t.particles.domains.notes} · ${note.lang.toUpperCase()}`,
      ...(date ? { date } : {}),
      ...(tags ? { tags } : {}),
    });
  }
  return items;
}

function mapBlogPostsToDeckItems(
  posts: readonly RawBlogDeckPost[],
  locale: Locale,
): ParticleDeckItem[] {
  const t = useTranslations(locale);
  const items: ParticleDeckItem[] = [];
  for (const post of posts) {
    if (post.draft) continue;
    const tags = sanitizeTags(post.tags);
    const postLocale = post.lang ?? DEFAULT_LOCALE;
    items.push({
      id: `blog:${post.slug}`,
      domain: "blog",
      title: post.title,
      summary: clampSummary(post.summary, t.particles.entries.blogSummary),
      href: getLocalizedPath(postLocale, `blog/${post.slug}`),
      ctaLabel: t.particles.modalOpenLink,
      badge: `${t.particles.domains.blog} · ${postLocale.toUpperCase()}`,
      ...(post.date ? { date: post.date } : {}),
      ...(tags ? { tags } : {}),
    });
  }
  return items;
}

function toLeanDeckItem(
  item: {
    id: string;
    title: string;
    summary: string;
    href?: string;
    ctaLabel?: string;
    badge?: string;
    date?: string;
    tags?: readonly string[];
    imageSrc?: string;
    imageAlt?: string;
  },
  domain: ParticleDeckDomain,
  fallbackHref: string,
  fallbackSummary: string,
): ParticleDeckItem {
  const tags = sanitizeTags(item.tags);
  return {
    id: item.id,
    domain,
    title: item.title,
    summary: clampSummary(item.summary, fallbackSummary),
    href: resolveHrefWithBase(item.href ?? fallbackHref),
    ...(item.ctaLabel ? { ctaLabel: item.ctaLabel } : {}),
    ...(item.badge ? { badge: item.badge } : {}),
    ...(item.date ? { date: item.date } : {}),
    ...(tags ? { tags } : {}),
    ...(item.imageSrc ? { imageSrc: resolveHrefWithBase(item.imageSrc) } : {}),
    ...(item.imageAlt ? { imageAlt: item.imageAlt } : {}),
  };
}

/** Pure builder assembling all domain shards and metadata without reading or writing cache state. */
export async function buildLocaleParticleDecks(
  locale: Locale,
  options: BuildLocaleParticleDecksOptions = {},
): Promise<BuiltLocaleParticleDecks> {
  const t = useTranslations(locale);
  const shardSize = Math.max(1, Math.floor(options.shardSize ?? PARTICLE_SHARD_SIZE));

  const notes = options.notes ?? getNotesGraph().notes;
  const noteItems = mapNotesToDeckItems(notes, locale);

  const projects = options.projects ?? getCuratedProjects();
  const mappedProjects =
    projects.length > 0
      ? mapProjectsToParticleItems(projects, locale, { limit: projects.length })
      : [];
  const projectItems = mappedProjects.map((item) =>
    toLeanDeckItem(
      item,
      "projects",
      getLocalizedPath(locale, "projects"),
      t.particles.entries.projectSummary,
    ),
  );

  const socialPosts = options.socialPosts ?? getSyncedInstagramPosts();
  let socialItems: ParticleDeckItem[] = [];
  if (socialPosts.length > 0) {
    const resolveImage = options.resolveSocialImageSrc ?? defaultResolveSocialImageSrc;
    const resolvedImageSrcById: Record<string, string> = {};
    for (const post of socialPosts) {
      const resolvedSrc = await resolveImage(post.image);
      if (resolvedSrc) {
        resolvedImageSrcById[post.id] = resolvedSrc;
      }
    }
    const mappedSocial = mapInstagramPostsToParticleItems(socialPosts, locale, {
      resolvedImageSrcById,
      limit: socialPosts.length,
    });
    const socialFallbackHref = `${getLocalizedPath(locale, "about")}#instagram-gallery`;
    socialItems = mappedSocial.map((item) =>
      toLeanDeckItem(item, "social", socialFallbackHref, t.particles.entries.socialSummary),
    );
  }

  let rawBlogPosts = options.blogPosts;
  if (!rawBlogPosts) {
    try {
      const { getPublishedBlogDeckInputs } = await import("../blog/collection.ts");
      rawBlogPosts = await getPublishedBlogDeckInputs();
    } catch {
      rawBlogPosts = [];
    }
  }
  const blogItems = rawBlogPosts ? mapBlogPostsToDeckItems(rawBlogPosts, locale) : [];

  const pageItems = (options.pages ?? buildSitePageDeckItems(locale)).map((item) =>
    toLeanDeckItem(item, "pages", getLocalizedPath(locale, ""), t.pages.home.description),
  );

  const domainItems: Record<ParticleDeckDomain, ParticleDeckItem[]> = {
    notes: noteItems,
    projects: projectItems,
    social: socialItems,
    blog: blogItems,
    pages: pageItems,
  };

  const meta = buildShardMeta(locale, domainItems, shardSize);
  const shardsByDomain = {
    notes: chunkItemsIntoShards(domainItems.notes, shardSize),
    projects: chunkItemsIntoShards(domainItems.projects, shardSize),
    social: chunkItemsIntoShards(domainItems.social, shardSize),
    blog: chunkItemsIntoShards(domainItems.blog, shardSize),
    pages: chunkItemsIntoShards(domainItems.pages, shardSize),
  };

  return { meta, shardsByDomain };
}

const localeDeckCache = new Map<Locale, Promise<BuiltLocaleParticleDecks>>();

/** Build-time memoized deck lookup shared across `meta.json` and `[shard].json` endpoints (live in dev). */
export function getLocaleParticleDecks(locale: Locale): Promise<BuiltLocaleParticleDecks> {
  if (import.meta.env?.DEV) {
    return buildLocaleParticleDecks(locale);
  }
  const existing = localeDeckCache.get(locale);
  if (existing) return existing;

  const pending = buildLocaleParticleDecks(locale).catch((err) => {
    localeDeckCache.delete(locale);
    throw err;
  });
  localeDeckCache.set(locale, pending);
  return pending;
}
