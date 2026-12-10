import type { Locale } from "../../i18n/locales";

export type SearchSection = "notes" | "blog" | "projects" | "pages";
export type SearchFilterSection = "all" | SearchSection;

export interface PagefindSubResult {
  title: string;
  url: string;
  excerpt: string;
  anchor?: {
    element: string;
    id: string;
    text: string;
    location: number;
  };
}

export interface PagefindResultData {
  url: string;
  raw_url?: string;
  content: string;
  excerpt: string;
  meta: Record<string, string | undefined>;
  filters: Record<string, string[] | undefined>;
  sub_results?: PagefindSubResult[];
}

export interface PagefindSearchResult {
  id: string;
  score: number;
  words: number[];
  data: () => Promise<PagefindResultData>;
}

export type PagefindFilterValue = string | string[] | undefined;

export interface PagefindFilters {
  any?: PagefindFilters[];
  all?: PagefindFilters[];
  not?: PagefindFilters[];
  none?: PagefindFilters[];
  [key: string]: PagefindFilterValue | PagefindFilters[];
}

export interface PagefindSearchResponse {
  results: PagefindSearchResult[];
  unfilteredResultCount: number;
  filters: Record<string, Record<string, number>>;
  totalFilters: Record<string, Record<string, number>>;
  timings: {
    preload: number;
    search: number;
    total: number;
  };
}

export interface PagefindApi {
  init: () => Promise<void>;
  options: (opts: Record<string, unknown>) => Promise<void>;
  search: (
    term: string,
    opts?: {
      filters?: PagefindFilters;
      sort?: Record<string, "asc" | "desc">;
    },
  ) => Promise<PagefindSearchResponse>;
  debouncedSearch: (
    term: string,
    opts?: {
      filters?: PagefindFilters;
      sort?: Record<string, "asc" | "desc">;
    },
    debounceTimeoutMs?: number,
  ) => Promise<PagefindSearchResponse | null>;
  preload: (term: string, opts?: { filters?: PagefindFilters }) => Promise<void>;
  filters: () => Promise<Record<string, Record<string, number>>>;
}

export interface SearchExcerptSegment {
  text: string;
  highlight: boolean;
}

export interface NormalizedSubResult {
  title: string;
  url: string;
  excerptSegments: SearchExcerptSegment[];
}

export interface NormalizedSearchResult {
  id: string;
  url: string;
  title: string;
  section: SearchSection;
  lang: Locale;
  score: number;
  excerptSegments: SearchExcerptSegment[];
  subResults: NormalizedSubResult[];
}

export interface SearchExecutionResult {
  items: NormalizedSearchResult[];
  totalCount: number;
  sectionCounts: Record<SearchSection, number>;
  unavailableReason?: "missing-index" | "error";
}
