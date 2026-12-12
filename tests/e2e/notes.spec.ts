import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { appPath, expect, test } from "../fixtures/base.ts";

const NOTES_ROOT = path.resolve("./src/content/notes");

function findBodyOnlyNoteWord(): { term: string; slugSuffix: string } | null {
  if (!fs.existsSync(NOTES_ROOT)) return null;
  const target = path.join(NOTES_ROOT, "C++", "std scoped lock.md");
  if (fs.existsSync(target)) {
    const raw = fs.readFileSync(target, "utf8");
    const body = raw.replace(/^---[\s\S]*?---/, "");
    const candidate = body.match(/\b[A-Za-z]{7,15}\b/g)?.find((w) => {
      const lower = w.toLowerCase();
      return !["scoped", "example", "heading", "without", "because"].includes(lower);
    });
    if (candidate) {
      return { term: candidate, slugSuffix: "/notes/cpp/std-scoped-lock" };
    }
  }
  return null;
}

test.describe("Connected Notes section", () => {
  test("navigates across connected notes, wikilinks, backlinks, and embedded assets", async ({
    page,
  }) => {
    await page.goto(appPath("/notes"));
    await expect(page.locator("h1")).toHaveCount(1);

    // Master index entry card connects directly to the root vault note
    const masterLink = page.locator(`a[href="${appPath("/notes/sumit-kumar")}"]`).first();
    await expect(masterLink).toBeVisible();
    await masterLink.click();

    await expect(page).toHaveURL(/\/notes\/sumit-kumar$/, { timeout: 10_000 });
    await expect(page.locator("h1")).toHaveCount(1);

    // Follow an outgoing wikilink / markdown note link from Sumit Kumar -> Cpp Index
    const cppIndexLink = page
      .locator(`article a[href="${appPath("/notes/cpp/cpp-index")}"]`)
      .first();
    await expect(cppIndexLink).toBeVisible();
    await cppIndexLink.click();

    await expect(page).toHaveURL(/\/notes\/cpp\/cpp-index$/, { timeout: 10_000 });
    // Backlink from Sumit Kumar is shown on Cpp Index
    await expect(
      page.locator(`section a[href="${appPath("/notes/sumit-kumar")}"]`).first(),
    ).toBeVisible();

    // Embedded asset images load cleanly from /Portfolio/notes-assets/...
    const assetRes = await page.goto(appPath("/notes/projects/journey-to-create-nody-greeter"));
    expect(assetRes?.status()).toBe(200);
    const firstImg = page.locator("article img").first();
    await expect(firstImg).toBeVisible();
    const imgSrc = await firstImg.getAttribute("src");
    expect(imgSrc).toMatch(/^\/Portfolio\/notes-assets\//);
    const imgResponse = await page.request.get(imgSrc!);
    expect(imgResponse.status()).toBe(200);
  });

  test("renders Excalidraw and Canvas SVG diagrams inside notes without horizontal overflow", async ({
    page,
  }) => {
    await page.goto(appPath("/notes/database/radis/redis"));
    const introExcalidrawLink = page
      .locator(`article a[href="${appPath("/notes/database/radis/introduction-excalidraw")}"]`)
      .first();
    await expect(introExcalidrawLink).toBeVisible();
    await introExcalidrawLink.click();

    await expect(page).toHaveURL(/\/notes\/database\/radis\/introduction-excalidraw$/, {
      timeout: 10_000,
    });
    await expect(page.locator("article.prose svg.excalidraw-svg")).toBeVisible();
    await expect(page.locator("article.prose")).not.toContainText("Switch to EXCALIDRAW VIEW");

    await page.goto(appPath("/notes/conan/pangomm"));
    await expect(page.locator("article.prose svg.excalidraw-svg")).toBeVisible();

    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(appPath("/notes/projects/web-scraping-excalidraw"));
    await expect(page.locator("article.prose svg.excalidraw-svg")).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("renders left navigation panel on note pages and navigates across notes", async ({
    page,
  }) => {
    await page.goto(appPath("/notes/cpp/cpp-index"));
    const sidebar = page.locator('aside[aria-label="Notes Explorer"]');
    await expect(sidebar).toBeVisible();

    const activeLink = sidebar.locator('a[aria-current="page"]');
    await expect(activeLink).toHaveAttribute("href", appPath("/notes/cpp/cpp-index"));

    // On mobile (< lg), toggle button opens the left navigation drawer cleanly
    const viewport = page.viewportSize();
    if (viewport && viewport.width < 1024) {
      await page.locator("#notes-sidebar-toggle").click();
    }

    const sidebarFilter = page.locator("#notes-sidebar-filter");
    await expect(sidebarFilter).toBeVisible();
    await sidebarFilter.fill("scoped_lock");

    const scopedLink = sidebar
      .locator(`a[href="${appPath("/notes/cpp/std-scoped-lock")}"]:visible`)
      .first();
    await expect(scopedLink).toBeVisible();
    await scopedLink.click();
    await expect(page).toHaveURL(/\/notes\/cpp\/std-scoped-lock$/, { timeout: 10_000 });
  });

  test("disables particle click and hover modal on /blog and /notes while keeping /about interactive", async ({
    page,
  }) => {
    for (const route of ["/blog", "/notes", "/notes/cpp/cpp-index"]) {
      await page.goto(appPath(route));
      const hitPoint = await page.evaluate(async () => {
        const deadline = Date.now() + 5000;
        while (Date.now() < deadline) {
          const engine = (
            window as unknown as {
              __PARTICLES_ENGINE__?: {
                pixelRatio: number;
                setPaused: (v: boolean) => void;
                records: Array<{ index: number; interactive?: boolean; payload?: unknown }>;
              };
            }
          ).__PARTICLES_ENGINE__;
          if (engine) {
            const k = (engine as unknown as { kernel: { x: Float32Array; y: Float32Array } })
              .kernel;
            const rec = engine.records.find((r) => {
              if (!r.interactive && !r.payload) return false;
              const px = k.x[r.index] / engine.pixelRatio;
              const py = k.y[r.index] / engine.pixelRatio;
              return !document.elementFromPoint(px, py)?.closest("a, button, input, dialog");
            });
            if (rec) {
              engine.setPaused(true);
              return {
                x: k.x[rec.index] / engine.pixelRatio,
                y: k.y[rec.index] / engine.pixelRatio,
              };
            }
          }
          await new Promise((r) => setTimeout(r, 50));
        }
        return null;
      });

      expect(hitPoint).not.toBeNull();
      await page.mouse.move(hitPoint!.x, hitPoint!.y);
      await expect(page.locator("#particle-hover-pill")).toBeHidden();
      await page.mouse.click(hitPoint!.x, hitPoint!.y);
      await expect(page.locator("#particle-content-dialog")).toBeHidden();
    }

    // Navigating to /about via ClientRouter restores interactive particles
    await page
      .locator(`header nav a[href='${appPath("/about")}']`)
      .first()
      .click();
    await expect(page).toHaveURL(/\/about\/?$/, { timeout: 10_000 });
    const aboutHasHooks = await page.evaluate(() => {
      const engine = (
        window as unknown as {
          __PARTICLES_ENGINE__?: { interactionHooks?: unknown };
        }
      ).__PARTICLES_ENGINE__;
      return Boolean(engine?.interactionHooks);
    });
    expect(aboutHasHooks).toBe(true);
  });

  test("supports live Notes-only Pagefind search on /notes and /hi/notes with zero leakage, URL hydration, and 0 axe violations", async ({
    page,
  }) => {
    const pagefindRequests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/pagefind/")) {
        pagefindRequests.push(req.url());
      }
    });

    await page.goto(appPath("/notes"), { waitUntil: "networkidle" });
    expect(pagefindRequests).toEqual([]);

    const filterInput = page.locator("#notes-filter-input");
    const clearBtn = page.locator("#notes-filter-clear");
    const resultsList = page.locator("#notes-search-results-list");
    const directoryEl = page.locator("#notes-groups-container");
    const emptyStateEl = page.locator("#notes-filter-empty");
    const loadMoreBtn = page.locator("#notes-search-load-more");

    // Typing triggers lazy Pagefind fetch and searches across titles & full-text bodies
    await filterInput.fill("std::scoped_lock");
    await expect(page.locator("#notes-search-root")).toHaveAttribute("data-search-state", "ready");
    await expect(directoryEl).toBeHidden();
    await expect(
      resultsList.locator(`a[href="${appPath("/notes/cpp/std-scoped-lock")}"]`),
    ).toHaveCount(1);
    await expect.poll(() => pagefindRequests.length).toBeGreaterThan(0);

    // Body-only word inside note content matches cleanly
    const bodyProbe = findBodyOnlyNoteWord();
    if (bodyProbe) {
      await filterInput.fill(bodyProbe.term);
      await expect(resultsList.locator("li > article").first()).toBeVisible();
      const bodyMatchLinks = await resultsList
        .locator("li > article > div > a")
        .evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
      expect(bodyMatchLinks.length).toBeGreaterThan(0);
      expect(bodyMatchLinks.every((href) => href.startsWith(appPath("/notes/")))).toBe(true);
    }

    // Strict restraint: non-Notes queries never leak /why-me, /blog/*, /projects/*, or /notes index
    for (const nonNoteQuery of ["why", "Working with AGS", "react-glass-greeter"]) {
      await filterInput.fill(nonNoteQuery);
      await expect(page.locator("#notes-search-root")).toHaveAttribute(
        "data-search-state",
        "ready",
      );
      const hrefs = await resultsList
        .locator("a")
        .evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
      for (const href of hrefs) {
        expect(href.startsWith(appPath("/notes/"))).toBe(true);
        expect(href).not.toBe(appPath("/notes"));
      }
      expect(hrefs).not.toContain(appPath("/why-me"));
      expect(hrefs).not.toContain(appPath("/blog/working-with-ags"));
      expect(hrefs).not.toContain(appPath("/projects/react-glass-greeter"));
    }

    // Broad query (>12 hits) renders Load more and appends unique results cleanly
    await filterInput.fill("cpp");
    await expect(resultsList.locator("li > article").first()).toBeVisible();
    const initialCount = await resultsList.locator("> li").count();
    expect(initialCount).toBeLessThanOrEqual(12);
    if (await loadMoreBtn.isVisible()) {
      await loadMoreBtn.click();
      await expect
        .poll(async () => resultsList.locator("> li").count())
        .toBeGreaterThan(initialCount);
      const allPrimaryHrefs = await resultsList
        .locator("> li > article > div > a")
        .evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
      expect(new Set(allPrimaryHrefs).size).toBe(allPrimaryHrefs.length);
    }

    // WCAG 2AA axe audit + 360px zero overflow in light & dark mode while search results are rendered
    await page.setViewportSize({ width: 360, height: 800 });
    const overflowSearch360 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowSearch360).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.locator("#site-preferences-trigger").click();
    await page.locator('#site-preferences-menu [data-mode-option="dark"]').click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.waitForTimeout(260);
    await page.keyboard.press("Escape");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.locator("#site-preferences-trigger").click();
    await page.locator('#site-preferences-menu [data-mode-option="light"]').click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(260);

    // Zero-results state + Empty Clear button restores static directory
    await filterInput.fill('"xkqzwvpm"');
    await expect(page.locator("#notes-search-root")).toHaveAttribute("data-search-state", "ready");
    await expect(emptyStateEl).toBeVisible();
    await expect(directoryEl).toBeHidden();
    await emptyStateEl.locator("[data-notes-empty-clear]").click();
    await expect(filterInput).toHaveValue("");
    await expect(directoryEl).toBeVisible();

    // Escape key clears active search
    await filterInput.fill("std::scoped_lock");
    await expect(page.locator("#notes-search-root")).toHaveAttribute("data-search-state", "ready");
    await expect(directoryEl).toBeHidden();
    await filterInput.press("Escape");
    await expect(filterInput).toHaveValue("");
    await expect(directoryEl).toBeVisible();

    // Clear button restores directory
    await filterInput.fill("std::scoped_lock");
    await expect(page.locator("#notes-search-root")).toHaveAttribute("data-search-state", "ready");
    await expect(clearBtn).toBeVisible();
    await clearBtn.click();
    await expect(filterInput).toHaveValue("");
    await expect(directoryEl).toBeVisible();

    // ?q= URL hydration on navigation
    await page.goto(`${appPath("/notes")}?q=std::scoped_lock`);
    await expect(filterInput).toHaveValue("std::scoped_lock");
    await expect(page.locator("#notes-search-root")).toHaveAttribute("data-search-state", "ready");
    await expect(
      resultsList.locator(`a[href="${appPath("/notes/cpp/std-scoped-lock")}"]`),
    ).toBeVisible();

    // Hindi /hi/notes searches canonical English Notes cleanly without lang mismatch
    await page.goto(appPath("/hi/notes"));
    await page.locator("#notes-filter-input").fill("std::scoped_lock");
    await expect(page.locator("#notes-search-root")).toHaveAttribute("data-search-state", "ready");
    await expect(
      page.locator(`#notes-search-results-list a[href="${appPath("/notes/cpp/std-scoped-lock")}"]`),
    ).toBeVisible();
  });

  test("preserves localized UI chrome with EN canonical on /hi/notes/<slug>", async ({ page }) => {
    // Primary English note emits TechArticle + BreadcrumbList JSON-LD and <=160 char meta description
    await page.goto(appPath("/notes/cpp/cpp-index"));
    const metaDesc = await page.locator('meta[name="description"]').getAttribute("content");
    expect(metaDesc).toBeTruthy();
    expect(metaDesc!.length).toBeLessThanOrEqual(160);

    const jsonLdText = await page
      .locator('script[type="application/ld+json"]')
      .first()
      .textContent();
    expect(jsonLdText).toBeTruthy();
    const parsedLd = JSON.parse(jsonLdText!) as { "@graph": Array<Record<string, unknown>> };
    expect(parsedLd["@graph"][0]["@type"]).toBe("TechArticle");
    expect(parsedLd["@graph"][1]["@type"]).toBe("BreadcrumbList");

    // Table of contents renders decoded angle brackets (e.g. #include <chrono>) without raw &lt; entities
    await page.goto(appPath("/notes/cpp/stl/chrono"));
    const tocText = await page.locator('nav[aria-label="On this page"]').first().textContent();
    expect(tocText).toContain("#include <chrono>");
    expect(tocText).not.toContain("&lt;");

    // Hindi /hi/notes links to /hi/notes/<slug> for localized chrome
    await page.goto(appPath("/hi/notes"));
    await expect(page.locator("h1")).toHaveCount(1);
    const hiCppLink = page.locator(`a[href="${appPath("/hi/notes/cpp/cpp-index")}"]`).first();
    await expect(hiCppLink).toBeVisible();
    await hiCppLink.click();

    await expect(page).toHaveURL(/\/Portfolio\/hi\/notes\/cpp\/cpp-index$/, { timeout: 10_000 });
    await expect(page.locator("h1")).toHaveCount(1);

    // Canonical & og:url point to primary English /Portfolio/notes/<slug> without double /Portfolio
    const canonicalHref = await page.locator('link[rel="canonical"]').getAttribute("href");
    const ogUrl = await page.locator('meta[property="og:url"]').getAttribute("content");
    expect(canonicalHref).toMatch(/\/Portfolio\/notes\/cpp\/cpp-index$/);
    expect(canonicalHref).not.toContain("/Portfolio/Portfolio");
    expect(ogUrl).toBe(canonicalHref);

    // Omit non-canonical hi hreflang while keeping Preferences Menu English link working
    await expect(page.locator('link[rel="alternate"][hreflang="hi-IN"]')).toHaveCount(0);
    await expect(page.locator('link[rel="alternate"][hreflang="en-US"]')).toHaveCount(1);
    await page.locator("#site-preferences-trigger").click();
    await expect(
      page.locator(`#site-preferences-menu a[href="${appPath("/notes/cpp/cpp-index")}"]`).first(),
    ).toBeVisible();
  });

  test("has zero horizontal overflow at 360px across notes index and table-heavy note pages", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });

    for (const route of ["/notes", "/hi/notes", "/notes/cpp/stl/container-in-stl"]) {
      await page.goto(appPath(route));
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Horizontal overflow on ${route} at 360px`).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("Connected Notes with JavaScript disabled", () => {
  test.use({ javaScriptEnabled: false });

  test("renders all notes and navigable links without client JavaScript", async ({ page }) => {
    await page.goto(appPath("/notes"));
    await expect(page.locator("#notes-groups-container")).toBeVisible();
    await expect(page.locator("#notes-search-results-panel")).toBeHidden();
    const link = page.locator(`a[href="${appPath("/notes/cpp/cpp-index")}"]`).first();
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/notes\/cpp\/cpp-index$/);
    await expect(page.locator("h1")).toHaveCount(1);
  });
});
