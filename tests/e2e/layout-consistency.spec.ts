import AxeBuilder from "@axe-core/playwright";
import { appPath, expect, test } from "../fixtures/base.ts";

const ALL_LAYOUT_ROUTES = [
  "/",
  "/why-me",
  "/about",
  "/connect",
  "/projects",
  "/blog",
  "/notes",
  "/blog/working-with-ags",
  "/notes/cpp/cpp-index",
  "/projects/react-glass-greeter",
] as const;

const FRAMED_SIBLING_ROUTES = [
  "/why-me",
  "/about",
  "/connect",
  "/projects",
  "/blog",
  "/notes",
] as const;

const HI_CORE_ROUTES = [
  "/hi",
  "/hi/why-me",
  "/hi/about",
  "/hi/connect",
  "/hi/projects",
  "/hi/blog",
  "/hi/notes",
] as const;

async function readShellGeometry(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const nav = document.querySelector("header nav");
    const main = document.querySelector("main#main-content");
    const footerInner = document.querySelector("footer > div");
    const h1 = document.querySelector("main h1");

    const boxMetrics = (el: Element | null) => {
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const styles = getComputedStyle(el);
      const padLeft = parseFloat(styles.paddingLeft) || 0;
      return {
        outerLeft: rect.left,
        outerWidth: rect.width,
        innerLeft: rect.left + padLeft,
      };
    };

    const navItemsOverflow = nav ? nav.scrollWidth > nav.clientWidth + 1 : true;
    const navRect = nav?.getBoundingClientRect();
    const clippedControls = nav
      ? Array.from(nav.querySelectorAll("a, button, summary"))
          .filter((el) => el.getClientRects().length > 0)
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return navRect ? r.right > navRect.right + 1 || r.left < navRect.left - 1 : false;
          }).length
      : -1;

    return {
      header: boxMetrics(nav),
      main: boxMetrics(main),
      footer: boxMetrics(footerInner),
      h1Top: h1 ? h1.getBoundingClientRect().top : null,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      navItemsOverflow,
      clippedControls,
    };
  });
}

