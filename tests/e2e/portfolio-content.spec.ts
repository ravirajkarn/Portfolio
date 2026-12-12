import AxeBuilder from "@axe-core/playwright";
import { appPath, expect, test } from "../fixtures/base.ts";

const TARGET_ROUTES = ["/", "/why-me", "/about", "/hi", "/hi/why-me", "/hi/about"] as const;

test.describe("Refreshed Home, Why Me & About Me bilingual copy", () => {
  for (const route of TARGET_ROUTES) {
    test(`renders ${route} with zero overflow and 0 WCAG 2AA axe violations (light & dark)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(appPath(route));
      await expect(page.locator("h1")).toHaveCount(1);

      const overflow360 = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow360, `360px overflow on ${route}`).toBe(false);

      await page.setViewportSize({ width: 1280, height: 800 });
      const overflow1280 = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow1280, `1280px overflow on ${route}`).toBe(false);

      for (const mode of ["light", "dark"] as const) {
        await page.evaluate(async (m) => {
          document.documentElement.classList.toggle("dark", m === "dark");
          await new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          );
          await new Promise((r) => setTimeout(r, 320));
        }, mode);

        const axe = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "best-practice"])
          .analyze();
        expect(axe.violations, `Axe violations on ${route} (${mode})`).toEqual([]);
      }
    });
  }

  test("renders expected key content anchors, proof strip, toolchain & CTAs", async ({ page }) => {
    await page.goto(appPath("/"));
    await expect(page.locator("h1")).toContainText("Sumit Kumar");
    await expect(page.locator("main")).toContainText("Conan Center Index PR #29276");
    const heroConnectBtn = page.locator(`main a[href="${appPath("/connect")}"]`).first();
    const box = await heroConnectBtn.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

    await page.goto(appPath("/why-me"));
    await expect(page.locator("h1")).toHaveText("Why Work With Me");
    await expect(page.locator("#whyme-pillars-heading")).toBeVisible();
    await expect(page.locator("#whyme-value-heading")).toBeVisible();
    await expect(page.locator("#whyme-weekone-heading")).toBeVisible();

    await page.goto(appPath("/about"));
    await expect(page.locator("h1")).toHaveText("About Me");
    await expect(page.locator("#how-i-got-here")).toBeVisible();
    await expect(page.locator("#tools-i-use")).toBeVisible();
    await expect(page.locator("#beyond-the-terminal")).toBeVisible();
    await expect(page.locator("#instagram-gallery-heading")).toHaveText(
      "Snapshots Outside the Editor",
    );
  });

  test("indexes #tools-i-use cleanly in Pagefind and keeps /why-me #1 for 'why'", async ({
    page,
  }) => {
    await page.goto(appPath("/"));
    await page.locator("#site-search-trigger").click();

    const dialog = page.locator("#site-search-dialog");
    const input = page.locator("#site-search-input");
    await expect(dialog).toBeVisible();

    // Distinctive toolchain term resolves to /Portfolio/about#tools-i-use
    await input.fill("CodeLLDB");
    await expect(dialog).toHaveAttribute("data-search-state", "ready");
    await expect(
      dialog.locator(`a[data-search-result-link][href*="${appPath("/about#tools-i-use")}"]`),
    ).toBeVisible();

    // "why" continues ranking /Portfolio/why-me first even with "Why Work With Me" heading & Home CTA
    await input.fill("why");
    await expect(dialog).toHaveAttribute("data-search-state", "ready");
    await expect(dialog.locator("[data-search-result-primary]").first()).toHaveAttribute(
      "href",
      appPath("/why-me"),
    );
  });
});
