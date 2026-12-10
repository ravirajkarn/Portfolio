import type { Locale } from "../../i18n/locales";
import { withBase } from "../../i18n/base";
import {
  buildNotesOnlyFilters,
  buildPagefindFilters,
  isNotesOnlyResult,
  normalizePagefindUrl,
  normalizeSearchResult,
  rankSearchResults,
} from "./helpers";
import type {
  NormalizedSearchResult,
  PagefindApi,
  PagefindSearchResult,
  SearchExecutionResult,
  SearchFilterSection,
  SearchSection,
} from "./types";

const MAX_HYDRATED_MAIN = 16;
const MAX_HYDRATED_PAGES_BOOST = 6;
const MAX_RENDERED_RESULTS = 15;

export const PAGEFIND_BUNDLE_URL = withBase("/pagefind/pagefind.js");

let pagefindInitPromise: Promise<PagefindApi | null> | null = null;
let unavailableReason: "missing-index" | "error" | null = null;

function emptySectionCounts(): Record<SearchSection, number> {
  return { pages: 0, projects: 0, blog: 0, notes: 0 };
}

function extractSectionCounts(
  rawSectionFilters: Record<string, number> | undefined,
): Record<SearchSection, number> {
  const counts = emptySectionCounts();
  if (!rawSectionFilters) return counts;
  counts.pages = rawSectionFilters.pages ?? 0;
  counts.projects = rawSectionFilters.projects ?? 0;
  counts.blog = rawSectionFilters.blog ?? 0;
  counts.notes = rawSectionFilters.notes ?? 0;
  return counts;
}

/**
 * Lazily imports and initializes Pagefind's headless JS API once per session.
 * Never runs automatically on initial page boot.
 */
export function loadPagefind(): Promise<PagefindApi | null> {
  if (pagefindInitPromise) {
    return pagefindInitPromise;
  }

  unavailableReason = null;
  pagefindInitPromise = (async () => {
    try {
      const mod = (await import(/* @vite-ignore */ PAGEFIND_BUNDLE_URL)) as Partial<PagefindApi>;
      if (typeof mod?.init !== "function" || typeof mod?.search !== "function") {
        unavailableReason = "error";
        pagefindInitPromise = null;
        return null;
      }
      await mod.init();
      return mod as PagefindApi;
    } catch {
      unavailableReason = "missing-index";
      pagefindInitPromise = null;
      return null;
    }
  })();

  return pagefindInitPromise;
}

/**
 * Triggers Pagefind index loading & term preloading on modal open or typing.
 */
export async function preloadSearchTerm(
  term: string,
  locale: Locale,
  activeSection: SearchFilterSection = "all",
  loader: () => Promise<PagefindApi | null> = loadPagefind,
): Promise<void> {
  const trimmed = term.trim();
  if (!trimmed) {
    await loader();
    return;
  }
  const api = await loader();
  if (!api) return;
  await api.preload(trimmed, {
    filters: buildPagefindFilters(locale, activeSection),
  });
}

async function hydrateResults(
  entries: readonly PagefindSearchResult[],
  limit: number,
): Promise<NormalizedSearchResult[]> {
  const slice = entries.slice(0, limit);
  const hydrated = await Promise.all(
    slice.map(async (entry) => {
      const data = await entry.data();
      return normalizeSearchResult(entry.id, entry.score, data);
    }),
  );
  return hydrated;
}

export interface ExecuteSearchOptions {
  query: string;
  locale: Locale;
  activeSection: SearchFilterSection;
  loader?: () => Promise<PagefindApi | null>;
}

/**
 * Executes a Pagefind query, merges canonical core-page hits when filtering `all`,
 * deduplicates by normalized URL, and applies deterministic relevance ranking.
 */
