import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: ["e2e/**/*.spec.ts", "a11y/**/*.spec.ts"],
  outputDir: "./logs/playwright/artifacts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [
    [process.env.CI ? "github" : "list"],
    ["html", { outputFolder: "./logs/playwright/report", open: "never" }],
    ["json", { outputFile: "./logs/playwright/results.json" }],
  ],
  use: {
    baseURL: "http://127.0.0.1:4322",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "vp exec astro preview --ignore-lock --host 127.0.0.1 --port 4322",
    url: "http://127.0.0.1:4322/Portfolio/",
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"], viewport: { width: 360, height: 800 } },
    },
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
    {
      name: "desktop-firefox",
      use: { ...devices["Desktop Firefox"], viewport: { width: 1280, height: 800 } },
      testMatch: ["e2e/**/*.spec.ts"],
    },
  ],
});
