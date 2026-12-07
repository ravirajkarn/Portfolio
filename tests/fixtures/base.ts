import { test as base, expect } from "@playwright/test";

export const APP_BASE_PATH = "/Portfolio";

export function appPath(route: string): string {
  if (!route || route === "/") return `${APP_BASE_PATH}/`;
  const clean = route.startsWith("/") ? route : `/${route}`;
  return clean.startsWith(`${APP_BASE_PATH}/`) || clean === APP_BASE_PATH
    ? clean
    : `${APP_BASE_PATH}${clean}`;
}

export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    await use(page);

    if (errors.length > 0) {
      await testInfo.attach("browser-errors.txt", {
        body: errors.join("\n"),
        contentType: "text/plain",
      });
    }
    expect(errors, `Unexpected browser errors:\n${errors.join("\n")}`).toEqual([]);
  },
});

export { expect };
