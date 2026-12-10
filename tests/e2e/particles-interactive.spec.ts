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
  test("maintains zero duplicate canvases, fetches decks lazily on demand, and supports click-to-expand without blocking links", async ({
    page,
  }) => {
    const particleJsonRequests: string[] = [];
    page.on("request", (req) => {
      if (/\/particles\/.+\.json$/.test(req.url())) {
        particleJsonRequests.push(req.url());
      }
    });

    await page.goto(appPath("/"));
    await expect(page.locator("#particle-content-manifest")).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() =>
          Boolean((window as unknown as { __PARTICLES_ENGINE__?: unknown }).__PARTICLES_ENGINE__),
        ),
      )
      .toBe(true);
    // Zero-fetch boot: neither meta.json nor any shard is fetched before user interaction
    expect(particleJsonRequests).toEqual([]);

    // Navigate to reading routes (/notes, /projects/react-glass-greeter) and confirm ambient-only zero fetches
    for (const readingRoute of [
      "/notes",
      "/projects/react-glass-greeter",
      "/hi/projects/react-glass-greeter",
    ]) {
      await page.goto(appPath(readingRoute), { waitUntil: "networkidle" });
      await expect(page.locator("#particle-content-dialog")).toHaveAttribute(
        "data-particle-interaction",
        "ambient-only",
      );
      expect(particleJsonRequests).toEqual([]);
    }

    await page.goto(appPath("/about"));
    const canvas = page.locator("canvas.particles-js-canvas-el");
    await expect(canvas).toHaveCount(1);
    await expect(page.locator("#particle-content-manifest")).toHaveCount(0);

    const locateInteractivePoint = async (pauseEngine: boolean) =>
      page.evaluate(async (shouldPause) => {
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
              const el = document.elementFromPoint(px, py);
              return !el?.closest("a, button, input, dialog, article, .prose");
            });
            if (rec) {
              if (shouldPause) {
                engine.setPaused(true);
              }
              return {
                x: k.x[rec.index] / engine.pixelRatio,
                y: k.y[rec.index] / engine.pixelRatio,
              };
            }
          }
          await new Promise((r) => setTimeout(r, 50));
        }
        return null;
      }, pauseEngine);

    // Foreground links in header/main remain clickable without interception
    const projectsLink = page.locator(`header nav a[href='${appPath("/projects")}']`).first();
    await expect(projectsLink).toBeVisible();

    const isFinePointer = await page.evaluate(
      () => window.matchMedia("(hover: hover) and (pointer: fine)").matches,
    );
    let hoverTitle: string | null = null;
    if (isFinePointer) {
      // Hover over a moving particle (unpaused!) so lazy shard fetch + hover pill engage calmly
      const hoverPoint = await locateInteractivePoint(false);
      expect(hoverPoint).not.toBeNull();
      expect(particleJsonRequests).toEqual([]);
      await page.mouse.move(hoverPoint!.x, hoverPoint!.y);
      await page.waitForTimeout(80);
      await page.mouse.move(hoverPoint!.x + 1, hoverPoint!.y + 1);
      const pillTitle = page.locator("#particle-hover-pill [data-pill-title]");
      await expect(pillTitle).toBeVisible({ timeout: 5000 });
      hoverTitle = (await pillTitle.textContent())?.trim() ?? null;
    }

    // Click the interactive background particle directly (reuse hover coords while held, or locate fresh on touch)
    const clickPoint1 = hoverTitle
      ? await page.evaluate(() => {
          const engine = (
            window as unknown as {
              __PARTICLES_ENGINE__?: {
                pixelRatio: number;
                hoveredRecordIndex: number | null;
                kernel: { x: Float32Array; y: Float32Array };
              };
            }
          ).__PARTICLES_ENGINE__;
          if (!engine || engine.hoveredRecordIndex === null) return null;
          const idx = engine.hoveredRecordIndex;
          return {
            x: engine.kernel.x[idx] / engine.pixelRatio,
            y: engine.kernel.y[idx] / engine.pixelRatio,
          };
        })
      : await locateInteractivePoint(true);

    const target1 = clickPoint1 ?? (await locateInteractivePoint(true));
    expect(target1).not.toBeNull();
    await page.mouse.click(target1!.x, target1!.y);
    const dialog = page.locator("#particle-content-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("#particle-dialog-link")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("#particle-dialog-title")).not.toBeEmpty();
    if (hoverTitle) {
      await expect(page.locator("#particle-dialog-title")).toHaveText(hoverTitle);
    }
    expect(particleJsonRequests.some((u) => u.endsWith("/particles/en/meta.json"))).toBe(true);
    expect(particleJsonRequests.some((u) => /\/particles\/en\/[a-z]+\/\d+\.json$/.test(u))).toBe(
      true,
    );

    // Close via Escape
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    // Re-open on live coordinate and close via >= 44x44px close button
    const target2 = await locateInteractivePoint(true);
    expect(target2).not.toBeNull();
    await page.mouse.click(target2!.x, target2!.y);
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
    const target3 = await locateInteractivePoint(true);
    expect(target3).not.toBeNull();
    await page.mouse.click(target3!.x, target3!.y);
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

  test("holds landing portrait, morphs to domain colors, lazily opens modal on click, persists across navigation without double-burst, and replays", async ({
    page,
  }) => {
    const particleJsonRequests: string[] = [];
    page.on("request", (req) => {
      if (/\/particles\/.+\.json$/.test(req.url())) {
        particleJsonRequests.push(req.url());
      }
    });

    await page.goto(appPath("/?portraitHoldMs=300"));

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

    // Portrait particles should settle & morph onto canonical hex session domain colors
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const engine = (
              window as unknown as {
                __PARTICLES_ENGINE__?: {
                  records: Array<{
                    groupId?: string;
                    preserveColor?: boolean;
                    morphToDomainColor?: boolean;
                    revealAt?: number;
                    fillStyleStr: string;
                  }>;
                };
              }
            ).__PARTICLES_ENGINE__;
            if (!engine) return false;
            const portraitRecs = engine.records.filter((r) => r.groupId === "landing-portrait");
            if (portraitRecs.length === 0) return false;
            return portraitRecs.every(
              (r) =>
                r.revealAt === undefined &&
                !r.morphToDomainColor &&
                r.preserveColor === false &&
                /^#[0-9a-f]{6}$/i.test(r.fillStyleStr),
            );
          }),
        { timeout: 6000 },
      )
      .toBe(true);

    const emittedCount = await page.evaluate(() => {
      const engine = (
        window as unknown as {
          __PARTICLES_ENGINE__?: { records: Array<{ groupId?: string }> };
        }
      ).__PARTICLES_ENGINE__;
      return engine?.records.filter((r) => r.groupId === "landing-portrait").length ?? 0;
    });
    expect(emittedCount).toBeGreaterThan(0);

    // Zero shard fetches happened during disintegration before clicking a portrait particle
    expect(particleJsonRequests).toEqual([]);

    // Click a scattered landing-portrait particle -> lazily fetches shard & opens modal dialog
    const portraitPoint = await page.evaluate(() => {
      const engine = (
        window as unknown as {
          __PARTICLES_ENGINE__?: {
            pixelRatio: number;
            setPaused: (v: boolean) => void;
            kernel: { x: Float32Array; y: Float32Array };
            records: Array<{ index: number; groupId?: string; interactive?: boolean }>;
          };
        }
      ).__PARTICLES_ENGINE__;
      if (!engine) return null;
      const rec = engine.records.find((r) => {
        if (r.groupId !== "landing-portrait" || !r.interactive) return false;
        const px = engine.kernel.x[r.index] / engine.pixelRatio;
        const py = engine.kernel.y[r.index] / engine.pixelRatio;
        if (px < 8 || py < 8 || px > window.innerWidth - 8 || py > window.innerHeight - 8) {
          return false;
        }
        const el = document.elementFromPoint(px, py);
        return (
          Boolean(el) &&
          !el!.closest(
            "a, button, input, textarea, select, summary, label, article, .prose, pre, code, [contenteditable], [role='button'], dialog, [data-no-particle-magnet]",
          )
        );
      });
      if (!rec) return null;
      engine.setPaused(true);
      return {
        x: engine.kernel.x[rec.index] / engine.pixelRatio,
        y: engine.kernel.y[rec.index] / engine.pixelRatio,
      };
    });
    expect(portraitPoint).not.toBeNull();
    await page.mouse.click(portraitPoint!.x, portraitPoint!.y);

    const dialog = page.locator("#particle-content-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("#particle-dialog-link")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("#particle-dialog-title")).not.toBeEmpty();
    expect(particleJsonRequests.some((u) => /\/particles\/en\/[a-z]+\/\d+\.json$/.test(u))).toBe(
      true,
    );
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    // Navigate to /about and back to / -> portrait stays permanently dissolved with zero double-burst
    await page
      .locator(`header nav a[href='${appPath("/about")}']`)
      .first()
      .click();
    await expect(page).toHaveURL(/\/about\/?$/);
    await expect(page.locator("canvas.particles-js-canvas-el")).toHaveCount(1);

    await page.goBack();
    await expect(page).toHaveURL(/\/Portfolio\/\?portraitHoldMs=300/);
    await expect(page.locator("canvas.particles-js-canvas-el")).toHaveCount(1);
    await expect(portraitFigure).toHaveAttribute("data-portrait-state", "disintegrated");
    await expect(portraitImg).toHaveClass(/opacity-0/);
    await expect(replayBtn).toBeVisible();

    // Wait beyond hold window to confirm no second burst replaces existing portrait particles
    await page.waitForTimeout(500);
    const countAfterReturn = await page.evaluate(() => {
      const engine = (
        window as unknown as {
          __PARTICLES_ENGINE__?: { records: Array<{ groupId?: string }> };
        }
      ).__PARTICLES_ENGINE__;
      return engine?.records.filter((r) => r.groupId === "landing-portrait").length ?? 0;
    });
    expect(countAfterReturn).toBe(emittedCount);

    // Click Replay -> removes landing-portrait group and restores portrait for a clean countdown
    await replayBtn.click();
    await expect(portraitFigure).toHaveAttribute("data-portrait-state", "holding");
    await expect(portraitImg).not.toHaveClass(/opacity-0/);
    await expect(replayBtn).toBeHidden();
    const countOnReplay = await page.evaluate(() => {
      const engine = (
        window as unknown as {
          __PARTICLES_ENGINE__?: { records: Array<{ groupId?: string }> };
        }
      ).__PARTICLES_ENGINE__;
      return engine?.records.filter((r) => r.groupId === "landing-portrait").length ?? 0;
    });
    expect(countOnReplay).toBe(0);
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
