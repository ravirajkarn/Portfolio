import { DEFAULT_LOCALE, type Locale } from "../../i18n/locales.ts";
import { getLocalizedPath } from "../../i18n/utils.ts";
import { CUSTOM_BLOG_POSTS } from "./custom-posts.ts";
import type { CustomBlogPostMeta, MarkdownBlogPostInput, UnifiedBlogPost } from "./types.ts";

const WORDS_PER_MINUTE = 220;

/** Normalize a filename, path, or frontmatter override into a lowercase hyphenated slug. */
export function normalizeBlogSlug(raw: string): string {
  const withoutExt = raw.replace(/\.(md|mdx)$/i, "").replace(/^\/+|\/+$/g, "");
  const segments = withoutExt
    .split("/")
    .map((segment) =>
      segment
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, ""),
    )
    .filter(Boolean);

  return segments.join("/") || "post";
}

function stripInlineMarkdown(raw: string): string {
  return raw
    .replace(/\u00a0/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\\([#*_<>[\]\\`~|])/g, "$1")
    .replace(/(\*\*|__|~~|==|`)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function stripMarkdownAndJsxForPlainText(body: string): string {
  return body
    .replace(/^\s*(import|export)\s.+$/gm, "")
    .replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_~=|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function humanizeSlug(raw: string): string {
  const leaf = raw.split("/").pop() ?? raw;
  return leaf
    .replace(/\.(md|mdx)$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Resolve post title from frontmatter, first Markdown `# Heading`, or formatted filename. */
export function extractTitleFallback(
  frontmatterTitle: string | undefined,
  body: string | undefined,
  idOrSlug: string,
): string {
  if (frontmatterTitle && frontmatterTitle.trim()) {
    return stripInlineMarkdown(frontmatterTitle);
  }
  if (body) {
    const withoutCode = body.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, "");
    const match = /^\s*#\s+(.+)$/m.exec(withoutCode);
    if (match?.[1]) {
      const cleaned = stripInlineMarkdown(match[1]);
      if (cleaned) return cleaned;
    }
  }
  return humanizeSlug(idOrSlug) || "Untitled Post";
}

/** Build a clean Markdown/JSX-free excerpt clamped cleanly to `maxLength` characters. */
export function extractPlainExcerpt(
  frontmatterDescription: string | undefined,
  body: string | undefined,
  maxLength = 160,
): string {
  const source =
    frontmatterDescription && frontmatterDescription.trim()
      ? stripInlineMarkdown(frontmatterDescription)
      : stripMarkdownAndJsxForPlainText(body ?? "");
  if (!source) return "";
  if (source.length <= maxLength) return source;
  const slice = source.slice(0, maxLength - 3);
  const boundary = slice.lastIndexOf(" ");
  const cut = boundary > Math.floor(maxLength * 0.6) ? slice.slice(0, boundary) : slice;
  return `${cut.trimEnd()}...`;
}

/** Count readable words in Markdown/MDX body text (excluding JSX import lines). */
export function countPlainWords(body: string | undefined): number {
  if (!body) return 0;
  const plain = stripMarkdownAndJsxForPlainText(body);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

/** Estimate reading time in minutes (minimum 1 minute). */
export function estimateReadingTime(body: string | undefined): number {
  const words = countPlainWords(body);
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

function parseOptionalDate(raw: Date | string | undefined): Date | undefined {
  if (!raw) return undefined;
  const date = raw instanceof Date ? raw : new Date(raw);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function normalizeTags(tags: readonly string[] | undefined): string[] {
  if (!tags || tags.length === 0) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const tag of tags) {
    const trimmed = tag.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

/** Resolve primary canonical route path for a post (`en` unprefixed, `hi` prefixed). */
export function resolveBlogCanonicalPath(post: Pick<UnifiedBlogPost, "slug" | "lang">): string {
  return getLocalizedPath(post.lang, `blog/${post.slug}`);
}

/**
 * Unify `.md`/`.mdx` collection entries and bespoke `.astro` posts, filter drafts,
 * give custom `.astro` pages collision precedence, and sort newest-first.
 */
export function mergeAndSortBlogPosts(
  markdownEntries: readonly MarkdownBlogPostInput[],
  customPosts: readonly CustomBlogPostMeta[] = CUSTOM_BLOG_POSTS,
  includeDrafts = false,
): UnifiedBlogPost[] {
  const bySlugAndLang = new Map<string, UnifiedBlogPost>();

  for (const entry of markdownEntries) {
    const draft = Boolean(entry.data.draft);
    if (!includeDrafts && draft) continue;

    const lang: Locale = entry.data.lang === "hi" ? "hi" : DEFAULT_LOCALE;
    const slug = normalizeBlogSlug(entry.data.slug ?? entry.id);
    const pubDate = parseOptionalDate(entry.data.pubDate);
    const updatedDate = parseOptionalDate(entry.data.updatedDate);
    const wordCount = countPlainWords(entry.body);
    const readingMinutes = estimateReadingTime(entry.body);
    const title = extractTitleFallback(entry.data.title, entry.body, slug);
    const description = extractPlainExcerpt(entry.data.description, entry.body) || title;

    bySlugAndLang.set(`${lang}:${slug}`, {
      kind: "markdown",
      id: `blog:${lang}:${slug}`,
      collectionId: entry.id,
      slug,
      title,
      description,
      pubDate,
      updatedDate,
      sortTimestamp: (updatedDate ?? pubDate)?.getTime() ?? 0,
      tags: normalizeTags(entry.data.tags),
      lang,
      draft,
      articleType: entry.data.articleType === "BlogPosting" ? "BlogPosting" : "TechArticle",
      coverImage: entry.data.coverImage,
      coverAlt: entry.data.coverAlt,
      canonicalUrl: entry.data.canonicalUrl,
      noindex: Boolean(entry.data.noindex),
      readingMinutes,
      wordCount,
    });
  }

  // Bespoke `.astro` pages win on slug collisions (mirrors Astro static-over-dynamic route priority)
  for (const custom of customPosts) {
    const draft = Boolean(custom.draft);
    const lang: Locale = custom.lang === "hi" ? "hi" : DEFAULT_LOCALE;
    const slug = normalizeBlogSlug(custom.slug);
    const key = `${lang}:${slug}`;

    if (draft) {
      bySlugAndLang.delete(key);
      if (!includeDrafts) continue;
    }

    const pubDate = parseOptionalDate(custom.pubDate);
    const updatedDate = parseOptionalDate(custom.updatedDate);
    const readingMinutes = Math.max(1, custom.estimatedReadMinutes ?? 5);

    bySlugAndLang.set(key, {
      kind: "custom",
      id: `blog:${lang}:${slug}`,
      slug,
      title: custom.title,
      description: extractPlainExcerpt(custom.description, undefined) || custom.title,
      pubDate,
      updatedDate,
      sortTimestamp: (updatedDate ?? pubDate)?.getTime() ?? 0,
      tags: normalizeTags(custom.tags),
      lang,
      draft,
      articleType: custom.articleType,
      layoutMode: custom.layoutMode,
      coverImage: custom.coverImage,
      coverAlt: custom.coverAlt,
      canonicalUrl: custom.canonicalUrl,
      noindex: Boolean(custom.noindex),
      readingMinutes,
      wordCount: readingMinutes * WORDS_PER_MINUTE,
    });
  }

  return Array.from(bySlugAndLang.values()).sort((a, b) => {
    const aTime = a.pubDate?.getTime() ?? a.sortTimestamp;
    const bTime = b.pubDate?.getTime() ?? b.sortTimestamp;
    if (bTime !== aTime) return bTime - aTime;
    return a.slug.localeCompare(b.slug);
  });
}

/** Return top tag-matched related posts (preferring shared tags + matching language). */
export function getRelatedBlogPosts(
  target: UnifiedBlogPost,
  allPosts: readonly UnifiedBlogPost[],
  limit = 3,
): UnifiedBlogPost[] {
  const targetTags = new Set(target.tags.map((t) => t.toLowerCase()));
  const scored: Array<{ post: UnifiedBlogPost; score: number }> = [];

  for (const candidate of allPosts) {
    if (candidate.slug === target.slug && candidate.lang === target.lang) continue;
    let score = candidate.lang === target.lang ? 1 : 0;
    for (const tag of candidate.tags) {
      if (targetTags.has(tag.toLowerCase())) {
        score += 3;
      }
    }
    if (score > 0 || targetTags.size === 0) {
      scored.push({ post: candidate, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.post.pubDate?.getTime() ?? 0) - (a.post.pubDate?.getTime() ?? 0);
  });

  return scored.slice(0, limit).map((entry) => entry.post);
}
