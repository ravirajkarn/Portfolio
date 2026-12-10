import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { appPath, expect, test } from "../fixtures/base.ts";

const DIST_PAGEFIND = path.resolve("./dist/pagefind/pagefind.js");
const INSTAGRAM_MANIFEST = path.resolve("./src/assets/instagram/manifest.json");
const NOTES_ROOT = path.resolve("./src/content/notes");

function findSampleNoteQuery(): { term: string; hrefPrefix: string } | null {
  if (!fs.existsSync(NOTES_ROOT)) return null;
  const stack = [NOTES_ROOT];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || entry.name === "_drafts" || entry.name === "Assets") {
        continue;
      }
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
        continue;
      }
      if (!entry.name.endsWith(".md") || entry.name.toLowerCase() === "readme.md") continue;
      const content = fs.readFileSync(full, "utf8");
      const match = content
        .match(/\b[A-Za-z]{6,14}\b/g)
        ?.find(
          (w) =>
            !["published", "description", "markdown", "https", "portfolio"].includes(
              w.toLowerCase(),
            ),
        );
      if (match) {
        return { term: match, hrefPrefix: appPath("/notes/") };
      }
    }
  }
  return null;
}

function findInstagramCaptionWord(): { id: string; word: string } | null {
  if (!fs.existsSync(INSTAGRAM_MANIFEST)) return null;
  const raw = JSON.parse(fs.readFileSync(INSTAGRAM_MANIFEST, "utf8")) as Array<{
    id?: string;
    caption?: string;
  }>;
  for (const post of raw) {
    if (!post.id || !post.caption) continue;
    const words = post.caption.replace(/#[a-zA-Z0-9_]+/g, " ").match(/\b[A-Za-z]{5,14}\b/g);
    if (words && words.length > 0) {
      return { id: post.id, word: words[0] };
    }
  }
  return null;
}

test.describe("Site-Wide Pagefind Search Palette", () => {
  test("ships Pagefind index artifacts and zero-fetch-on-boot behavior", async ({ page }) => {
    expect(fs.existsSync(DIST_PAGEFIND)).toBe(true);

    const pagefindRequests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/pagefind/")) {
        pagefindRequests.push(req.url());
      }
    });

    await page.goto(appPath("/"), { waitUntil: "networkidle" });
    expect(pagefindRequests).toEqual([]);

    // Trigger opens dialog and lazily loads pagefind.js
    const trigger = page.locator("#site-search-trigger");
    await expect(trigger).toBeVisible();
    await trigger.click();

    const dialog = page.locator("#site-search-dialog");
    await expect(dialog).toBeVisible();
    await expect.poll(() => pagefindRequests.length).toBeGreaterThan(0);

    // Populated totalFilters across sections
    const totalSections = await page.evaluate(async (url: string) => {
      const pf = (await import(url)) as {
        init: () => Promise<void>;
        filters: () => Promise<Record<string, Record<string, number>>>;
      };
      await pf.init();
      const filters = await pf.filters();
      return filters.section ?? {};
    }, appPath("/pagefind/pagefind.js"));

    expect(totalSections.pages ?? 0).toBeGreaterThanOrEqual(5);
    expect(totalSections.blog ?? 0).toBeGreaterThanOrEqual(1);
    expect(totalSections.projects ?? 0).toBeGreaterThanOrEqual(1);
    if (fs.existsSync(NOTES_ROOT)) {
      expect(totalSections.notes ?? 0).toBeGreaterThanOrEqual(1);
    }

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  });

  test("ranks 'why' with Why Me #1 and searches across Blog, Projects, Notes, and Instagram", async ({
    page,
  }) => {
    await page.goto(appPath("/"));
    await page.keyboard.press("/");

    const dialog = page.locator("#site-search-dialog");
    await expect(dialog).toBeVisible();

    const input = page.locator("#site-search-input");
    await expect(input).toBeFocused();

    // "why" must rank /Portfolio/why-me first
    await input.fill("why");
    const primaryLinks = dialog.locator("[data-search-result-primary]");
    await expect(primaryLinks.first()).toBeVisible();
    await expect(primaryLinks.first()).toHaveAttribute("href", appPath("/why-me"));

    // Blog full-text hit + Blogs chip filter
    await input.fill("Working with AGS");
    await expect(
      dialog.locator(`a[data-search-result-link][href="${appPath("/blog/working-with-ags")}"]`),
    ).toBeVisible();

    await dialog.locator('[data-search-filter="blog"]').click();
    await expect(dialog.locator('[data-search-filter="blog"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(primaryLinks.first()).toHaveAttribute("href", appPath("/blog/working-with-ags"));

    // Switch back to All and search Project README
    await dialog.locator('[data-search-filter="all"]').click();
    await input.fill("react glass greeter");
    await expect(
      dialog.locator(
        `a[data-search-result-link][href="${appPath("/projects/react-glass-greeter")}"]`,
      ),
    ).toBeVisible();

    // Instagram sub-result anchor on /about#ig-<id> if posts are synced
    const igSample = findInstagramCaptionWord();
    if (igSample) {
      await input.fill(igSample.word);
      await expect(
        dialog.locator(`a[data-search-result-link][href*="#ig-"]`).first(),
      ).toBeVisible();
    }

    // Notes body text if notes vault is present locally
    const noteSample = findSampleNoteQuery();
    if (noteSample) {
      await dialog.locator('[data-search-filter="notes"]').click();
      await input.fill(noteSample.term);
      await expect(dialog).toHaveAttribute("data-search-state", "ready");
      await expect(primaryLinks.first()).toBeVisible();
      const firstHref = await primaryLinks.first().getAttribute("href");
      expect(firstHref?.startsWith(noteSample.hrefPrefix)).toBe(true);
    }
  });

  test("supports Hindi compound filters without duplicating untranslated Notes", async ({
    page,
  }) => {
    await page.goto(appPath("/hi"));
    await page.locator("#site-search-trigger").click();

    const dialog = page.locator("#site-search-dialog");
    await expect(dialog).toBeVisible();
    const input = page.locator("#site-search-input");

    await input.fill("Working with AGS");
    await expect(
      dialog.locator(`a[data-search-result-link][href="${appPath("/blog/working-with-ags")}"]`),
    ).toBeVisible();

    await input.fill("react");
    await expect(
      dialog.locator(
        `a[data-search-result-link][href="${appPath("/hi/projects/react-glass-greeter")}"]`,
      ),
    ).toBeVisible();
    await expect(
      dialog.locator(
        `a[data-search-result-link][href="${appPath("/projects/react-glass-greeter")}"]`,
      ),
    ).toHaveCount(0);

    await input.fill("why");
    await expect(dialog.locator("#site-search-status")).not.toHaveText("Searching...");
    const links = await dialog
      .locator("[data-search-result-primary]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
    expect(links.some((href) => href.includes("/hi/notes/"))).toBe(false);
  });

  test("maintains zero mobile overflow at 360px and zero axe violations while modal is open", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(appPath("/"));

    const trigger = page.locator("#site-search-trigger");
    await trigger.click();

    const dialog = page.locator("#site-search-dialog");
    await expect(dialog).toBeVisible();

    await page.locator("#site-search-input").fill("Working with AGS");
    await expect(dialog.locator("[data-search-result-primary]").first()).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);

    await page.locator("#site-search-close").click();
    await expect(dialog).not.toBeVisible();
  });
});
