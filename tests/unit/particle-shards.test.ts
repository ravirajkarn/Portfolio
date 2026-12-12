import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("astro:i18n", () => ({
  getRelativeLocaleUrl: (locale: string, path = "") => {
    const clean = path.replace(/^\/+|\/+$/g, "");
    if (locale === "en") return clean ? `/${clean}` : "/";
    return clean ? `/${locale}/${clean}` : `/${locale}`;
  },
}));

import { buildNotesGraph } from "../../src/features/notes/repository.ts";
import {
  buildLocaleParticleDecks,
  buildShardMeta,
  chunkItemsIntoShards,
  PARTICLE_DECK_DOMAINS,
  PARTICLE_SHARD_SIZE,
  type ParticleDeckDomain,
  type ParticleDeckItem,
} from "../../src/features/particles/shards.ts";
import { buildSitePageDeckItems } from "../../src/features/particles/site-pages.ts";
import type { CuratedProject } from "../../src/features/projects/repository.ts";
import type { InstagramPost } from "../../src/features/instagram/repository.ts";

function makeSyntheticItems(
  count: number,
  domain: ParticleDeckDomain = "notes",
): ParticleDeckItem[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${domain}:item-${i}`,
    domain,
    title: `Item ${i}`,
    summary: `Summary for item ${i}`,
    href: `/Portfolio/${domain}/item-${i}`,
  }));
}

describe("particle sharded decks", () => {
  beforeEach(() => {
    vi.stubEnv("BASE_URL", "/Portfolio");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("chunks 0, 1, 100, 101, and 5000 items deterministically with zero duplicates or losses", () => {
    expect(PARTICLE_SHARD_SIZE).toBe(100);
    expect(chunkItemsIntoShards([])).toEqual([]);

    const one = chunkItemsIntoShards(makeSyntheticItems(1));
    expect(one).toHaveLength(1);
    expect(one[0]).toHaveLength(1);

    const exact = chunkItemsIntoShards(makeSyntheticItems(100));
    expect(exact).toHaveLength(1);
    expect(exact[0]).toHaveLength(100);

    const overflow = chunkItemsIntoShards(makeSyntheticItems(101));
    expect(overflow).toHaveLength(2);
    expect(overflow[0]).toHaveLength(100);
    expect(overflow[1]).toHaveLength(1);

    const largeInput = makeSyntheticItems(5000);
    const largeShards = chunkItemsIntoShards(largeInput);
    expect(largeShards).toHaveLength(50);
    const flattened = largeShards.flat();
    expect(flattened).toHaveLength(5000);
    expect(new Set(flattened.map((item) => item.id)).size).toBe(5000);
    expect(flattened.map((item) => item.id)).toEqual(largeInput.map((item) => item.id));
  });

  it("builds exact domain counts, shard counts, and localized /Portfolio/ fallbackHref metadata", () => {
    const emptyDomains: Record<ParticleDeckDomain, ParticleDeckItem[]> = {
      notes: makeSyntheticItems(205, "notes"),
      projects: makeSyntheticItems(9, "projects"),
      social: [],
      blog: [],
      pages: makeSyntheticItems(7, "pages"),
    };

    const metaEn = buildShardMeta("en", emptyDomains);
    expect(metaEn.locale).toBe("en");
    expect(metaEn.shardSize).toBe(100);
    expect(metaEn.domains).toEqual({
      notes: { count: 205, shards: 3, fallbackHref: "/Portfolio/notes" },
      projects: { count: 9, shards: 1, fallbackHref: "/Portfolio/projects" },
      social: { count: 0, shards: 0, fallbackHref: "/Portfolio/about#instagram-gallery" },
      blog: { count: 0, shards: 0, fallbackHref: "/Portfolio/blog" },
      pages: { count: 7, shards: 1, fallbackHref: "/Portfolio/" },
    });

    const metaHi = buildShardMeta("hi", emptyDomains);
    expect(metaHi.locale).toBe("hi");
    expect(metaHi.domains).toEqual({
      notes: { count: 205, shards: 3, fallbackHref: "/Portfolio/hi/notes" },
      projects: { count: 9, shards: 1, fallbackHref: "/Portfolio/hi/projects" },
      social: { count: 0, shards: 0, fallbackHref: "/Portfolio/hi/about#instagram-gallery" },
      blog: { count: 0, shards: 0, fallbackHref: "/Portfolio/hi/blog" },
      pages: { count: 7, shards: 1, fallbackHref: "/Portfolio/hi" },
    });
  });

  it("ingests opt-out Notes, preserves >3 Projects displayOrder, clamps summaries <= 160, and resolves /Portfolio/ paths safely", async () => {
    const graph = buildNotesGraph({
      notes: [
        {
          relativePath: "Cpp/OptInDefault.md",
          raw: `---
tags: [Cpp, Memory, Perf, Systems, ExtraIgnored]
Date Created: 2026-01-10T10:00:00Z
---
# Opt In By Default

${"Long technical note explanation ".repeat(15)}
`,
        },
        {
          relativePath: "Cpp/ExplicitPublished.md",
          raw: `---
published: true
---
# Explicit Published
Included note body.
`,
        },
        {
          relativePath: "Cpp/DraftNote.md",
          raw: `---
draft: true
---
# Draft Note
Must be excluded.
`,
        },
        {
          relativePath: "Cpp/HiddenNote.md",
          raw: `---
published: false
---
# Hidden Note
Must be excluded.
`,
        },
      ],
      assets: [],
    });

    const projects: CuratedProject[] = Array.from({ length: 5 }, (_, idx) => ({
      displayOrder: idx,
      owner: "ravirajkarn",
      repo: `repo-${idx}`,
      slug: `repo-${idx}`,
      repoUrl: `https://github.com/ravirajkarn/repo-${idx}`,
      title: `Project ${idx}`,
      liveUrl: null,
      featured: idx === 0,
      highlights: [],
      description: `${"Engineering description ".repeat(14)}#${idx}`,
      topics: ["ts", "wasm", "astro", "seo", "extra"],
      language: "TypeScript",
      stars: 100 - idx * 10,
      forks: 2,
      defaultBranch: "main",
      updatedAt: "2026-02-01T00:00:00Z",
      readmeMarkdown: "",
      syncStatus: "synced",
    }));

    const socialPosts: InstagramPost[] = Array.from({ length: 4 }, (_, idx) => ({
      id: `ig-${idx}`,
      mediaType: "IMAGE",
      caption: `${"Sunset photo caption ".repeat(14)}#${idx}`,
      permalink: `https://www.instagram.com/p/test-${idx}/`,
      timestamp: `2026-03-0${idx + 1}T08:00:00Z`,
      localMediaPath: `media/ig-${idx}.jpg`,
      image: {
        src: `/Portfolio/_astro/ig-${idx}.webp`,
        width: 640,
        height: 640,
        format: "webp",
      },
    }));

    const deck = await buildLocaleParticleDecks("en", {
      notes: graph.notes,
      projects,
      socialPosts,
      resolveSocialImageSrc: async (img) => img.src,
    });

    // Notes: opt-out includes both OptInDefault and ExplicitPublished, excludes draft/published:false
    expect(deck.meta.domains.notes).toEqual({
      count: 2,
      shards: 1,
      fallbackHref: "/Portfolio/notes",
    });
    expect(deck.shardsByDomain.notes[0].map((n) => n.id)).toEqual([
      "note:cpp/optindefault",
      "note:cpp/explicitpublished",
    ]);
    expect(deck.shardsByDomain.notes[0][0].tags).toHaveLength(4);

    // Projects: all 5 emitted in strict displayOrder (no 3-item cap)
    expect(deck.meta.domains.projects.count).toBe(5);
    expect(deck.shardsByDomain.projects[0].map((p) => p.title)).toEqual([
      "Project 0",
      "Project 1",
      "Project 2",
      "Project 3",
      "Project 4",
    ]);

    // Social: all 4 emitted (no 2-item cap) and no double /Portfolio/Portfolio/ prefix
    expect(deck.meta.domains.social.count).toBe(4);
    for (const social of deck.shardsByDomain.social[0]) {
      expect(social.imageSrc).toMatch(/^\/Portfolio\/_astro\/ig-\d+\.webp$/);
      expect(social.imageSrc).not.toContain("/Portfolio/Portfolio");
    }

    // Blog placeholder emits 0 shards
    expect(deck.meta.domains.blog).toEqual({
      count: 0,
      shards: 0,
      fallbackHref: "/Portfolio/blog",
    });
    expect(deck.shardsByDomain.blog).toEqual([]);

    // Pages: valid routes & hashes without trailing slash after #
    const pageItems = buildSitePageDeckItems("hi");
    expect(pageItems.map((p) => p.href)).toEqual([
      "/Portfolio/hi",
      "/Portfolio/hi/about",
      "/Portfolio/hi/why-me",
      "/Portfolio/hi/projects",
      "/Portfolio/hi/notes",
      "/Portfolio/hi/blog",
      "/Portfolio/hi/connect",
      "/Portfolio/hi/about#instagram-gallery",
    ]);

    // Universal invariants across every emitted item
    for (const domain of PARTICLE_DECK_DOMAINS) {
      for (const shard of deck.shardsByDomain[domain]) {
        for (const item of shard) {
          expect(item.summary.length).toBeLessThanOrEqual(160);
          expect(item.href.startsWith("/Portfolio/")).toBe(true);
          expect(item.href).not.toContain("/Portfolio/Portfolio");
          expect(item.href).not.toMatch(/#.*\/$/);
          if (item.tags) {
            expect(item.tags.length).toBeLessThanOrEqual(4);
          }
        }
      }
    }
  });

  it("short-circuits empty projects and social arrays cleanly", async () => {
    const deck = await buildLocaleParticleDecks("en", {
      notes: [],
      projects: [],
      socialPosts: [],
      blogPosts: [],
      pages: [],
    });

    expect(deck.shardsByDomain.projects).toEqual([]);
    expect(deck.shardsByDomain.social).toEqual([]);
    expect(deck.shardsByDomain.notes).toEqual([]);
    expect(deck.shardsByDomain.blog).toEqual([]);
    expect(deck.shardsByDomain.pages).toEqual([]);
    expect(deck.meta.domains.projects.count).toBe(0);
    expect(deck.meta.domains.social.count).toBe(0);
  });

  it("shards published blog posts cleanly while excluding drafts", async () => {
    const deckEn = await buildLocaleParticleDecks("en", {
      notes: [],
      projects: [],
      socialPosts: [],
      pages: [],
      blogPosts: [
        {
          slug: "working-with-ags",
          title: "Working with AGS",
          summary: "Migrating Hyprland from Quickshell to AGS.",
          lang: "en",
          date: "2026-11-15",
          tags: ["Linux", "AGS", "TypeScript", "Wayland", "ExtraIgnored"],
          draft: false,
        },
        {
          slug: "unpublished-draft",
          title: "Secret Draft",
          summary: "Should not appear in shards.",
          lang: "en",
          draft: true,
        },
      ],
    });

    expect(deckEn.meta.domains.blog).toEqual({
      count: 1,
      shards: 1,
      fallbackHref: "/Portfolio/blog",
    });
    expect(deckEn.shardsByDomain.blog[0]).toHaveLength(1);
    expect(deckEn.shardsByDomain.blog[0][0]).toMatchObject({
      id: "blog:working-with-ags",
      domain: "blog",
      href: "/Portfolio/blog/working-with-ags",
      badge: "Blog · EN",
    });
    expect(deckEn.shardsByDomain.blog[0][0].tags).toHaveLength(4);

    // Even inside Hindi locale shards, untranslated English posts keep canonical /Portfolio/blog/... href
    const deckHi = await buildLocaleParticleDecks("hi", {
      notes: [],
      projects: [],
      socialPosts: [],
      pages: [],
      blogPosts: [
        {
          slug: "working-with-ags",
          title: "Working with AGS",
          summary: "Migrating Hyprland from Quickshell to AGS.",
          lang: "en",
          draft: false,
        },
      ],
    });
    expect(deckHi.shardsByDomain.blog[0][0].href).toBe("/Portfolio/blog/working-with-ags");
  });
});
