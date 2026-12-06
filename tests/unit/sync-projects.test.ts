import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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

import { sanitizeProjectSyncLog, syncProjects } from "../../scripts/sync-projects.ts";
import {
  buildProjectDetailJsonLd,
  buildProjectMetaDescription,
  getCuratedProjects,
  mapProjectsToParticleItems,
  parseGitHubRepoUrl,
  renderProjectReadme,
  SELECTED_PROJECTS,
} from "../../src/features/projects/index.ts";
import { selectedProjectConfigSchema } from "../../src/features/projects/schema.ts";

const tempDirs: string[] = [];

async function makeTempWorkspace(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "gh-projects-test-"));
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

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe("GitHub projects manifest, sync, rendering, and SEO", () => {
  it("normalizes GitHub repo URLs with optional trailing slash and .git suffix and validates SELECTED_PROJECTS", () => {
    expect(parseGitHubRepoUrl("https://github.com/ravirajkarn/react-glass-greeter.git")).toEqual({
      owner: "ravirajkarn",
      repo: "react-glass-greeter",
      slug: "react-glass-greeter",
      canonicalRepoUrl: "https://github.com/ravirajkarn/react-glass-greeter",
    });

    expect(parseGitHubRepoUrl("https://github.com/owner-name/My_Repo/")).toEqual({
      owner: "owner-name",
      repo: "My_Repo",
      slug: "my_repo",
      canonicalRepoUrl: "https://github.com/owner-name/My_Repo",
    });

    expect(() => parseGitHubRepoUrl("http://github.com/a/b")).toThrow();
    expect(() => parseGitHubRepoUrl("https://gitlab.com/a/b")).toThrow();
    expect(() => parseGitHubRepoUrl("https://github.com/a/..")).toThrow();

    expect(SELECTED_PROJECTS.length).toBeGreaterThanOrEqual(1);
    for (const entry of SELECTED_PROJECTS) {
      expect(() => selectedProjectConfigSchema.parse(entry)).not.toThrow();
    }
  });

  it("preserves strict array displayOrder and never falls back liveUrl to GitHub homepage", async () => {
    const dir = await makeTempWorkspace();
    const authHeaders: Array<string | null> = [];
    const delays: number[] = [];
    let firstAttempts = 0;

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = toRequestUrl(input);
      const headers = new Headers(init?.headers);
      authHeaders.push(headers.get("Authorization"));

      if (url === "https://api.github.com/repos/org/alpha-first") {
        firstAttempts += 1;
        if (firstAttempts === 1) {
          return new Response("rate limit", { status: 429 });
        }
        return jsonResponse({
          name: "alpha-first",
          full_name: "org/alpha-first",
          html_url: "https://github.com/org/alpha-first",
          description: "First in array with fewer stars",
          homepage: "https://ignored-github-homepage.example.com/",
          topics: ["astro", "typescript"],
          language: "TypeScript",
          stargazers_count: 1,
          forks_count: 0,
          default_branch: "main",
          pushed_at: "2024-01-01T00:00:00Z",
        });
      }
      if (url === "https://api.github.com/repos/org/alpha-first/readme") {
        return new Response("# alpha-first\n\n## Overview\nHello world.", {
          status: 200,
          headers: { "content-type": "text/plain" },
        });
      }

      if (url === "https://api.github.com/repos/org/zeta-second") {
        return jsonResponse({
          name: "zeta-second",
          full_name: "org/zeta-second",
          html_url: "https://github.com/org/zeta-second",
          description: "Second in array with huge star count",
          homepage: "https://also-ignored.example.com/",
          topics: ["cpp", "wasm"],
          language: "C++",
          stargazers_count: 9999,
          forks_count: 420,
          default_branch: "develop",
          pushed_at: "2026-12-01T00:00:00Z",
        });
      }
      if (url === "https://api.github.com/repos/org/zeta-second/readme") {
        return new Response("Not Found", { status: 404 });
      }

      return new Response("Unexpected URL", { status: 500 });
    });

    const selected = [
      {
        repoUrl: "https://github.com/org/alpha-first.git",
        liveUrl: null,
        featured: true,
        seoSummary: "Custom SEO summary for Alpha First.",
        highlights: ["Zero-runtime JS", "WCAG 2AA verified"],
      },
      {
        repoUrl: "https://github.com/org/zeta-second/",
        liveUrl: "https://demo.zeta.example.com/",
        title: "Zeta Custom Title",
      },
    ];

    const result = await syncProjects({
      projects: selected,
      rootDir: dir,
      env: { GITHUB_TOKEN: "ghp_secret_123" },
      fetchFn: mockFetch as unknown as typeof fetch,
      sleep: async (ms) => {
        delays.push(ms);
      },
      baseRetryDelayMs: 50,
    });

    expect(delays).toEqual([50]);
    expect(authHeaders.every((h) => h === "Bearer ghp_secret_123")).toBe(true);
    expect(result.syncedCount).toBe(2);
    expect(result.items.map((item) => [item.displayOrder, item.slug])).toEqual([
      [0, "alpha-first"],
      [1, "zeta-second"],
    ]);

    // GitHub homepage must NEVER populate liveUrl when config omits or sets null
    expect(result.items[0].liveUrl).toBeNull();
    expect(result.items[1].liveUrl).toBe("https://demo.zeta.example.com/");
    expect(result.items[1].title).toBe("Zeta Custom Title");

    // Verify repository & particle mapper strictly keep displayOrder 0, 1 (never sorted by stars/date)
    const curated = getCuratedProjects({ selected, synced: result.items });
    expect(curated.map((p) => p.slug)).toEqual(["alpha-first", "zeta-second"]);

    const particleItems = mapProjectsToParticleItems(curated, "en");
    expect(particleItems.map((p) => p.id)).toEqual([
      "projects:alpha-first",
      "projects:zeta-second",
    ]);
    expect(particleItems[0].summary).toBe("Custom SEO summary for Alpha First.");
    expect(particleItems[0].href).toBe("/projects/alpha-first");
  });

  it("falls back gracefully when GitHub API fails offline, preserves cached data, and redacts tokens", async () => {
    const dir = await makeTempWorkspace();
    const logs: string[] = [];
    const logger = {
      info: (m: string) => logs.push(m),
      warn: (m: string) => logs.push(m),
      error: (m: string) => logs.push(m),
    };

    const failingFetch = vi.fn(async () => new Response("rate limited", { status: 403 }));
    const selected = [
      {
        repoUrl: "https://github.com/ravirajkarn/react-glass-greeter.git",
        liveUrl: "https://ravirajkarn.github.io/react-glass-greeter/",
        featured: true,
      },
    ];

    const fallbackResult = await syncProjects({
      projects: selected,
      rootDir: dir,
      env: { GITHUB_TOKEN: "ghp_super_secret_token" },
      fetchFn: failingFetch as unknown as typeof fetch,
      baseRetryDelayMs: 0,
      logger,
    });

    expect(fallbackResult.count).toBe(1);
    expect(fallbackResult.fallbackCount).toBe(1);
    expect(fallbackResult.items[0].syncStatus).toBe("fallback");
    expect(fallbackResult.items[0].liveUrl).toBe(
      "https://ravirajkarn.github.io/react-glass-greeter/",
    );
    expect(logs.join("\n")).not.toContain("ghp_super_secret_token");

    // Seed cached synced data in manifest.json and verify offline run preserves cached README
    const cachedPayload = [
      {
        ...fallbackResult.items[0],
        description: "Cached description",
        readmeMarkdown: "## Cached\nStill here.",
        syncStatus: "synced" as const,
      },
    ];
    await writeFile(fallbackResult.manifestPath, JSON.stringify(cachedPayload), "utf8");

    const preservedResult = await syncProjects({
      projects: selected,
      rootDir: dir,
      env: {},
      fetchFn: failingFetch as unknown as typeof fetch,
      baseRetryDelayMs: 0,
      logger,
    });
    expect(preservedResult.items[0].description).toBe("Cached description");
    expect(preservedResult.items[0].readmeMarkdown).toBe("## Cached\nStill here.");
    expect(JSON.parse(await readFile(fallbackResult.manifestPath, "utf8"))).toHaveLength(1);

    const redacted = sanitizeProjectSyncLog(
      "Bearer ghp_super_secret_token failed",
      "ghp_super_secret_token",
    );
    expect(redacted).toBe("Bearer [REDACTED] failed");
  });

  it("renders README safely with rewritten relative URLs, XSS stripping, sequential headings, and TOC", () => {
    const md = [
      "# react-glass-greeter",
      "",
      '<div style="display: flex"><img src="assets/preview (1).png" alt="Preview" onerror="alert(1)" /></div>',
      "<script>alert('xss')</script>",
      "",
      "## Features",
      "See [License](./LICENSE) and [bad](javascript:alert(1)).",
      "",
      "| Col | Val |",
      "| --- | --- |",
      "| TS  | 5   |",
    ].join("\n");

    const rendered = renderProjectReadme(md, {
      owner: "ravirajkarn",
      repo: "react-glass-greeter",
      defaultBranch: "main",
      projectTitle: "React Glass Greeter",
    });

    expect(rendered.html).not.toContain("<h1");
    expect(rendered.html).not.toContain("<script");
    expect(rendered.html).not.toContain("onerror=");
    expect(rendered.html).not.toContain("javascript:");
    expect(rendered.html).toContain(
      'src="https://raw.githubusercontent.com/ravirajkarn/react-glass-greeter/main/assets/preview%20(1).png"',
    );
    expect(rendered.html).toContain(
      'href="https://github.com/ravirajkarn/react-glass-greeter/blob/main/LICENSE"',
    );
    expect(rendered.html).toContain('<div class="note-table-wrap" tabindex="0">');
    expect(rendered.toc).toEqual([{ depth: 2, id: "features", text: "Features" }]);
  });

  it("builds unique SEO meta descriptions and Schema.org JSON-LD with inLanguage", () => {
    const [project] = getCuratedProjects({
      selected: [
        {
          repoUrl: "https://github.com/ravirajkarn/react-glass-greeter.git",
          liveUrl: "https://ravirajkarn.github.io/react-glass-greeter/",
          featured: true,
          seoSummary: "Unique portfolio summary avoiding duplicate GitHub indexing.",
        },
      ],
      synced: [
        {
          displayOrder: 0,
          owner: "ravirajkarn",
          repo: "react-glass-greeter",
          slug: "react-glass-greeter",
          repoUrl: "https://github.com/ravirajkarn/react-glass-greeter",
          title: "React Glass Greeter",
          liveUrl: "https://ravirajkarn.github.io/react-glass-greeter/",
          featured: true,
          seoSummary: "Unique portfolio summary avoiding duplicate GitHub indexing.",
          highlights: [],
          description: "GitHub description",
          topics: ["lightdm", "react"],
          language: "TypeScript",
          stars: 5,
          forks: 1,
          defaultBranch: "main",
          updatedAt: "2026-11-04T09:53:33Z",
          readmeMarkdown: "",
          syncStatus: "synced",
        },
      ],
    });

    const desc = buildProjectMetaDescription(project, "Fallback description");
    expect(desc).toBe("Unique portfolio summary avoiding duplicate GitHub indexing.");

    const jsonLd = buildProjectDetailJsonLd({
      project,
      locale: "hi",
      canonicalUrl: "https://example.com/hi/projects/react-glass-greeter",
      projectsIndexUrl: "https://example.com/hi/projects",
      projectsLabel: "प्रोजेक्ट्स",
      description: desc,
    });

    const graph = jsonLd["@graph"] as Array<Record<string, unknown>>;
    expect(graph[0]["@type"]).toBe("SoftwareSourceCode");
    expect(graph[0]["inLanguage"]).toBe("hi-IN");
    expect(graph[1]["@type"]).toBe("BreadcrumbList");
  });
});
