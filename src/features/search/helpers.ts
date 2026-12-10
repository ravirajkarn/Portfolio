import type { Locale } from "../../i18n/locales";
import type {
  NormalizedSearchResult,
  NormalizedSubResult,
  PagefindFilters,
  PagefindResultData,
  SearchExcerptSegment,
  SearchFilterSection,
  SearchSection,
} from "./types";

const VALID_SECTIONS: readonly SearchSection[] = ["pages", "projects", "blog", "notes"];

const SECTION_PRIORITY: Record<SearchSection, number> = {
  pages: 0,
  projects: 1,
  blog: 2,
  notes: 3,
};

/**
 * Builds Pagefind compound filters for the active UI locale and section chip.
 * English queries strictly scope to `lang: "en"`, whereas Hindi queries include
 * localized Hindi content plus canonical English Notes and Blog articles without
 * matching duplicate non-canonical `/hi/notes/*` pages (which opt out via `searchable={false}`).
 */
export function buildPagefindFilters(
  locale: Locale,
  activeSection: SearchFilterSection,
): PagefindFilters {
  if (locale === "en") {
    return activeSection === "all" ? { lang: "en" } : { lang: "en", section: activeSection };
  }

  const hindiScope: PagefindFilters = {
    any: [{ lang: "hi" }, { section: "notes" }, { section: "blog" }],
  };

  if (activeSection === "all") {
    return hindiScope;
  }

  return {
    all: [hindiScope, { section: activeSection }],
  };
}

/**
 * Builds strict Notes-only Pagefind filters (`section: "notes"`), intentionally
 * omitting `lang` so both English and Hindi `/notes` views search all canonical Notes.
 */
export function buildNotesOnlyFilters(tag?: string): PagefindFilters {
  const trimmedTag = tag?.trim();
  return trimmedTag ? { section: "notes", tag: trimmedTag } : { section: "notes" };
}

/**
 * Defensive post-fetch guard ensuring a search candidate truly belongs to the
 * canonical Notes section and resolves to `/notes/<slug>` with a non-empty slug.
 */
export function isNotesOnlyResult(
  result: {
    url?: string;
    filters?: Record<string, string[] | undefined>;
    section?: SearchSection;
  },
  baseUrl = import.meta.env?.BASE_URL ?? "/Portfolio",
): boolean {
  const rawUrl = result?.url?.trim() ?? "";
  if (!rawUrl || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl)) {
    return false;
  }

  const filterSections = result.filters?.section;
  if (Array.isArray(filterSections) && !filterSections.includes("notes")) {
    return false;
  }
  if (!Array.isArray(filterSections) && result.section && result.section !== "notes") {
    return false;
  }

  const normalized = normalizePagefindUrl(rawUrl);
  const pathname = normalized.split("#")[0].split("?")[0];
  const cleanBase = baseUrl.trim().replace(/\/+$/, "");
  const notesPrefix = `${cleanBase}/notes/`;

  if (!pathname.startsWith(notesPrefix)) {
    return false;
  }

  return pathname.slice(notesPrefix.length).length > 0;
}

/**
 * Normalizes Pagefind result URLs into clean canonical paths while preserving `#hash`
 * fragments and rejecting unsafe URL schemes (`javascript:`, `data:`, etc.).
 */
export function normalizePagefindUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "/";

  // Disallow non-http(s) explicit schemes (only relative paths or http/https URLs allowed)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return "/";
  }

  const hashIndex = trimmed.indexOf("#");
  const basePart = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;
  const hashPart = hashIndex >= 0 ? trimmed.slice(hashIndex) : "";

  let cleanPath = basePart.replace(/\/index\.html$/i, "/");
  if (cleanPath.length > 1 && cleanPath.endsWith("/")) {
    cleanPath = cleanPath.slice(0, -1);
  }
  if (!cleanPath.startsWith("/") && !/^https?:\/\//i.test(cleanPath)) {
    cleanPath = `/${cleanPath}`;
  }

  return `${cleanPath}${hashPart}`;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/g, "&");
}

/**
 * Converts a Pagefind excerpt HTML snippet into safe `{ text, highlight }` segments,
 * preserving `<mark>` highlights and stripping any other tags/scripts.
 */
export function parseSearchExcerpt(rawHtml: string): SearchExcerptSegment[] {
  if (!rawHtml) return [];

  const withoutDangerousBlocks = rawHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ");

  const tokenRegex = /<mark\b[^>]*>([\s\S]*?)<\/mark>/gi;
  const segments: SearchExcerptSegment[] = [];
  let lastIndex = 0;

  for (const match of withoutDangerousBlocks.matchAll(tokenRegex)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      const plain = decodeHtmlEntities(
        withoutDangerousBlocks.slice(lastIndex, index).replace(/<[^>]+>/g, ""),
      );
      if (plain) {
        segments.push({ text: plain, highlight: false });
      }
    }

    const markedInner = decodeHtmlEntities(match[1].replace(/<[^>]+>/g, ""));
    if (markedInner) {
      segments.push({ text: markedInner, highlight: true });
    }
    lastIndex = index + match[0].length;
  }

  if (lastIndex < withoutDangerousBlocks.length) {
    const tail = decodeHtmlEntities(
      withoutDangerousBlocks.slice(lastIndex).replace(/<[^>]+>/g, ""),
    );
    if (tail) {
      segments.push({ text: tail, highlight: false });
    }
  }

  return segments;
}

