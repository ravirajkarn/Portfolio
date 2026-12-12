import AxeBuilder from "@axe-core/playwright";
import { DEFAULT_THEME_ID, THEMES } from "../../src/features/theme/themes.ts";
import { appPath, expect, test } from "../fixtures/base.ts";

const DEFAULT_THEME = THEMES.find((theme) => theme.id === DEFAULT_THEME_ID)!;

test.describe("Header Preferences Menu (Mode, Theme, Language)", () => {
  test("keeps Search icon permanently visible and removes standalone header toggles across 360x800 and 1280x800", async ({
    page,
  }) => {
    for (const viewport of [
      { width: 360, height: 800 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(appPath("/"));

      const searchTrigger = page.locator("#site-search-trigger");
      const prefsTrigger = page.locator("#site-preferences-trigger");
      const prefsMenu = page.locator("#site-preferences-menu");

      await expect(searchTrigger).toBeVisible();
      await expect(prefsTrigger).toBeVisible();
      await expect(prefsMenu).toBeHidden();
      await expect(page.locator("[data-theme-toggle]")).toHaveCount(0);
      await expect(page.locator("[data-language-switcher]")).toHaveCount(0);

      const triggerBox = await prefsTrigger.boundingBox();
      expect(triggerBox?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(triggerBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
  });

  test("toggles Light/Dark, switches between default theme and Glacier, persists across reload & View Transitions, and closes on Escape / outside click", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(appPath("/"));

    const trigger = page.locator("#site-preferences-trigger");
    const menu = page.locator("#site-preferences-menu");
    const darkBtn = menu.locator('[data-mode-option="dark"]');
    const lightBtn = menu.locator('[data-mode-option="light"]');
    const defaultBtn = menu.locator(`[data-theme-option="${DEFAULT_THEME_ID}"]`);
    const glacierBtn = menu.locator('[data-theme-option="glacier"]');

    // Legacy stored theme-preset normalizes cleanly without breaking UI
    await page.evaluate(() => localStorage.setItem("theme-preset", "slate-indigo"));
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", DEFAULT_THEME_ID);

    await trigger.click();
    await expect(menu).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(defaultBtn).toHaveAttribute("aria-pressed", "true");
    await expect(glacierBtn).toHaveAttribute("aria-pressed", "false");

    // Switch to Glacier in Light mode
    await glacierBtn.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "glacier");
    await expect(glacierBtn).toHaveAttribute("aria-pressed", "true");
    await expect(defaultBtn).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#e8f3f7");

    // Switch to Dark mode with Glacier active -> persists in localStorage
    await darkBtn.click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(darkBtn).toHaveAttribute("aria-pressed", "true");
    await expect(lightBtn).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0d1c24");

    const stored = await page.evaluate(() => ({
      theme: localStorage.getItem("theme"),
      preset: localStorage.getItem("theme-preset"),
    }));
    expect(stored).toEqual({ theme: "dark", preset: "glacier" });

    // Escape closes menu & returns focus to trigger
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();

    // Persists across reload & Astro View Transitions
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "glacier");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0d1c24");

    await page
      .locator(`header nav a[href="${appPath("/projects")}"]`)
      .first()
      .click();
    await expect(page).toHaveURL(/\/projects\/?$/);
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "glacier");

    // Outside click closes open menu; switching back to Light & default theme updates theme-color cleanly
    await trigger.click();
    await expect(menu).toBeVisible();
    await lightBtn.click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#e8f3f7");

    await defaultBtn.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", DEFAULT_THEME_ID);
    await expect(defaultBtn).toHaveAttribute("aria-pressed", "true");
    await expect(glacierBtn).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      "content",
      DEFAULT_THEME.themeColorLight,
    );

    await page.locator("main h1").click();
    await expect(menu).toBeHidden();
  });

  for (const viewport of [
    { width: 360, height: 800 },
    { width: 1280, height: 800 },
  ]) {
    test(`switches EN <-> HI preserving route path and zero overflow at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(appPath("/about"));

      const trigger = page.locator("#site-preferences-trigger");
      const menu = page.locator("#site-preferences-menu");

      await trigger.click();
      await expect(menu).toBeVisible();
      for (const theme of THEMES) {
        await expect(menu.locator(`[data-theme-option="${theme.id}"]`)).toBeVisible();
      }
      const menuFitsViewport = await page.evaluate(() => {
        const el = document.getElementById("site-preferences-menu");
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        return (
          rect.left >= 0 &&
          rect.right <= window.innerWidth &&
          rect.bottom <= window.innerHeight &&
          document.documentElement.scrollWidth <= window.innerWidth
        );
      });
      expect(menuFitsViewport).toBe(true);

      await menu.locator('[data-mode-option="dark"]').click();
      await expect(page.locator("html")).toHaveClass(/dark/);

      // Switch to Hindi keeping /about route
      await menu.locator(`a[href="${appPath("/hi/about")}"]`).click();
      await expect(page).toHaveURL(/\/hi\/about\/?$/);
      await expect(menu).toBeHidden();
      await expect(page.locator("html")).toHaveAttribute("lang", "hi-IN");
      await expect(page.locator("html")).toHaveClass(/dark/);

      // Re-open in Hindi, verify active locale and zero overflow, then switch back to English
      await trigger.click();
      await expect(menu).toBeVisible();
      for (const theme of THEMES) {
        await expect(menu.locator(`[data-theme-option="${theme.id}"]`)).toBeVisible();
      }
      const hiMenuFitsViewport = await page.evaluate(() => {
        const el = document.getElementById("site-preferences-menu");
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        return (
          rect.left >= 0 &&
          rect.right <= window.innerWidth &&
          rect.bottom <= window.innerHeight &&
          document.documentElement.scrollWidth <= window.innerWidth
        );
      });
      expect(hiMenuFitsViewport).toBe(true);
      await expect(menu.locator(`a[href="${appPath("/hi/about")}"]`)).toHaveAttribute(
        "aria-current",
        "true",
      );

      await menu.locator('[data-mode-option="light"]').click();
      await menu.locator(`a[href="${appPath("/about")}"]`).click();
      await expect(page).toHaveURL(/\/about\/?$/);
      await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
    });

    test(`passes WCAG 2AA audit with Preferences Menu closed and open at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      const waitThemeSettle = () =>
        page.evaluate(async () => {
          await new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          );
          await new Promise((r) => setTimeout(r, 320));
        });

      await page.setViewportSize(viewport);
      await page.goto(appPath("/about"));

      const trigger = page.locator("#site-preferences-trigger");
      const menu = page.locator("#site-preferences-menu");

      // Closed state audit (light)
      await waitThemeSettle();
      expect(
        (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "best-practice"]).analyze())
          .violations,
      ).toEqual([]);

      // Open state audit (light & dark)
      await trigger.click();
      await expect(menu).toBeVisible();
      expect(
        (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "best-practice"]).analyze())
          .violations,
      ).toEqual([]);

      await menu.locator('[data-mode-option="dark"]').click();
      await expect(page.locator("html")).toHaveClass(/dark/);
      await waitThemeSettle();
      expect(
        (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "best-practice"]).analyze())
          .violations,
      ).toEqual([]);

      // Reset to light & verify Hindi route open menu audit cleanly via direct navigation
      await menu.locator('[data-mode-option="light"]').click();
      await waitThemeSettle();
      await page.goto(appPath("/hi/about"));
      await trigger.click();
      await expect(menu).toBeVisible();
      expect(
        (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "best-practice"]).analyze())
          .violations,
      ).toEqual([]);
    });
  }

  test("passes WCAG 2AA axe audit for Glacier with Preferences Menu open in Light & Dark modes", async ({
    page,
  }) => {
    const waitThemeSettle = () =>
      page.evaluate(async () => {
        await new Promise<void>((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        );
        await new Promise((r) => setTimeout(r, 320));
      });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(appPath("/about"));

    const trigger = page.locator("#site-preferences-trigger");
    const menu = page.locator("#site-preferences-menu");

    // Open menu and select Glacier in Light & Dark modes
    await trigger.click();
    await expect(menu).toBeVisible();
    await menu.locator('[data-theme-option="glacier"]').click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "glacier");
    await waitThemeSettle();
    expect(
      (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "best-practice"]).analyze())
        .violations,
    ).toEqual([]);

    await menu.locator('[data-mode-option="dark"]').click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await waitThemeSettle();
    expect(
      (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "best-practice"]).analyze())
        .violations,
    ).toEqual([]);
  });

  test("passes WCAG 2AA axe audit for Glacier Light & Dark modes on code-heavy Blog & Notes pages", async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(appPath("/"));

    for (const mode of ["light", "dark"] as const) {
      await page.evaluate((m) => {
        localStorage.setItem("theme-preset", "glacier");
        localStorage.setItem("theme", m);
      }, mode);

      await page.goto(appPath("/blog/working-with-ags"));
      await expect(page.locator("html")).toHaveAttribute("data-theme", "glacier");
      if (mode === "dark") {
        await expect(page.locator("html")).toHaveClass(/dark/);
      } else {
        await expect(page.locator("html")).not.toHaveClass(/dark/);
      }
      expect(
        (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations,
        `axe violations on /blog/working-with-ags (glacier ${mode})`,
      ).toEqual([]);

      await page.goto(appPath("/notes/cpp/cpp-index"));
      await expect(page.locator("html")).toHaveAttribute("data-theme", "glacier");
      expect(
        (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "best-practice"]).analyze())
          .violations,
        `axe violations on /notes/cpp/cpp-index (glacier ${mode})`,
      ).toEqual([]);
    }
  });

  for (const preset of [
    { id: "catppuccin-mocha", lightMeta: "#eff1f5", darkMeta: "#1e1e2e" },
    { id: "catppuccin-macchiato", lightMeta: "#eff1f5", darkMeta: "#24273a" },
    { id: "catppuccin-frappe", lightMeta: "#eff1f5", darkMeta: "#303446" },
    { id: "tokyo-night", lightMeta: "#e6e7ed", darkMeta: "#1a1b26" },
    { id: "tokyo-night-storm", lightMeta: "#e6e7ed", darkMeta: "#24283b" },
  ] as const) {
    test(`switches ${preset.id}, persists across reload & View Transitions, and passes WCAG 2AA audit in Light & Dark modes`, async ({
      page,
    }) => {
      test.slow();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(appPath("/about"));

      const trigger = page.locator("#site-preferences-trigger");
      const menu = page.locator("#site-preferences-menu");
      const themeBtn = menu.locator(`[data-theme-option="${preset.id}"]`);

      await trigger.click();
      await expect(menu).toBeVisible();
      await themeBtn.click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", preset.id);
      await expect(themeBtn).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
        "content",
        preset.lightMeta,
      );

      // Axe audit with menu open in Light mode
      expect(
        (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations,
        `axe violations on /about (${preset.id} light menu open)`,
      ).toEqual([]);

      // Switch to Dark mode, check meta theme-color, audit open menu, then verify persistence across reload & View Transition
      await menu.locator('[data-mode-option="dark"]').click();
      await expect(page.locator("html")).toHaveClass(/dark/);
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
        "content",
        preset.darkMeta,
      );
      await page.evaluate(
        () =>
          new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 320))),
          ),
      );
      expect(
        (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations,
        `axe violations on /about (${preset.id} dark menu open)`,
      ).toEqual([]);

      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();

      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", preset.id);
      await expect(page.locator("html")).toHaveClass(/dark/);
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
        "content",
        preset.darkMeta,
      );

      await page
        .locator(`header nav a[href="${appPath("/projects")}"]`)
        .first()
        .click();
      await expect(page).toHaveURL(/\/projects\/?$/);
      await expect(page.locator("html")).toHaveAttribute("data-theme", preset.id);
      await expect(page.locator("html")).toHaveClass(/dark/);

      // Code-heavy Notes route audit across Light & Dark (FOUC-free boot per mode)
      for (const mode of ["dark", "light"] as const) {
        await page.evaluate(
          ({ id, m }) => {
            localStorage.setItem("theme-preset", id);
            localStorage.setItem("theme", m);
          },
          { id: preset.id, m: mode },
        );
        await page.goto(appPath("/notes/cpp/cpp-index"));
        await expect(page.locator("html")).toHaveAttribute("data-theme", preset.id);
        expect(
          (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations,
          `axe violations on /notes/cpp/cpp-index (${preset.id} ${mode})`,
        ).toEqual([]);
      }
    });
  }
});
