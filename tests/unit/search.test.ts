import { describe, expect, it } from "vite-plus/test";
import { executeSearch, searchNotes } from "../../src/features/search/client";
import {
  buildNotesOnlyFilters,
  buildPagefindFilters,
  isNotesOnlyResult,
  normalizePagefindUrl,
  normalizeSearchResult,
  parseSearchExcerpt,
  rankSearchResults,
} from "../../src/features/search/helpers";
import type {
  NormalizedSearchResult,
  PagefindApi,
  PagefindResultData,
} from "../../src/features/search/types";

describe("Search helpers & Pagefind integration", () => {
  it("builds locale-aware compound filters for English and Hindi", () => {
    expect(buildPagefindFilters("en", "all")).toEqual({ lang: "en" });
    expect(buildPagefindFilters("en", "notes")).toEqual({ lang: "en", section: "notes" });

    expect(buildPagefindFilters("hi", "all")).toEqual({
      any: [{ lang: "hi" }, { section: "notes" }, { section: "blog" }],
    });
    expect(buildPagefindFilters("hi", "notes")).toEqual({
      all: [
        { any: [{ lang: "hi" }, { section: "notes" }, { section: "blog" }] },
        { section: "notes" },
      ],
    });
    expect(buildPagefindFilters("hi", "projects")).toEqual({
      all: [
        { any: [{ lang: "hi" }, { section: "notes" }, { section: "blog" }] },
        { section: "projects" },
      ],
    });
  });

  it("normalizes Pagefind URLs and strips unsafe schemes", () => {
    expect(normalizePagefindUrl("/Portfolio/why-me/index.html")).toBe("/Portfolio/why-me");
    expect(normalizePagefindUrl("/Portfolio/about/index.html#ig-12345")).toBe(
      "/Portfolio/about#ig-12345",
    );
    expect(normalizePagefindUrl("/Portfolio/index.html")).toBe("/Portfolio");
    expect(normalizePagefindUrl("javascript:alert(1)")).toBe("/");
    expect(normalizePagefindUrl("data:text/html,hi")).toBe("/");
  });

  it("sanitizes search excerpts while preserving <mark> highlights only", () => {
    const raw =
      'Hello <mark class="hl">Why Me</mark> &amp; <script>alert(1)</script><img src=x onerror=alert(1)><em>world</em>';
    const segments = parseSearchExcerpt(raw);

    expect(segments).toEqual([
      { text: "Hello ", highlight: false },
      { text: "Why Me", highlight: true },
      { text: " &  world", highlight: false },
    ]);
  });

  it("normalizes sub-results without duplicating the parent page URL", () => {
    const data: PagefindResultData = {
      url: "/Portfolio/about/index.html",
      content: "Beyond Code photography",
      excerpt: "Sample <mark>photography</mark> caption",
      meta: { title: "About Me", section: "pages", lang: "en" },
      filters: { section: ["pages"], lang: ["en"] },
      sub_results: [
        {
          title: "About Me",
          url: "/Portfolio/about/index.html",
          excerpt: "Root duplicate should be dropped",
        },
        {
          title: "Sunset over mountains",
          url: "/Portfolio/about/index.html#ig-999",
          excerpt: "Deep Instagram <mark>sunset</mark>",
        },
      ],
    };

    const normalized = normalizeSearchResult("id-1", 0.85, data);
    expect(normalized.url).toBe("/Portfolio/about");
    expect(normalized.section).toBe("pages");
    expect(normalized.subResults).toHaveLength(1);
    expect(normalized.subResults[0]?.url).toBe("/Portfolio/about#ig-999");
  });

  it("ranks 'why' with Why Me (#1) ahead of Notes titled 'Why ...' and body matches", () => {
    const noteBody: NormalizedSearchResult = {
      id: "note-body",
      url: "/Portfolio/notes/cpp-smart-pointers",
      title: "Smart Pointers",
      section: "notes",
      lang: "en",
      score: 9.5,
      excerptSegments: [],
      subResults: [],
    };
    const noteTitlePrefix: NormalizedSearchResult = {
      id: "note-title",
      url: "/Portfolio/notes/why-templates",
      title: "Why Templates Matter",
      section: "notes",
      lang: "en",
      score: 8.8,
      excerptSegments: [],
      subResults: [],
    };
    const blogTitlePrefix: NormalizedSearchResult = {
      id: "blog-title",
      url: "/Portfolio/blog/why-ags",
      title: "Why AGS Works",
      section: "blog",
      lang: "en",
      score: 8.0,
      excerptSegments: [],
      subResults: [],
    };
    const whyMePage: NormalizedSearchResult = {
      id: "page-why-me",
      url: "/Portfolio/why-me",
      title: "Why Me",
      section: "pages",
      lang: "en",
      score: 4.2,
      excerptSegments: [],
      subResults: [],
    };

    const ranked = rankSearchResults("why", [
      noteBody,
      noteTitlePrefix,
      blogTitlePrefix,
      whyMePage,
    ]);
    expect(ranked.map((r) => r.url)).toEqual([
      "/Portfolio/why-me",
      "/Portfolio/blog/why-ags",
      "/Portfolio/notes/why-templates",
      "/Portfolio/notes/cpp-smart-pointers",
    ]);
  });

  it("ranks exact Blog or Note titles ahead of core-page body mentions", () => {
    const aboutBodyHit: NormalizedSearchResult = {
      id: "about-body",
      url: "/Portfolio/about",
      title: "About Me",
      section: "pages",
      lang: "en",
      score: 9.2,
      excerptSegments: [],
      subResults: [],
    };
    const blogExactTitle: NormalizedSearchResult = {
      id: "blog-exact",
      url: "/Portfolio/blog/working-with-ags",
      title: "Working with AGS",
      section: "blog",
      lang: "en",
      score: 5.1,
      excerptSegments: [],
      subResults: [],
    };

    const ranked = rankSearchResults("working with ags", [aboutBodyHit, blogExactTitle]);
    expect(ranked.map((r) => r.url)).toEqual([
      "/Portfolio/blog/working-with-ags",
      "/Portfolio/about",
    ]);
  });

  it("merges parallel 'pages' search when filtering 'all' and deduplicates URLs", async () => {
    const recordedFilters: unknown[] = [];
    const mockApi: PagefindApi = {
      init: async () => {},
      options: async () => {},
      preload: async () => {},
      filters: async () => ({}),
      debouncedSearch: async () => null,
      search: async (
        _term,
        opts,
      ): Promise<import("../../src/features/search/types").PagefindSearchResponse> => {
        recordedFilters.push(opts?.filters);
        const isPages =
          typeof opts?.filters?.section === "string" && opts.filters.section === "pages";
        if (isPages) {
          return {
            results: [
              {
                id: "page-why",
                score: 3.1,
                words: [1],
                data: async () => ({
                  url: "/Portfolio/why-me/index.html",
                  content: "Why Me overview",
                  excerpt: "<mark>Why</mark> Me",
                  meta: { title: "Why Me", section: "pages", lang: "en" },
                  filters: { section: ["pages"], lang: ["en"] },
                }),
              },
            ],
            unfilteredResultCount: 1,
            filters: { section: { pages: 1 } },
            totalFilters: { section: { pages: 6 } },
            timings: { preload: 0, search: 1, total: 1 },
          };
        }
        return {
          results: [
            {
              id: "note-why",
              score: 9.0,
              words: [1],
              data: async () => ({
                url: "/Portfolio/notes/why-notes/index.html",
                content: "Why notes exist",
                excerpt: "<mark>Why</mark> notes",
                meta: { title: "Why Notes", section: "notes", lang: "en" },
                filters: { section: ["notes"], lang: ["en"] },
              }),
            },
          ],
          unfilteredResultCount: 2,
          filters: { section: { notes: 1, pages: 1 } },
          totalFilters: { section: { notes: 10, pages: 6 } },
          timings: { preload: 0, search: 1, total: 1 },
        };
      },
    };

    const result = await executeSearch({
      query: "why",
      locale: "en",
      activeSection: "all",
      loader: async () => mockApi,
    });

    expect(recordedFilters).toEqual([{ lang: "en" }, { lang: "en", section: "pages" }]);
    expect(result.items[0]?.url).toBe("/Portfolio/why-me");
    expect(result.items).toHaveLength(2);
    expect(result.sectionCounts.notes).toBe(1);
    expect(result.sectionCounts.pages).toBe(1);
  });

  it("short-circuits empty queries and handles unavailable indexes cleanly", async () => {
    let calls = 0;
    const emptyRes = await executeSearch({
      query: "   ",
      locale: "en",
      activeSection: "all",
      loader: async () => {
        calls++;
        return null;
      },
    });
    expect(calls).toBe(0);
    expect(emptyRes.items).toEqual([]);

    const missingRes = await executeSearch({
      query: "astro",
      locale: "en",
      activeSection: "all",
      loader: async () => null,
    });
    expect(missingRes.unavailableReason).toBe("missing-index");
    expect(missingRes.items).toEqual([]);
  });

  it("builds Notes-only filters without lang and enforces two-layer Notes-only result restraint", async () => {
    expect(buildNotesOnlyFilters()).toEqual({ section: "notes" });
    expect(buildNotesOnlyFilters("cpp")).toEqual({ section: "notes", tag: "cpp" });

    expect(
      isNotesOnlyResult(
        { url: "/Portfolio/notes/cpp/std-scoped-lock/index.html", filters: { section: ["notes"] } },
        "/Portfolio",
      ),
    ).toBe(true);
    expect(
      isNotesOnlyResult(
        { url: "/Portfolio/notes/sumit-kumar#bio", filters: { section: ["notes"] } },
        "/Portfolio/",
      ),
    ).toBe(true);

    // Explicitly reject /notes index, /hi/notes/*, core pages, blog, projects, wrong section, and unsafe schemes
    for (const badUrl of [
      "/Portfolio/notes",
      "/Portfolio/notes/index.html",
      "/Portfolio/hi/notes",
      "/Portfolio/hi/notes/cpp/cpp-index",
      "/Portfolio/why-me",
      "/Portfolio/blog/working-with-ags",
      "/Portfolio/projects/react-glass-greeter",
      "javascript:alert(1)",
      "https://evil.com/Portfolio/notes/fake",
    ]) {
      expect(
        isNotesOnlyResult({ url: badUrl, filters: { section: ["notes"] } }, "/Portfolio"),
        `Expected ${badUrl} to be rejected`,
      ).toBe(false);
    }

    expect(
      isNotesOnlyResult(
        { url: "/Portfolio/notes/cpp/cpp-index", filters: { section: ["pages"] } },
        "/Portfolio",
      ),
    ).toBe(false);

    const recordedFilters: unknown[] = [];
    const makeNoteEntry = (idx: number, url: string, section = "notes") => ({
      id: `entry-${idx}`,
      score: 10 - idx * 0.1,
      words: [1],
      data: async (): Promise<PagefindResultData> => ({
        url,
        content: `Note body ${idx}`,
        excerpt: `Snippet <mark>cpp</mark> ${idx}`,
        meta: { title: `Note ${idx}`, section, lang: "en" },
        filters: { section: [section], lang: ["en"] },
        sub_results: [
          { title: `Heading A ${idx}`, url: `${url}#h1`, excerpt: "Sub 1" },
          { title: `Heading B ${idx}`, url: `${url}#h2`, excerpt: "Sub 2" },
          { title: `Heading C ${idx}`, url: `${url}#h3`, excerpt: "Sub 3 should be trimmed" },
        ],
      }),
    });

    const mockApi: PagefindApi = {
      init: async () => {},
      options: async () => {},
      preload: async () => {},
      filters: async () => ({}),
      debouncedSearch: async () => null,
      search: async (_term, opts) => {
        recordedFilters.push(opts?.filters);
        const validNotes = Array.from({ length: 14 }, (_, i) =>
          makeNoteEntry(i, `/Portfolio/notes/cpp/note-${i}/index.html`),
        );
        return {
          results: [
            makeNoteEntry(99, "/Portfolio/why-me/index.html", "pages"),
            makeNoteEntry(98, "/Portfolio/blog/working-with-ags/index.html", "blog"),
            makeNoteEntry(97, "/Portfolio/notes/index.html", "notes"),
            ...validNotes,
          ],
          unfilteredResultCount: 17,
          filters: { section: { notes: 14 } },
          totalFilters: { section: { notes: 14 } },
          timings: { preload: 0, search: 1, total: 1 },
        };
      },
    };

    const page1 = await searchNotes("cpp", {
      limit: 12,
      baseUrl: "/Portfolio",
      loader: async () => mockApi,
    });

    // Single search call locked strictly to { section: "notes" }
    expect(recordedFilters).toEqual([{ section: "notes" }]);
    expect(page1.items).toHaveLength(12);
    expect(page1.totalCount).toBe(14);
    expect(page1.hasMore).toBe(true);
    expect(page1.items.every((item) => item.url.startsWith("/Portfolio/notes/"))).toBe(true);
    expect(page1.items[0]?.subResults).toHaveLength(2);

    const page2 = await searchNotes("cpp", {
      limit: 24,
      baseUrl: "/Portfolio",
      loader: async () => mockApi,
    });
    expect(page2.items).toHaveLength(14);
    expect(page2.hasMore).toBe(false);
  });
});