function resolveSection(value: string | undefined): SearchSection {
  if (value && (VALID_SECTIONS as readonly string[]).includes(value)) {
    return value as SearchSection;
  }
  return "pages";
}

function resolveLocaleMeta(value: string | undefined): Locale {
  return value === "hi" ? "hi" : "en";
}

function deriveFallbackTitle(url: string): string {
  const withoutHash = url.split("#")[0];
  const segment = withoutHash.split("/").filter(Boolean).pop() ?? "Home";
  return segment.replace(/[-_]+/g, " ");
}

export const normalizeSearchResultUrl = normalizePagefindUrl;
export const parseSafeExcerptTokens = parseSearchExcerpt;

/**
 * Converts a hydrated Pagefind `PagefindResultData` object into our normalized structure.
 */
export function normalizeSearchResult(
  id: string,
  score: number,
  data: PagefindResultData,
  maxSubResults = 3,
): NormalizedSearchResult {
  const url = normalizePagefindUrl(data.url);
  const rawSection = data.filters?.section?.[0] ?? data.meta?.section;
  const rawLang = data.filters?.lang?.[0] ?? data.meta?.lang;
  const title = (data.meta?.title ?? "").trim() || deriveFallbackTitle(url);

  const subResults: NormalizedSubResult[] = [];
  const seenSubUrls = new Set<string>([url]);

  for (const sub of data.sub_results ?? []) {
    const subUrl = normalizePagefindUrl(sub.url);
    if (seenSubUrls.has(subUrl)) continue;
    seenSubUrls.add(subUrl);

    const subTitle = sub.title.trim();
    if (!subTitle) continue;

    subResults.push({
      title: subTitle,
      url: subUrl,
      excerptSegments: parseSearchExcerpt(sub.excerpt),
    });
    if (subResults.length >= maxSubResults) break;
  }

  return {
    id,
    url,
    title,
    section: resolveSection(rawSection),
    lang: resolveLocaleMeta(rawLang),
    score,
    excerptSegments: parseSearchExcerpt(data.excerpt),
    subResults,
  };
}

function normalizeMatchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

function tokenizeText(value: string): string[] {
  const norm = normalizeMatchText(value);
  return norm ? norm.split(/\s+/) : [];
}

function getLastSlugSegment(url: string): string {
  const withoutHash = url.split("#")[0];
  return (withoutHash.split("/").filter(Boolean).pop() ?? "").toLowerCase();
}

function getMatchTier(query: string, item: NormalizedSearchResult): 1 | 2 | 3 | 4 {
  const rawQueryLower = query.trim().toLowerCase();
  const queryNorm = normalizeMatchText(query);
  if (!queryNorm) return 4;

  const titleNorm = normalizeMatchText(item.title);
  const slugRaw = getLastSlugSegment(item.url);
  const slugNorm = normalizeMatchText(slugRaw);

  // Tier 1: exact normalized title or exact last URL-slug match
  if (titleNorm === queryNorm || slugNorm === queryNorm || slugRaw === rawQueryLower) {
    return 1;
  }

  const titleTokens = tokenizeText(item.title);
  const slugTokens = tokenizeText(slugRaw);
  const queryTokens = queryNorm.split(/\s+/);
  const allQueryTokensInTitle =
    queryTokens.length > 0 && queryTokens.every((token) => titleTokens.includes(token));
  const allQueryTokensInSlug =
    queryTokens.length > 0 && queryTokens.every((token) => slugTokens.includes(token));

  // Tier 2: prefix match or whole-word token match in title or slug
  if (
    titleNorm.startsWith(`${queryNorm} `) ||
    titleNorm.startsWith(queryNorm) ||
    slugNorm.startsWith(`${queryNorm} `) ||
    slugNorm.startsWith(queryNorm) ||
    allQueryTokensInTitle ||
    allQueryTokensInSlug
  ) {
    return 2;
  }

  // Tier 3: substring match anywhere in title or slug
  if (titleNorm.includes(queryNorm) || slugNorm.includes(queryNorm)) {
    return 3;
  }

  // Tier 4: body-only match
  return 4;
}

/**
 * Deterministic result ranking overlay on top of Pagefind's native relevance scores.
 * Prioritizes:
 * - Tier 1: Exact normalized title or exact last URL-slug match
 * - Tier 2: Title/slug prefix or whole-word match (e.g. "why" -> "Why Me" / why-me)
 * - Tier 3: Substring match in title/slug
 * - Tier 4: Body-only matches (preserving Pagefind's native relevance score)
 * Within Tiers 1-3, breaks ties by section hierarchy: pages > projects > blog > notes.
 */
export function rankSearchResults(
  query: string,
  items: readonly NormalizedSearchResult[],
): NormalizedSearchResult[] {
  const trimmed = query.trim();
  if (!trimmed) return [...items];

  const ranked = items.map((item) => ({
    item,
    tier: getMatchTier(trimmed, item),
  }));

  ranked.sort((a, b) => {
    if (a.tier !== b.tier) {
      return a.tier - b.tier;
    }

    if (a.tier <= 3) {
      const secDiff = SECTION_PRIORITY[a.item.section] - SECTION_PRIORITY[b.item.section];
      if (secDiff !== 0) {
        return secDiff;
      }
    }

    if (b.item.score !== a.item.score) {
      return b.item.score - a.item.score;
    }

    return a.item.title.localeCompare(b.item.title);
  });

  return ranked.map((entry) => entry.item);
}
