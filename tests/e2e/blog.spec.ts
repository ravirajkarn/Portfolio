import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { appPath, expect, test } from "../fixtures/base.ts";

const DIST_DIR = path.resolve("./dist");

test.describe("Hybrid Blog System, SEO & Crawlability", () => {
  test("renders unified /blog index with progressive tag filtering and localized /hi/blog links", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(appPath("/blog"));

    await expect(page.locator("h1")).toHaveCount(1);
    const agsLink = page.locator(`a[href="${appPath("/blog/working-with-ags")}"]`).first();
    await expect(agsLink).toBeVisible();

    const overflowMobile = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflowMobile).toBe(false);

    // Filter via tag button and reset cleanly
    const linuxTagBtn = page.locator('[data-blog-filter-bar] button[data-blog-tag="linux"]');
    await expect(linuxTagBtn).toBeVisible();
    await linuxTagBtn.click();
    await expect(linuxTagBtn).toHaveAttribute("aria-pressed", "true");
    await expect(agsLink).toBeVisible();

    await page.locator('[data-blog-filter-bar] button[data-blog-tag="all"]').click();
    await expect(agsLink).toBeVisible();

    // Hindi index links untranslated English posts directly to canonical /Portfolio/blog/<slug>
    await page.goto(appPath("/hi/blog"));
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(
      page.locator(`a[href="${appPath("/blog/working-with-ags")}"]`).first(),
    ).toBeVisible();
    const overflowHi = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflowHi).toBe(false);
  });

  test("serves maximum-SEO post detail with valid JSON-LD, ambient-only particles, and 0 axe violations", async ({
    page,
  }) => {
    const particleJsonRequests: string[] = [];
    page.on("request", (req) => {
      if (/\/particles\/.+\.json$/.test(req.url())) {
        particleJsonRequests.push(req.url());
      }
    });

    await page.goto(appPath("/blog/working-with-ags"), { waitUntil: "networkidle" });

    // Single H1 and ambient-only suppression (zero lazy particle shard fetches on reading routes)
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("#particle-content-dialog")).toHaveAttribute(
      "data-particle-interaction",
      "ambient-only",
    );
    expect(particleJsonRequests).toEqual([]);

    // Zero duplicate SEO head tags
    await expect(page.locator('head link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('head meta[name="description"]')).toHaveCount(1);
    await expect(page.locator('head meta[property="og:type"]')).toHaveCount(1);
    await expect(page.locator('head meta[property="og:type"]')).toHaveAttribute(
      "content",
      "article",
    );
    await expect(page.locator('head meta[property="article:published_time"]')).toHaveCount(1);
    await expect(
      page.locator('head link[rel="alternate"][type="application/rss+xml"]'),
    ).toHaveCount(1);
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://ravirajkarn.github.io/Portfolio/blog/working-with-ags",
    );

    // Code blocks mark translate="no" for browser translation safety
    const firstPre = page.locator("article.prose pre").first();
    await expect(firstPre).toHaveAttribute("translate", "no");

    // Parseable TechArticle + BreadcrumbList JSON-LD
    const jsonLdRaw = await page
      .locator('head script[type="application/ld+json"]')
      .first()
      .textContent();
    expect(jsonLdRaw).toBeTruthy();
    const parsedLd = JSON.parse(jsonLdRaw!) as { "@graph": Array<Record<string, unknown>> };
    expect(parsedLd["@graph"].some((node) => node["@type"] === "TechArticle")).toBe(true);
    expect(parsedLd["@graph"].some((node) => node["@type"] === "BreadcrumbList")).toBe(true);

    // Zero horizontal overflow at 360px
    await page.setViewportSize({ width: 360, height: 800 });
    const overflow360 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow360).toBe(false);

    // WCAG 2AA axe-core audit in both light and dark modes
    for (const dark of [false, true]) {
      await page.evaluate(async (isDark) => {
        document.documentElement.classList.toggle("dark", isDark);
        // Wait past global.css 180ms theme transition so computed colors settle before axe audit
        await new Promise((r) => setTimeout(r, 260));
      }, dark);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, `Axe violations (dark=${dark})`).toEqual([]);
    }
  });

  test("generates clean RSS feed, sitemap-index, robots.txt, and blog particle shards in dist/", async () => {
    const robotsPath = path.join(DIST_DIR, "robots.txt");
    const rssPath = path.join(DIST_DIR, "rss.xml");
    const sitemapIndexPath = path.join(DIST_DIR, "sitemap-index.xml");
    const sitemap0Path = path.join(DIST_DIR, "sitemap-0.xml");
    const metaPath = path.join(DIST_DIR, "particles/en/meta.json");
    const blogShardPath = path.join(DIST_DIR, "particles/en/blog/0.json");

    expect(fs.existsSync(robotsPath)).toBe(true);
    expect(fs.existsSync(rssPath)).toBe(true);
    expect(fs.existsSync(sitemapIndexPath)).toBe(true);
    expect(fs.existsSync(metaPath)).toBe(true);
    expect(fs.existsSync(blogShardPath)).toBe(true);

    const robots = fs.readFileSync(robotsPath, "utf8");
    expect(robots).toContain("Sitemap: https://ravirajkarn.github.io/Portfolio/sitemap-index.xml");

    const rss = fs.readFileSync(rssPath, "utf8");
    expect(rss).toContain("https://ravirajkarn.github.io/Portfolio/blog/working-with-ags");

    const sitemapXml = fs.existsSync(sitemap0Path)
      ? fs.readFileSync(sitemap0Path, "utf8")
      : fs.readFileSync(sitemapIndexPath, "utf8");
    expect(sitemapXml).toContain("https://ravirajkarn.github.io/Portfolio/blog/working-with-ags");
    expect(sitemapXml).not.toContain("/Portfolio/particles/");
    expect(sitemapXml).not.toContain(".json");

    const blogShard = JSON.parse(fs.readFileSync(blogShardPath, "utf8")) as Array<{
      id: string;
      href: string;
    }>;
    expect(blogShard.some((item) => item.id === "blog:working-with-ags")).toBe(true);
    expect(blogShard.some((item) => item.href === "/Portfolio/blog/working-with-ags")).toBe(true);
  });
});

test.describe("Blog readability with JavaScript disabled", () => {
  test.use({ javaScriptEnabled: false });

  test("renders blog index and post detail cleanly without JS", async ({ page }) => {
    await page.goto(appPath("/blog"));
    await expect(
      page.locator(`a[href="${appPath("/blog/working-with-ags")}"]`).first(),
    ).toBeVisible();

    await page.goto(appPath("/blog/working-with-ags"));
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("article.prose")).toBeVisible();
  });
});