test.describe("Unified 90rem (1440px) layout consistency across EN & HI", () => {
  for (const viewport of [
    { width: 1600, height: 900 },
    { width: 1280, height: 800 },
    { width: 360, height: 800 },
  ]) {
    test(`aligns header, main, and footer shell (${viewport.width}x${viewport.height}) and keeps h1 baseline steady`, async ({
      page,
    }) => {
      test.slow();
      await page.setViewportSize(viewport);
      const siblingH1Tops: number[] = [];

      for (const route of ALL_LAYOUT_ROUTES) {
        await page.goto(appPath(route));
        const geom = await readShellGeometry(page);

        expect(
          geom.scrollWidth,
          `Horizontal overflow on ${route} (${viewport.width}px)`,
        ).toBeLessThanOrEqual(geom.clientWidth);
        expect(geom.navItemsOverflow, `Header overflow on ${route} (${viewport.width}px)`).toBe(
          false,
        );
        expect(geom.clippedControls, `Clipped controls on ${route} (${viewport.width}px)`).toBe(0);
        expect(geom.header).not.toBeNull();
        expect(geom.main).not.toBeNull();
        expect(geom.footer).not.toBeNull();

        expect(Math.abs(geom.main!.innerLeft - geom.header!.innerLeft)).toBeLessThanOrEqual(2);
        expect(Math.abs(geom.footer!.innerLeft - geom.header!.innerLeft)).toBeLessThanOrEqual(2);
        expect(Math.abs(geom.main!.outerWidth - geom.header!.outerWidth)).toBeLessThanOrEqual(2);
        expect(Math.abs(geom.footer!.outerWidth - geom.header!.outerWidth)).toBeLessThanOrEqual(2);

        if (viewport.width === 1600) {
          expect(
            Math.abs(geom.main!.outerWidth - 1440),
            `Expected 1440px (90rem) shell width on ${route}, got ${geom.main!.outerWidth}`,
          ).toBeLessThanOrEqual(2);
        }

        if ((FRAMED_SIBLING_ROUTES as readonly string[]).includes(route)) {
          expect(geom.h1Top).not.toBeNull();
          siblingH1Tops.push(geom.h1Top!);
        }
      }

      const h1Spread = Math.max(...siblingH1Tops) - Math.min(...siblingH1Tops);
      expect(
        h1Spread,
        `Framed sibling h1 y-coordinate variance (${h1Spread}px) at ${viewport.width}px`,
      ).toBeLessThanOrEqual(4);
    });
  }

  test("preserves 90rem shell alignment and steady h1 baseline across Astro View Transitions", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(appPath("/about"));
    const baseline = await readShellGeometry(page);

    for (const slug of ["why-me", "projects", "blog", "notes", "connect"]) {
      const waitPageLoad = page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            document.addEventListener("astro:page-load", () => resolve(), { once: true });
          }),
      );
      await page
        .locator(`header nav a[href="${appPath(`/${slug}`)}"]`)
        .first()
        .click();
      await waitPageLoad;
      await expect(page).toHaveURL(new RegExp(`/${slug}/?$`));
      await expect(page.locator("main h1")).toBeVisible();

      const afterNav = await readShellGeometry(page);
      expect(Math.abs(afterNav.main!.innerLeft - baseline.main!.innerLeft)).toBeLessThanOrEqual(2);
      expect(Math.abs(afterNav.main!.outerWidth - 1440)).toBeLessThanOrEqual(2);
      expect(Math.abs(afterNav.header!.innerLeft - afterNav.main!.innerLeft)).toBeLessThanOrEqual(
        2,
      );
      expect(Math.abs(afterNav.h1Top! - baseline.h1Top!)).toBeLessThanOrEqual(4);
    }
  });

  test("aligns Hindi routes to 90rem at 1600x900 and fits navbar cleanly at 360x800", async ({
    page,
  }) => {
    for (const route of HI_CORE_ROUTES) {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(appPath(route));
      const mobileGeom = await readShellGeometry(page);
      expect(mobileGeom.scrollWidth, `360px overflow on ${route}`).toBeLessThanOrEqual(
        mobileGeom.clientWidth,
      );
      expect(mobileGeom.navItemsOverflow, `360px header overflow on ${route}`).toBe(false);
      expect(mobileGeom.clippedControls, `360px clipped controls on ${route}`).toBe(0);
      expect(
        Math.abs(mobileGeom.main!.innerLeft - mobileGeom.header!.innerLeft),
      ).toBeLessThanOrEqual(2);

      await page.setViewportSize({ width: 1600, height: 900 });
      const wideGeom = await readShellGeometry(page);
      expect(wideGeom.scrollWidth, `1600px overflow on ${route}`).toBeLessThanOrEqual(
        wideGeom.clientWidth,
      );
      expect(Math.abs(wideGeom.main!.outerWidth - 1440)).toBeLessThanOrEqual(2);
      expect(Math.abs(wideGeom.main!.innerLeft - wideGeom.header!.innerLeft)).toBeLessThanOrEqual(
        2,
      );
      expect(Math.abs(wideGeom.footer!.innerLeft - wideGeom.header!.innerLeft)).toBeLessThanOrEqual(
        2,
      );
    }
  });

  for (const route of ["/hi", "/hi/blog", "/blog", "/projects/react-glass-greeter"]) {
    test(`passes WCAG 2AA audit on ${route} (light & dark)`, async ({ page }) => {
      await page.setViewportSize({ width: 1600, height: 900 });
      await page.goto(appPath(route));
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

  for (const mode of ["light", "dark"] as const) {
    test(`passes WCAG 2AA audit on /hi/notes (${mode})`, async ({ page }) => {
      test.slow();
      await page.setViewportSize({ width: 1600, height: 900 });
      await page.goto(appPath("/hi/notes"));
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
      expect(axe.violations, `Axe violations on /hi/notes (${mode})`).toEqual([]);
    });
  }
});
