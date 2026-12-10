import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("astro:i18n", () => ({
  getRelativeLocaleUrl: (locale: string, path = "") => {
    const clean = path.replace(/^\/+|\/+$/g, "");
    if (locale === "en") return clean ? `/${clean}` : "/";
    return clean ? `/${locale}/${clean}` : `/${locale}`;
  },
}));

import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import {
  satteriBlogHeadingsPlugin,
  satteriBlogMarkupPlugin,
} from "../../src/features/blog/markdown.ts";
import {
  countPlainWords,
  estimateReadingTime,
  extractPlainExcerpt,
  extractTitleFallback,
  getRelatedBlogPosts,
  mergeAndSortBlogPosts,
  normalizeBlogSlug,
  resolveBlogCanonicalPath,
} from "../../src/features/blog/repository.ts";
import { buildBlogDetailJsonLd, buildBlogIndexJsonLd } from "../../src/features/blog/seo.ts";
import type { CustomBlogPostMeta, MarkdownBlogPostInput } from "../../src/features/blog/types.ts";

describe("hybrid blog repository & SEO helpers", () => {
  beforeEach(() => {
    vi.stubEnv("BASE_URL", "/Portfolio");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("normalizes filenames and path overrides into clean hyphenated slugs", () => {
    expect(normalizeBlogSlug("Working with AGS.md")).toBe("working-with-ags");
    expect(normalizeBlogSlug("/Custom/Deep_Dive Post.mdx")).toBe("custom/deep-dive-post");
    expect(normalizeBlogSlug("  Café & Wasm!!  ")).toBe("cafe-wasm");
  });

  it("extracts fallback titles, clean <=160 char excerpts, word counts, and reading times", () => {
    const mdxBody = [
      'import Demo from "../../components/Demo.astro";',
      "",
      "# Building **Wasm** Spatial Grids",
      "",
      "Learn how `WasmKernel` and <Demo /> accelerate [Canvas 2D](https://example.com) rendering across mobile viewports with zero layout shift and fast build times. " +
        "Additional architecture context is included to exceed one hundred sixty characters cleanly.",
    ].join("\n");

    expect(extractTitleFallback(undefined, mdxBody, "wasm-grid.mdx")).toBe(
      "Building Wasm Spatial Grids",
    );
    const excerpt = extractPlainExcerpt(undefined, mdxBody, 160);
    expect(excerpt.length).toBeLessThanOrEqual(160);
    expect(excerpt).not.toContain("import Demo");
    expect(excerpt).not.toContain("<Demo />");
    expect(excerpt).toContain("Building Wasm Spatial Grids");

    expect(countPlainWords(mdxBody)).toBeGreaterThan(20);
    expect(estimateReadingTime(mdxBody)).toBe(1);
    expect(estimateReadingTime("word ".repeat(500))).toBe(3);
  });

  it("excludes drafts, resolves slug collisions in favor of custom pages, and sorts newest first", () => {
    const mdEntries: MarkdownBlogPostInput[] = [
      {
        id: "Working with AGS.md",
        body: "# Intro\nBody content here.",
        data: {
          title: "Markdown AGS",
          pubDate: "2026-10-01T10:00:00Z",
          tags: ["Linux", "AGS"],
          lang: "en",
          draft: false,
        },
      },
      {
        id: "draft-post.mdx",
        body: "# Hidden\nDo not publish.",
        data: {
          title: "Hidden Draft",
          pubDate: "2026-12-01T10:00:00Z",
          draft: true,
        },
      },
      {
        id: "custom-override.md",
        body: "# Should Be Overridden",
        data: {
          title: "Shadowed Markdown",
          pubDate: "2026-11-01T10:00:00Z",
          slug: "custom-override",
        },
      },
    ];

    const customPosts: CustomBlogPostMeta[] = [
      {
        kind: "custom",
        slug: "custom-override",
        title: "Interactive Wasm Playground",
        description: "Bespoke Astro page winning on collision.",
        pubDate: new Date("2026-12-05T10:00:00Z"),
        tags: ["Wasm", "Interactive"],
        lang: "en",
        draft: false,
        articleType: "TechArticle",
        layoutMode: "framed",
        estimatedReadMinutes: 7,
      },
    ];

    const unified = mergeAndSortBlogPosts(mdEntries, customPosts, false);
    expect(unified).toHaveLength(2);
    expect(unified[0].slug).toBe("custom-override");
    expect(unified[0].kind).toBe("custom");
    expect(unified[0].title).toBe("Interactive Wasm Playground");
    expect(unified[1].slug).toBe("working-with-ags");
    expect(resolveBlogCanonicalPath(unified[1])).toBe("/Portfolio/blog/working-with-ags");
  });

  it("scores related posts by shared tags cleanly", () => {
    const posts = mergeAndSortBlogPosts(
      [
        {
          id: "a.md",
          body: "Body",
          data: { title: "A", pubDate: "2026-01-01", tags: ["Linux", "Wayland", "TS"] },
        },
        {
          id: "b.md",
          body: "Body",
          data: { title: "B", pubDate: "2026-01-02", tags: ["Linux", "Wayland"] },
        },
        {
          id: "c.md",
          body: "Body",
          data: { title: "C", pubDate: "2026-01-03", tags: ["Cooking"] },
        },
        {
          id: "d.md",
          body: "Body",
          data: { title: "D", pubDate: "2026-01-04", tags: ["TS"] },
        },
      ],
      [],
    );

    const target = posts.find((p) => p.slug === "a")!;
    const related = getRelatedBlogPosts(target, posts, 2);
    expect(related.map((p) => p.slug)).toEqual(["b", "d"]);
  });

  it("demotes embedded Markdown h1->h2, adds translate='no' on code, and wraps tables via Sätteri plugins", async () => {
    const processor = await createSatteriMarkdownProcessor({
      mdastPlugins: [satteriBlogHeadingsPlugin()],
      hastPlugins: [satteriBlogMarkupPlugin()],
    });

    const withH1 = await processor.render(
      [
        "# Primary Heading",
        "",
        "## Subsection",
        "",
        "```ts",
        "const x = 1;",
        "```",
        "",
        "Inline `code()` check.",
        "",
        "| Col A | Col B |",
        "| --- | --- |",
        "| 1 | 2 |",
      ].join("\n"),
    );

    expect(withH1.metadata.headings.map((h) => h.depth)).toEqual([2, 3]);
    expect(withH1.code).toContain("<h2");
    expect(withH1.code).toContain("<h3");
    expect(withH1.code).not.toContain("<h1");
    expect(withH1.code).toContain('translate="no"');
    expect(withH1.code).toContain("overflow-x-auto");
    expect(withH1.code).toContain("blog-table-wrapped");

    // When no H1 exists, H2 stays H2 so heading hierarchy never skips a level
    const noH1 = await processor.render("## Direct Subheading\n\nBody.");
    expect(noH1.metadata.headings.map((h) => h.depth)).toEqual([2]);
  });

  it("builds valid TechArticle/BlogPosting + BreadcrumbList JSON-LD for posts and index", () => {
    const [post] = mergeAndSortBlogPosts(
      [
        {
          id: "Working with AGS.md",
          body: "word ".repeat(300),
          data: {
            title: "Working with AGS",
            description: "Migrating Hyprland from Quickshell to AGS.",
            pubDate: "2026-11-15T11:45:53+05:30",
            tags: ["Linux", "AGS"],
            articleType: "TechArticle",
          },
        },
      ],
      [],
    );

    const detailLd = buildBlogDetailJsonLd({
      post,
      canonicalUrl: "https://ravirajkarn.github.io/Portfolio/blog/working-with-ags",
      homeUrl: "https://ravirajkarn.github.io/Portfolio/",
      homeLabel: "Home",
      blogIndexUrl: "https://ravirajkarn.github.io/Portfolio/blog",
      blogLabel: "Blogs",
    }) as { "@graph": Array<Record<string, unknown>> };

    expect(detailLd["@graph"][0]["@type"]).toBe("TechArticle");
    expect(detailLd["@graph"][0].headline).toBe("Working with AGS");
    expect(detailLd["@graph"][0].timeRequired).toBe("PT2M");
    expect(detailLd["@graph"][1]["@type"]).toBe("BreadcrumbList");

    const indexLd = buildBlogIndexJsonLd({
      locale: "en",
      canonicalUrl: "https://ravirajkarn.github.io/Portfolio/blog",
      title: "Blogs — Sumit Kumar",
      description: "Technical essays",
      homeUrl: "https://ravirajkarn.github.io/Portfolio/",
      homeLabel: "Home",
      blogLabel: "Blogs",
      posts: [
        {
          title: post.title,
          url: "https://ravirajkarn.github.io/Portfolio/blog/working-with-ags",
          pubDate: post.pubDate,
        },
      ],
    }) as { "@graph": Array<Record<string, unknown>> };

    expect(indexLd["@graph"][0]["@type"]).toEqual(["Blog", "CollectionPage"]);
    expect(indexLd["@graph"][1]["@type"]).toBe("BreadcrumbList");
  });
});
