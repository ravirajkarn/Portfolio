import AxeBuilder from "@axe-core/playwright";
import { appPath, expect, test } from "../fixtures/base.ts";

const NOTE_ROUTES = ["/notes", "/hi/notes", "/notes/cpp/cpp-index"];

test.describe("Notes accessibility & semantic landmarks", () => {
  for (const route of NOTE_ROUTES) {
    test(`passes semantic landmark checks and WCAG 2AA axe audit on ${route}`, async ({ page }) => {
      test.slow();
      await page.goto(appPath(route));
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("main#main-content")).toHaveCount(1);
      await expect(page.locator("footer")).toHaveCount(1);

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "best-practice"])
        .analyze();

      expect(
        results.violations,
        `axe violations on ${route}: ${JSON.stringify(results.violations, null, 2)}`,
      ).toEqual([]);
    });
  }
});
