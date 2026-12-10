import { appPath, expect, test } from "../fixtures/base.ts";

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

  test("supports live filtering on /notes and localized UI chrome with EN canonical on /hi/notes/<slug>", async ({
    page,
  }) => {
    await page.goto(appPath("/notes"));
    const filterInput = page.locator("#notes-filter-input");
    await filterInput.fill("scoped_lock");
    await expect(
      page.locator(`a[href="${appPath("/notes/cpp/std-scoped-lock")}"]:visible`),
    ).toHaveCount(1);

    await page.locator("#notes-filter-clear").click();
    await expect(filterInput).toHaveValue("");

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

    // Omit non-canonical hi hreflang while keeping LanguageSwitcher English link working
    await expect(page.locator('link[rel="alternate"][hreflang="hi-IN"]')).toHaveCount(0);
    await expect(page.locator('link[rel="alternate"][hreflang="en-US"]')).toHaveCount(1);
    await page.locator("[data-language-switcher] > summary").click();
    await expect(
      page.locator(`[data-language-switcher] a[href="${appPath("/notes/cpp/cpp-index")}"]`).first(),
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
    const link = page.locator(`a[href="${appPath("/notes/cpp/cpp-index")}"]`).first();
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/notes\/cpp\/cpp-index$/);
    await expect(page.locator("h1")).toHaveCount(1);
  });
});
