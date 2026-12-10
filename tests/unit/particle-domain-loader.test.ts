import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createDomainLoader } from "../../src/features/particles/domain-loader.ts";
import type { ParticleRecord } from "../../src/features/particles/particle.ts";
import type { ParticleDeckItem, ParticleDeckMeta } from "../../src/features/particles/shards.ts";

function makeRecord(domain: ParticleRecord["domain"] = "notes"): ParticleRecord {
  return {
    index: 0,
    shape: "circle",
    color: { rgb: { r: 100, g: 120, b: 220 } },
    fillStyleStr: "rgb(100,120,220)",
    domain,
    shadeIndex: 0,
    interactive: true,
  };
}

function requestUrlToString(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

describe("particle domain loader", () => {
  beforeEach(() => {
    vi.stubEnv("BASE_URL", "/Portfolio");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("performs zero network fetches on creation and deduplicates concurrent meta + shard requests", async () => {
    const requestedUrls: string[] = [];
    const enMeta: ParticleDeckMeta = {
      locale: "en",
      shardSize: 100,
      domains: {
        notes: { count: 3, shards: 1, fallbackHref: "/Portfolio/notes" },
        projects: { count: 1, shards: 1, fallbackHref: "/Portfolio/projects" },
        social: { count: 1, shards: 1, fallbackHref: "/Portfolio/about#instagram-gallery" },
        blog: { count: 0, shards: 0, fallbackHref: "/Portfolio/blog" },
        pages: { count: 1, shards: 1, fallbackHref: "/Portfolio/" },
      },
    };
    const noteShard0: ParticleDeckItem[] = [
      { id: "note:a", domain: "notes", title: "Note A", summary: "A", href: "/Portfolio/notes/a" },
      { id: "note:b", domain: "notes", title: "Note B", summary: "B", href: "/Portfolio/notes/b" },
      { id: "note:c", domain: "notes", title: "Note C", summary: "C", href: "/Portfolio/notes/c" },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrlToString(input);
      requestedUrls.push(url);
      if (url.endsWith("/en/meta.json")) {
        return new Response(JSON.stringify(enMeta), { status: 200 });
      }
      if (url.endsWith("/en/notes/0.json")) {
        return new Response(JSON.stringify(noteShard0), { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    });

    const loader = createDomainLoader({
      baseUrl: "/Portfolio/particles",
      fetchImpl: fetchMock as unknown as typeof fetch,
      randomFn: () => 0.25,
    });

    // Zero fetches until first hover or click
    expect(requestedUrls).toEqual([]);

    const rec1 = makeRecord("notes");
    const rec2 = makeRecord("notes");
    const rec3 = makeRecord("notes");

    const [item1, item2, item3] = await Promise.all([
      loader.bindParticle(rec1, "en"),
      loader.bindParticle(rec2, "en"),
      loader.bindParticle(rec3, "en"),
    ]);

    expect(requestedUrls).toEqual([
      "/Portfolio/particles/en/meta.json",
      "/Portfolio/particles/en/notes/0.json",
    ]);
    expect(new Set([item1.id, item2.id, item3.id]).size).toBe(3);

    // Sticky bind-once: subsequent calls reuse already bound item without fetching
    const rebound = await loader.bindParticle(rec1, "en");
    expect(rebound.id).toBe(item1.id);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rolls across all shards randomly without duplicates and clears bound items on locale switch", async () => {
    const metaByLocale: Record<string, ParticleDeckMeta> = {
      en: {
        locale: "en",
        shardSize: 2,
        domains: {
          notes: { count: 4, shards: 2, fallbackHref: "/Portfolio/notes" },
          projects: { count: 0, shards: 0, fallbackHref: "/Portfolio/projects" },
          social: { count: 0, shards: 0, fallbackHref: "/Portfolio/about#instagram-gallery" },
          blog: { count: 0, shards: 0, fallbackHref: "/Portfolio/blog" },
          pages: { count: 0, shards: 0, fallbackHref: "/Portfolio/" },
        },
      },
      hi: {
        locale: "hi",
        shardSize: 2,
        domains: {
          notes: { count: 1, shards: 1, fallbackHref: "/Portfolio/hi/notes" },
          projects: { count: 0, shards: 0, fallbackHref: "/Portfolio/hi/projects" },
          social: { count: 0, shards: 0, fallbackHref: "/Portfolio/hi/about#instagram-gallery" },
          blog: { count: 0, shards: 0, fallbackHref: "/Portfolio/hi/blog" },
          pages: { count: 0, shards: 0, fallbackHref: "/Portfolio/hi" },
        },
      },
    };

    const shards: Record<string, ParticleDeckItem[]> = {
      "/Portfolio/particles/en/notes/0.json": [
        { id: "note:0", domain: "notes", title: "0", summary: "0", href: "/Portfolio/notes/0" },
        { id: "note:1", domain: "notes", title: "1", summary: "1", href: "/Portfolio/notes/1" },
      ],
      "/Portfolio/particles/en/notes/1.json": [
        { id: "note:2", domain: "notes", title: "2", summary: "2", href: "/Portfolio/notes/2" },
        { id: "note:3", domain: "notes", title: "3", summary: "3", href: "/Portfolio/notes/3" },
      ],
      "/Portfolio/particles/hi/notes/0.json": [
        {
          id: "note:hi-0",
          domain: "notes",
          title: "Hindi 0",
          summary: "H0",
          href: "/Portfolio/hi/notes/0",
        },
      ],
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrlToString(input);
      if (url.endsWith("/en/meta.json")) {
        return new Response(JSON.stringify(metaByLocale.en), { status: 200 });
      }
      if (url.endsWith("/hi/meta.json")) {
        return new Response(JSON.stringify(metaByLocale.hi), { status: 200 });
      }
      if (shards[url]) {
        return new Response(JSON.stringify(shards[url]), { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    });

    const loader = createDomainLoader({
      baseUrl: "/Portfolio/particles",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const drawn = [
      await loader.drawNextItem("en", "notes"),
      await loader.drawNextItem("en", "notes"),
      await loader.drawNextItem("en", "notes"),
      await loader.drawNextItem("en", "notes"),
    ];
    expect(new Set(drawn.map((d) => d.id))).toEqual(
      new Set(["note:0", "note:1", "note:2", "note:3"]),
    );

    const rec = makeRecord("notes");
    await loader.bindParticle(rec, "en");
    expect(rec.boundLocale).toBe("en");

    loader.unbindRecordsOnLocaleChange([rec], "hi");
    expect(rec.payload).toBeUndefined();
    expect(rec.boundLocale).toBeUndefined();

    const hiBound = await loader.bindParticle(rec, "hi");
    expect(hiBound.id).toBe("note:hi-0");
    expect(rec.boundLocale).toBe("hi");
  });

  it("returns safe domain fallbackHref items on empty domains or offline fetch errors", async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error("Network offline");
    });

    const loader = createDomainLoader({
      baseUrl: "/Portfolio/particles",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const fallbackNotes = await loader.drawNextItem("en", "notes");
    expect(fallbackNotes.domain).toBe("notes");
    expect(fallbackNotes.href).toBe("/Portfolio/notes");

    const fallbackBlog = await loader.drawNextItem("hi", "blog");
    expect(fallbackBlog.domain).toBe("blog");
    expect(fallbackBlog.href).toBe("/Portfolio/hi/blog");
  });
});
