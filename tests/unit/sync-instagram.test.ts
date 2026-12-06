import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("astro:i18n", () => ({
  getRelativeLocaleUrl: (locale: string, pathSeg = "") => {
    const clean = pathSeg.replace(/^\/+|\/+$/g, "");
    if (locale === "en") return clean ? `/${clean}` : "/";
    return clean ? `/${locale}/${clean}` : `/${locale}`;
  },
}));

import {
  MAX_PAGES,
  sanitizeLogText,
  stripAccessTokenParam,
  syncInstagram,
} from "../../scripts/sync-instagram.ts";
import {
  deriveInstagramAltText,
  mapInstagramManifestToParticleItems,
} from "../../src/features/instagram/index.ts";
import {
  instagramApiResponseSchema,
  instagramManifestSchema,
} from "../../src/features/instagram/schema.ts";

const tempDirs: string[] = [];

async function makeTempWorkspace(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "ig-sync-test-"));
  tempDirs.push(dir);
  return dir;
}

function toRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function imageResponse(bytes = [137, 80, 78, 71], contentType = "image/jpeg"): Response {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { "content-type": contentType },
  });
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe("sync-instagram (Unified Login SUAT)", () => {
  it("queries graph.facebook.com/v27.0/<INSTAGRAM_USER_ID>/media with Authorization Bearer header and auto-routes IGAA tokens to graph.instagram.com", async () => {
    const suatDir = await makeTempWorkspace();
    const suatCalls: Array<{ url: string; auth: string | null }> = [];

    const suatFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = toRequestUrl(input);
      const headers = new Headers(init?.headers);
      suatCalls.push({ url, auth: headers.get("Authorization") });

      if (url.startsWith("https://graph.facebook.com/")) {
        return jsonResponse({
          data: [
            {
              id: "1001",
              caption: "Mountain trail",
              media_type: "IMAGE",
              media_url: "https://cdn.example.com/1001.jpg",
              permalink: "https://www.instagram.com/p/C1001/",
              timestamp: "2026-10-01T10:00:00+0000",
            },
          ],
        });
      }
      return imageResponse();
    });

    const suatResult = await syncInstagram({
      rootDir: suatDir,
      env: {
        INSTAGRAM_ACCESS_TOKEN: "EAAB_SUAT_SECRET_TOKEN",
        INSTAGRAM_USER_ID: "17841420872216272",
      },
      fetchFn: suatFetch as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });

    expect(suatResult.status).toBe("synced");
    expect(suatResult.host).toBe("https://graph.facebook.com");

    const apiCall = suatCalls[0];
    const parsedApiUrl = new URL(apiCall.url);
    expect(parsedApiUrl.origin).toBe("https://graph.facebook.com");
    expect(parsedApiUrl.pathname).toBe("/v27.0/17841420872216272/media");
    expect(parsedApiUrl.pathname).not.toContain("/me/");
    expect(parsedApiUrl.searchParams.get("limit")).toBe("100");
    expect(parsedApiUrl.searchParams.get("access_token")).toBeNull();

    const fields = parsedApiUrl.searchParams.get("fields") ?? "";
    expect(fields).toBe(
      "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{id,media_type,media_url,thumbnail_url}",
    );
    expect(fields).not.toMatch(/children\{[^}]*permalink/);
    expect(apiCall.auth).toBe("Bearer EAAB_SUAT_SECRET_TOKEN");

    // Verify CDN download did NOT forward Bearer token
    expect(suatCalls[1].url).toBe("https://cdn.example.com/1001.jpg");
    expect(suatCalls[1].auth).toBeNull();

    // Now verify IGAA* token auto-routes to graph.instagram.com
    const igaaDir = await makeTempWorkspace();
    const igaaUrls: string[] = [];
    const igaaFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = toRequestUrl(input);
      igaaUrls.push(url);
      const headers = new Headers(init?.headers);
      if (url.startsWith("https://graph.instagram.com/")) {
        expect(headers.get("Authorization")).toBe("Bearer IGAA_TOKEN_123");
        return jsonResponse({ data: [] });
      }
      return imageResponse();
    });

    const igaaResult = await syncInstagram({
      rootDir: igaaDir,
      env: {
        INSTAGRAM_ACCESS_TOKEN: "IGAA_TOKEN_123",
        INSTAGRAM_USER_ID: "17841420872216272",
        INSTAGRAM_API_VERSION: "v28.0",
      },
      fetchFn: igaaFetch as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });

    expect(igaaResult.host).toBe("https://graph.instagram.com");
    const parsedIgaaUrl = new URL(igaaUrls[0]);
    expect(parsedIgaaUrl.origin).toBe("https://graph.instagram.com");
    expect(parsedIgaaUrl.pathname).toBe("/v28.0/17841420872216272/media");
  });

  it("traverses multi-page paging.next cursor, strips access_token param, and retries 429/5xx with backoff", async () => {
    const dir = await makeTempWorkspace();
    const requestedUrls: string[] = [];
    const delays: number[] = [];
    let page1Attempts = 0;

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = toRequestUrl(input);
      requestedUrls.push(url);
      const headers = new Headers(init?.headers);

      if (url.includes("/17841420872216272/media") && !url.includes("after=cursor2")) {
        expect(headers.get("Authorization")).toBe("Bearer SUAT_TOKEN_XYZ");
        page1Attempts += 1;
        if (page1Attempts === 1) {
          return new Response("rate limited", { status: 429 });
        }
        if (page1Attempts === 2) {
          return new Response("upstream error", { status: 503 });
        }
        return jsonResponse({
          data: [
            {
              id: "2001",
              caption: "Page 1 post",
              media_type: "IMAGE",
              media_url: "https://cdn.example.com/2001.jpg",
              permalink: "https://www.instagram.com/p/C2001/",
              timestamp: "2026-10-02T10:00:00+0000",
            },
          ],
          paging: {
            next: "https://graph.facebook.com/v27.0/17841420872216272/media?access_token=LEAKED_SECRET&after=cursor2&limit=100",
          },
        });
      }

      if (url.includes("after=cursor2")) {
        expect(headers.get("Authorization")).toBe("Bearer SUAT_TOKEN_XYZ");
        expect(url).not.toContain("access_token=");
        expect(url).not.toContain("LEAKED_SECRET");
        return jsonResponse({
          data: [
            {
              id: "2002",
              caption: "Page 2 post",
              media_type: "IMAGE",
              media_url: "https://cdn.example.com/2002.jpg",
              permalink: "https://www.instagram.com/p/C2002/",
              timestamp: "2026-10-03T10:00:00+0000",
            },
          ],
        });
      }

      return imageResponse();
    });

    const result = await syncInstagram({
      rootDir: dir,
      env: {
        INSTAGRAM_ACCESS_TOKEN: "SUAT_TOKEN_XYZ",
        INSTAGRAM_USER_ID: "17841420872216272",
      },
      fetchFn: mockFetch as unknown as typeof fetch,
      sleep: async (ms) => {
        delays.push(ms);
      },
      baseRetryDelayMs: 100,
    });

    expect(delays).toEqual([100, 200]);
    expect(result.count).toBe(2);
    expect(result.items.map((item) => item.id)).toEqual(["2001", "2002"]);
    expect(requestedUrls.every((u) => !u.includes("access_token"))).toBe(true);
    expect(
      stripAccessTokenParam(
        "https://graph.facebook.com/v27.0/123/media?access_token=abc&after=xyz",
      ),
    ).toBe("https://graph.facebook.com/v27.0/123/media?after=xyz");
    expect(MAX_PAGES).toBe(50);
  });

  it("normalizes IMAGE, VIDEO (missing media_url), and CAROUSEL_ALBUM, caches existing media, and strips CDN URLs", async () => {
    const dir = await makeTempWorkspace();
    const mediaDir = path.join(dir, "src", "assets", "instagram", "media");
    await mkdir(mediaDir, { recursive: true });
    // Pre-populate cached file for img-1 so download is skipped
    await writeFile(path.join(mediaDir, "img-1.png"), new Uint8Array([1, 2, 3, 4]));

    const downloadedUrls: string[] = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = toRequestUrl(input);
      if (url.startsWith("https://graph.facebook.com/")) {
        return jsonResponse({
          data: [
            {
              id: "img-1",
              caption: "Cached photo",
              media_type: "IMAGE",
              media_url: "https://cdn.example.com/img-1.png",
              permalink: "https://www.instagram.com/p/Cimg1/",
              timestamp: "2026-10-04T08:00:00+0000",
            },
            {
              id: "vid-1",
              caption: "Reel without media_url",
              media_type: "VIDEO",
              thumbnail_url: "https://cdn.example.com/vid-1-thumb.webp",
              permalink: "https://www.instagram.com/reel/Rvid1/",
              timestamp: "2026-10-05T08:00:00+0000",
            },
            {
              id: "alb-1",
              caption: "Carousel album",
              media_type: "CAROUSEL_ALBUM",
              permalink: "https://www.instagram.com/p/Calb1/",
              timestamp: "2026-10-06T08:00:00+0000",
              children: {
                data: [
                  {
                    id: "child-1",
                    media_type: "IMAGE",
                    media_url: "https://cdn.example.com/child-1.jpg",
                  },
                  {
                    id: "child-2",
                    media_type: "VIDEO",
                    thumbnail_url: "https://cdn.example.com/child-2-thumb.jpg",
                  },
                ],
              },
            },
          ],
        });
      }
      downloadedUrls.push(url);
      if (url.endsWith(".webp")) {
        return imageResponse([9, 9, 9], "image/webp");
      }
      return imageResponse([5, 6, 7], "image/jpeg");
    });

    const result = await syncInstagram({
      rootDir: dir,
      env: {
        INSTAGRAM_ACCESS_TOKEN: "SUAT_TOKEN_OK",
        INSTAGRAM_USER_ID: "17841420872216272",
      },
      fetchFn: mockFetch as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });

    expect(result.count).toBe(3);
    // img-1 was cached, so cdn.example.com/img-1.png was NOT fetched
    expect(downloadedUrls).not.toContain("https://cdn.example.com/img-1.png");
    expect(downloadedUrls).toContain("https://cdn.example.com/vid-1-thumb.webp");
    expect(downloadedUrls).toContain("https://cdn.example.com/child-1.jpg");
    expect(downloadedUrls).toContain("https://cdn.example.com/child-2-thumb.jpg");

    const rawManifestText = await readFile(result.manifestPath, "utf8");
    // Ensure temporary CDN URLs and media_url/thumbnail_url keys are never written to manifest.json
    expect(rawManifestText).not.toContain("cdn.example.com");
    expect(rawManifestText).not.toContain('"media_url"');
    expect(rawManifestText).not.toContain('"thumbnail_url"');

    const parsedManifest = instagramManifestSchema.parse(JSON.parse(rawManifestText));
    expect(parsedManifest[0]).toMatchObject({
      id: "img-1",
      mediaType: "IMAGE",
      localMediaPath: "media/img-1.png",
    });
    expect(parsedManifest[1]).toMatchObject({
      id: "vid-1",
      mediaType: "VIDEO",
      localMediaPath: "media/vid-1.webp",
    });
    expect(parsedManifest[2]).toMatchObject({
      id: "alb-1",
      mediaType: "CAROUSEL_ALBUM",
      localMediaPath: "media/alb-1.jpg",
      children: [
        { id: "child-1", mediaType: "IMAGE", localMediaPath: "media/child-1.jpg" },
        { id: "child-2", mediaType: "VIDEO", localMediaPath: "media/child-2.jpg" },
      ],
    });
  });

  it("rejects malformed API payloads and non-HTTPS URLs with Zod", async () => {
    expect(() =>
      instagramApiResponseSchema.parse({
        data: [
          {
            id: "1",
            media_type: "IMAGE",
            media_url: "http://insecure.example.com/1.jpg",
            permalink: "https://www.instagram.com/p/C1/",
            timestamp: "2026-10-01T00:00:00Z",
          },
        ],
      }),
    ).toThrow();

    expect(() =>
      instagramApiResponseSchema.parse({
        data: [
          {
            id: "../escape",
            media_type: "IMAGE",
            media_url: "https://cdn.example.com/1.jpg",
            permalink: "https://www.instagram.com/p/C1/",
            timestamp: "2026-10-01T00:00:00Z",
          },
        ],
      }),
    ).toThrow();

    const dir = await makeTempWorkspace();
    const mockFetch = vi.fn(async () =>
      jsonResponse({
        data: [
          {
            id: "99",
            media_type: "UNKNOWN_TYPE",
            permalink: "javascript:alert(1)",
            timestamp: "2026-10-01T00:00:00Z",
          },
        ],
      }),
    );

    await expect(
      syncInstagram({
        rootDir: dir,
        env: {
          INSTAGRAM_ACCESS_TOKEN: "SUAT_TOKEN",
          INSTAGRAM_USER_ID: "17841420872216272",
        },
        fetchFn: mockFetch as unknown as typeof fetch,
        baseRetryDelayMs: 0,
      }),
    ).rejects.toThrow();
  });

  it("exits cleanly when env vars are missing, preserves existing manifest or writes [], and never leaks secrets", async () => {
    const freshDir = await makeTempWorkspace();
    const logs: string[] = [];
    const logger = {
      info: (m: string) => logs.push(m),
      warn: (m: string) => logs.push(m),
      error: (m: string) => logs.push(m),
    };

    const missingResult = await syncInstagram({
      rootDir: freshDir,
      env: {},
      logger,
    });

    expect(missingResult.status).toBe("skipped");
    expect(missingResult.reason).toBe("missing-credentials");
    expect(missingResult.count).toBe(0);
    expect(JSON.parse(await readFile(missingResult.manifestPath, "utf8"))).toEqual([]);
    expect(logs.join("\n")).not.toContain("Bearer");
    expect(logs.join("\n")).not.toContain("access_token=");

    // Existing valid cache is preserved when credentials are missing
    const cachedManifest = [
      {
        id: "cached-1",
        mediaType: "IMAGE",
        caption: "Keep me",
        permalink: "https://www.instagram.com/p/Ccached1/",
        timestamp: "2026-09-01T00:00:00+0000",
        localMediaPath: "media/cached-1.jpg",
      },
    ];
    await writeFile(missingResult.manifestPath, JSON.stringify(cachedManifest), "utf8");

    const preservedResult = await syncInstagram({
      rootDir: freshDir,
      env: { INSTAGRAM_ACCESS_TOKEN: "" },
      logger,
    });
    expect(preservedResult.status).toBe("skipped");
    expect(preservedResult.count).toBe(1);
    expect(preservedResult.items[0].id).toBe("cached-1");

    // Verify sanitizeLogText redacts raw tokens, access_token query params, and Bearer headers
    const secret = "EAAB_SUPER_SECRET_999";
    const redacted = sanitizeLogText(
      `Failed Bearer ${secret} on https://graph.facebook.com/v27.0/123/media?access_token=${secret}&limit=100`,
      secret,
    );
    expect(redacted).not.toContain(secret);
    expect(redacted).toContain("Bearer [REDACTED]");
    expect(redacted).toContain("access_token=[REDACTED]");
  });

  it("maps synced manifest items into localized social particle payloads", () => {
    const items = mapInstagramManifestToParticleItems(
      [
        {
          id: "p1",
          mediaType: "IMAGE",
          caption: "Sunset ridge hike",
          permalink: "https://www.instagram.com/p/Cp1/",
          timestamp: "2026-10-10T12:00:00+0000",
          localMediaPath: "media/p1.jpg",
        },
        {
          id: "p2",
          mediaType: "VIDEO",
          permalink: "https://www.instagram.com/reel/Rp2/",
          timestamp: "2026-10-11T12:00:00+0000",
          localMediaPath: "media/p2.webp",
        },
      ],
      "hi",
      {
        imageSrcByPath: {
          "media/p1.jpg": "/_astro/p1.webp",
          "media/p2.webp": "/_astro/p2.webp",
        },
      },
    );

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      id: "social:p1",
      domain: "social",
      title: "Sunset ridge hike",
      href: "/hi/about#instagram-gallery",
      imageSrc: "/_astro/p1.webp",
      imageAlt: "Sunset ridge hike",
    });
    expect(items[1].imageAlt).toBe(deriveInstagramAltText(undefined, items[1].imageAlt ?? ""));
    expect(items[1].title.length).toBeGreaterThan(0);
  });
});
