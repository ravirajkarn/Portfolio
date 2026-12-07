import AxeBuilder from "@axe-core/playwright";
import { appPath, expect, test } from "../fixtures/base.ts";

const ROUTES = ["/", "/hi", "/about", "/projects"];

test.describe("Accessibility & semantic landmarks", () => {
  for (const route of ROUTES) {
    test(`passes semantic landmark checks and WCAG 2AA axe audit on ${route} (light & dark)`, async ({
      page,
    }) => {
      await page.goto(appPath(route));

      // Semantic HTML5 landmark invariants
      await expect(page.locator("header nav[aria-label]")).toHaveCount(1);
      expect(await page.locator("header nav ul li a").count()).toBeGreaterThan(0);
      await expect(page.locator("main#main-content")).toHaveCount(1);
      await expect(page.locator("footer")).toHaveCount(1);
      await expect(
        page.locator('div.navbar, navbar, div[role="button"], span[role="button"]'),
      ).toHaveCount(0);

      for (const mode of ["light", "dark"] as const) {
        await page.evaluate(async (m) => {
          document.documentElement.classList.toggle("dark", m === "dark");
          // Wait past global.css 180ms theme transition so computed colors settle before axe audit
          await new Promise((r) => setTimeout(r, 260));
        }, mode);

        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "best-practice"])
          .analyze();

        expect(
          results.violations,
          `axe violations on ${route} (${mode}): ${JSON.stringify(results.violations, null, 2)}`,
        ).toEqual([]);
      }
    });
  }

  test("passes WCAG 2AA axe audit with ParticleContentModal dialog open", async ({ page }) => {
    await page.goto(appPath("/about"));
    const hitPoint = await page.evaluate(async () => {
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const engine = (
          window as unknown as {
            __PARTICLES_ENGINE__?: {
              pixelRatio: number;
              setPaused: (v: boolean) => void;
              records: Array<{ index: number; payload?: unknown }>;
            };
          }
        ).__PARTICLES_ENGINE__;
        if (engine) {
          const k = (engine as unknown as { kernel: { x: Float32Array; y: Float32Array } }).kernel;
          const rec = engine.records.find((r) => {
            if (!r.payload) return false;
            const px = k.x[r.index] / engine.pixelRatio;
            const py = k.y[r.index] / engine.pixelRatio;
            return !document.elementFromPoint(px, py)?.closest("a, button, input, dialog");
          });
          if (rec) {
            engine.setPaused(true);
            return { x: k.x[rec.index] / engine.pixelRatio, y: k.y[rec.index] / engine.pixelRatio };
          }
        }
        await new Promise((r) => setTimeout(r, 50));
      }
      return null;
    });

    expect(hitPoint).not.toBeNull();
    await page.mouse.click(hitPoint!.x, hitPoint!.y);
    await expect(page.locator("#particle-content-dialog")).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "best-practice"])
      .analyze();

    expect(
      results.violations,
      `axe violations on open dialog: ${JSON.stringify(results.violations, null, 2)}`,
    ).toEqual([]);
  });
});