export async function executeSearch({
  query,
  locale,
  activeSection,
  loader = loadPagefind,
}: ExecuteSearchOptions): Promise<SearchExecutionResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      items: [],
      totalCount: 0,
      sectionCounts: emptySectionCounts(),
    };
  }

  const api = await loader();
  if (!api) {
    return {
      items: [],
      totalCount: 0,
      sectionCounts: emptySectionCounts(),
      unavailableReason: unavailableReason ?? "missing-index",
    };
  }

  try {
    if (activeSection === "all") {
      const [mainResp, pagesResp] = await Promise.all([
        api.search(trimmed, { filters: buildPagefindFilters(locale, "all") }),
        api.search(trimmed, { filters: buildPagefindFilters(locale, "pages") }),
      ]);

      const [mainItems, pageItems] = await Promise.all([
        hydrateResults(mainResp.results, MAX_HYDRATED_MAIN),
        hydrateResults(pagesResp.results, MAX_HYDRATED_PAGES_BOOST),
      ]);

      const mergedByUrl = new Map<string, NormalizedSearchResult>();
      for (const item of [...mainItems, ...pageItems]) {
        const key = normalizePagefindUrl(item.url);
        const existing = mergedByUrl.get(key);
        if (!existing || item.score > existing.score) {
          mergedByUrl.set(key, item);
        }
      }

      const ranked = rankSearchResults(trimmed, Array.from(mergedByUrl.values())).slice(
        0,
        MAX_RENDERED_RESULTS,
      );

      return {
        items: ranked,
        totalCount: mainResp.results.length,
        sectionCounts: extractSectionCounts(mainResp.filters?.section),
      };
    }

    const resp = await api.search(trimmed, {
      filters: buildPagefindFilters(locale, activeSection),
    });

    const items = await hydrateResults(resp.results, MAX_HYDRATED_MAIN);
    const ranked = rankSearchResults(trimmed, items).slice(0, MAX_RENDERED_RESULTS);

    return {
      items: ranked,
      totalCount: resp.results.length,
      sectionCounts: extractSectionCounts(resp.filters?.section),
    };
  } catch {
    return {
      items: [],
      totalCount: 0,
      sectionCounts: emptySectionCounts(),
      unavailableReason: "error",
    };
  }
}

export interface SearchNotesOptions {
  tag?: string;
  limit?: number;
  baseUrl?: string;
  loader?: () => Promise<PagefindApi | null>;
}

export interface NotesSearchExecutionResult extends SearchExecutionResult {
  hasMore: boolean;
}

/**
 * Executes a strict Notes-only Pagefind search reusing the shared lazy singleton.
 * Never mixes results from core pages, blog posts, projects, or `/notes` indexes.
 */
export async function searchNotes(
  query: string,
  options: SearchNotesOptions = {},
): Promise<NotesSearchExecutionResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      items: [],
      totalCount: 0,
      sectionCounts: emptySectionCounts(),
      hasMore: false,
    };
  }

  const loader = options.loader ?? loadPagefind;
  const api = await loader();
  if (!api) {
    return {
      items: [],
      totalCount: 0,
      sectionCounts: emptySectionCounts(),
      hasMore: false,
      unavailableReason: unavailableReason ?? "missing-index",
    };
  }

  try {
    const limit = Math.max(1, options.limit ?? 12);
    const resp = await api.search(trimmed, {
      filters: buildNotesOnlyFilters(options.tag),
    });

    const hydratePool = Math.min(resp.results.length, Math.max(limit + 24, 48));
    const baseUrl = options.baseUrl ?? import.meta.env?.BASE_URL ?? "/Portfolio";

    const hydratedEntries = await Promise.all(
      resp.results.slice(0, hydratePool).map(async (entry) => ({
        entry,
        data: await entry.data(),
      })),
    );

    const validByUrl = new Map<string, NormalizedSearchResult>();
    for (const { entry, data } of hydratedEntries) {
      if (!isNotesOnlyResult({ url: data.url, filters: data.filters }, baseUrl)) {
        continue;
      }
      const normalized = normalizeSearchResult(entry.id, entry.score, data, 2);
      const key = normalizePagefindUrl(normalized.url);
      const existing = validByUrl.get(key);
      if (!existing || normalized.score > existing.score) {
        validByUrl.set(key, normalized);
      }
    }

    const ranked = rankSearchResults(trimmed, Array.from(validByUrl.values()));
    const items = ranked.slice(0, limit);
    const hasMore = ranked.length > items.length || resp.results.length > hydratePool;
    const totalCount =
      resp.results.length > hydratePool
        ? Math.max(ranked.length, resp.results.length)
        : ranked.length;

    return {
      items,
      totalCount,
      sectionCounts: extractSectionCounts(resp.filters?.section),
      hasMore,
    };
  } catch {
    return {
      items: [],
      totalCount: 0,
      sectionCounts: emptySectionCounts(),
      hasMore: false,
      unavailableReason: "error",
    };
  }
}
