import { appPath, expect, test } from "../fixtures/base.ts";
import type { Page } from "@playwright/test";

async function expectParticlesMoving(page: Page) {
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const engine = (
            window as unknown as {
              __PARTICLES_ENGINE__?: { kernel: { x: Float32Array; y: Float32Array } };
            }
          ).__PARTICLES_ENGINE__;
          if (!engine) return false;
          const startX = engine.kernel.x[0];
          const startY = engine.kernel.y[0];
          await new Promise((r) => setTimeout(r, 150));
          return engine.kernel.x[0] !== startX || engine.kernel.y[0] !== startY;
        }),
      { timeout: 3000 },
    )
    .toBe(true);
}

test.describe("Site-wide interactive particles & landing portrait disintegration", () => {
  test("maintains zero duplicate canvases and supports all-pages click-to-expand without blocking links", async ({
    page,
  }) => {
    await page.goto(appPath("/about"));
    const canvas = page.locator("canvas.particles-js-canvas-el");
    await expect(canvas).toHaveCount(1);

    // Wait for global-content particles to be seeded on /about and pause briefly to locate a payload particle
    const hitPoint = await page.evaluate(async () => {
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const engine = (
          window as unknown as {
            __PARTICLES_ENGINE__?: {
              pixelRatio: number;
              setPaused: (v: boolean) => void;
              records: Array<{ index: number; payload?: unknown }>;
              kernel?: never;
            };
          }
        ).__PARTICLES_ENGINE__;
        if (engine) {
          const k = (engine as unknown as { kernel: { x: Float32Array; y: Float32Array } }).kernel;
          const rec = engine.records.find((r) => {
            if (!r.payload) return false;
            const px = k.x[r.index] / engine.pixelRatio;
            const py = k.y[r.index] / engine.pixelRatio;
            const el = document.elementFromPoint(px, py);
            return !el?.closest("a, button, input, dialog");
          });
          if (rec) {
            // Pause briefly so the moving particle stays at the sampled coordinate for the real mouse click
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

    // Foreground links in header/main remain clickable without interception
    const projectsLink = page.locator(`header nav a[href='${appPath("/projects")}']`).first();
    await expect(projectsLink).toBeVisible();

    // Click the interactive background particle directly to open <dialog>
    await page.mouse.click(hitPoint!.x, hitPoint!.y);
    const dialog = page.locator("#particle-content-dialog");
    await expect(dialog).toBeVisible();
    await expect(page.locator("#particle-dialog-title")).not.toBeEmpty();

    // Close via Escape
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    // Re-open and close via >= 44x44px close button
    await page.evaluate(() => {
      const engine = (
        window as unknown as { __PARTICLES_ENGINE__?: { setPaused: (v: boolean) => void } }
      ).__PARTICLES_ENGINE__;
      engine?.setPaused(true);
    });
    await page.mouse.click(hitPoint!.x, hitPoint!.y);
    await expect(dialog).toBeVisible();
    const closeBtn = dialog.locator("[data-particle-dialog-close]");
    await expect
      .poll(async () => (await closeBtn.boundingBox())?.width ?? 0, { timeout: 2000 })
      .toBeGreaterThanOrEqual(44);
    await expect
      .poll(async () => (await closeBtn.boundingBox())?.height ?? 0, { timeout: 2000 })
      .toBeGreaterThanOrEqual(44);
    await closeBtn.click();
    await expect(dialog).toBeHidden();

    // Re-open, click the modal navigation link, and verify particles resume moving on the new page
    await page.evaluate(() => {
      const engine = (
        window as unknown as { __PARTICLES_ENGINE__?: { setPaused: (v: boolean) => void } }
      ).__PARTICLES_ENGINE__;
      engine?.setPaused(true);
    });
    await page.mouse.click(hitPoint!.x, hitPoint!.y);
    await expect(dialog).toBeVisible();
    const modalLink = dialog.locator("#particle-dialog-link");
    await expect(modalLink).toBeVisible();
    await modalLink.click();
    await expect(page.locator("canvas.particles-js-canvas-el")).toHaveCount(1);
    await expectParticlesMoving(page);

    // Navigate via header link to a different route and ensure canvas remains singular and particles keep moving
    const nextHref = page.url().endsWith("/projects") ? "/blog" : "/projects";
    const nextNavLink = page.locator(`header nav a[href='${appPath(nextHref)}']`).first();
    await nextNavLink.click();
    await expect(page).toHaveURL(new RegExp(`${nextHref}/?$`));
    await expect(page.locator("canvas.particles-js-canvas-el")).toHaveCount(1);
    await expectParticlesMoving(page);
  });

  test("holds landing portrait, disintegrates into existing canvas, persists across navigation, and replays", async ({
    page,
  }) => {
    await page.goto(appPath("/?portraitHoldMs=800"));

    const portraitFigure = page.locator("[data-landing-portrait]");
    const portraitImg = page.locator("[data-portrait-img]");
    const replayBtn = page.locator("[data-portrait-replay]");

    await expect(portraitFigure).toBeVisible();
    await expect(portraitImg).toHaveCSS("opacity", "1");
    await expect(page.locator("canvas.particles-js-canvas-el")).toHaveCount(1);

    // Wait for disintegration after the short test hold window
    await expect(portraitFigure).toHaveAttribute("data-portrait-state", "disintegrated", {
      timeout: 6000,
    });
    await expect(portraitImg).toHaveClass(/opacity-0/);
    await expect(replayBtn).toBeVisible();
    await expect(page.locator("canvas.particles-js-canvas-el")).toHaveCount(1);

    // Navigate to /projects and verify persisted single canvas stays active
    await page
      .locator(`header nav a[href='${appPath("/projects")}']`)
      .first()
      .click();
    await expect(page).toHaveURL(/\/projects\/?$/);
    await expect(page.locator("canvas.particles-js-canvas-el")).toHaveCount(1);

    // Navigate back to / via browser history (keeps ?portraitHoldMs=800) and test Replay
    await page.goBack();
    await expect(page).toHaveURL(/\/Portfolio\/\?portraitHoldMs=800/);
    await expect(page.locator("canvas.particles-js-canvas-el")).toHaveCount(1);
    await portraitFigure.scrollIntoViewIfNeeded();
    await expect(replayBtn).toBeVisible({ timeout: 6000 });
    await replayBtn.click();
    await expect(portraitFigure).toHaveAttribute("data-portrait-state", "holding");
    await expect(portraitImg).not.toHaveClass(/opacity-0/);
  });

  test("has zero horizontal overflow at 360px across English and Hindi landing pages", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    for (const path of [appPath("/"), appPath("/hi"), appPath("/about")]) {
      await page.goto(path, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Horizontal overflow detected on ${path}`).toBe(false);
    }
  });
});

test.describe("Progressive enhancement & reduced motion fallbacks", () => {
  test.use({ javaScriptEnabled: false });

  test("keeps landing portrait statically visible and navigation functional with JS disabled", async ({
    page,
  }) => {
    await page.goto(appPath("/"));
    const portraitImg = page.locator("[data-portrait-img]");
    await expect(portraitImg).toBeVisible();
    await expect(portraitImg).toHaveCSS("opacity", "1");

    await page
      .locator(`header nav a[href='${appPath("/about")}']`)
      .first()
      .click();
    await expect(page).toHaveURL(/\/about\/?$/);
  });
});

test.describe("Reduced motion compliance", () => {
  test.use({ reducedMotion: "reduce" });

  test("skips portrait disintegration and keeps static state under prefers-reduced-motion", async ({
    page,
  }) => {
    await page.goto(appPath("/"));
    const portraitFigure = page.locator("[data-landing-portrait]");
    const portraitImg = page.locator("[data-portrait-img]");
    await expect(portraitFigure).toHaveAttribute("data-portrait-state", "static", {
      timeout: 5000,
    });
    await expect(portraitImg).toHaveCSS("opacity", "1");
    await expect(page.locator("[data-portrait-replay]")).toBeHidden();
  });
});
