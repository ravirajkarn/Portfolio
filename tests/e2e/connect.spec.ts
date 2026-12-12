import AxeBuilder from "@axe-core/playwright";
import { appPath, expect, test } from "../fixtures/base.ts";

const WEB3FORMS_URL = "https://api.web3forms.com/submit";

test.describe("Connect page & Web3Forms progressive contact form", () => {
  test("renders calm channels, JSON-LD, zero particle shard fetches, and passes Copy Email & ?status=sent", async ({
    page,
    context,
    browserName,
  }) => {
    if (browserName === "chromium") {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    }

    const particleJsonRequests: string[] = [];
    page.on("request", (req) => {
      if (/\/particles\/.+\.json$/.test(req.url())) {
        particleJsonRequests.push(req.url());
      }
    });

    await page.goto(appPath("/connect"), { waitUntil: "networkidle" });
    expect(particleJsonRequests).toEqual([]);
    await expect(page.locator("#particle-content-dialog")).toHaveAttribute(
      "data-particle-interaction",
      "ambient-only",
    );

    // Single H1 and direct channels
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('a[href="mailto:ravirajkarn21@gmail.com"]')).toBeVisible();
    await expect(page.locator('a[href="https://github.com/ravirajkarn"]')).toBeVisible();
    await expect(page.locator('a[href="https://www.linkedin.com/in/ravirajkarn"]')).toBeVisible();
    await expect(page.locator('a[href="https://www.instagram.com/_mitsu2_/"]')).toBeVisible();
    await expect(page.locator('a[href="https://ko-fi.com/ravirajkarn"]')).toBeVisible();
    await expect(page.locator("main")).toContainText("Kolkata, India");
    await expect(page.locator("main")).toContainText("IST (UTC+5:30)");

    // ContactPage + BreadcrumbList JSON-LD
    const jsonLdRaw = await page
      .locator('head script[type="application/ld+json"]')
      .first()
      .textContent();
    expect(jsonLdRaw).toBeTruthy();
    const parsedLd = JSON.parse(jsonLdRaw!) as { "@graph": Array<Record<string, unknown>> };
    expect(parsedLd["@graph"].some((node) => node["@type"] === "ContactPage")).toBe(true);
    expect(parsedLd["@graph"].some((node) => node["@type"] === "BreadcrumbList")).toBe(true);

    // Copy Email updates live region status cleanly
    await page.locator("#connect-copy-email").click();
    await expect(page.locator("#connect-copy-status")).not.toBeEmpty();

    // ?status=sent renders banner and cleans URL query parameter
    await page.goto(`${appPath("/connect")}?status=sent`);
    await expect(page.locator("#connect-form-status")).toBeVisible();
    await expect(page.locator("#connect-form-status")).toContainText("message was received");
    await expect(page).toHaveURL(/\/Portfolio\/connect\/?$/);
  });

  test("enforces dwell-time, handles unconfigured fallback, submits cleanly via mocked Web3Forms, handles errors, and blocks honeypot", async ({
    page,
  }) => {
    let web3FormsCalls = 0;
    const postedBodies: Array<Record<string, unknown>> = [];
    let shouldFailNext = false;

    await page.route(WEB3FORMS_URL, async (route) => {
      web3FormsCalls++;
      postedBodies.push(route.request().postDataJSON() as Record<string, unknown>);
      if (shouldFailNext) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Upstream error" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Sent" }),
      });
    });

    await page.goto(appPath("/connect"));

    const form = page.locator("#connect-form");
    const statusBox = page.locator("#connect-form-status");

    await page.locator("#connect-name").fill("Jane Doe");
    await page.locator("#connect-email").fill("jane@example.com");
    await page.locator("#connect-subject").fill("Architecture Collaboration");
    await page
      .locator("#connect-message")
      .fill("Hello Sumit, reaching out to collaborate on an Astro and WebAssembly project.");

    // 1. Fast bot submission (< 2500ms) rejected deterministically
    await form.evaluate((el) => {
      el.dataset.mountedAt = String(Date.now());
    });
    await page.locator("#connect-submit-btn").click();
    await expect(statusBox).toBeVisible();
    await expect(statusBox).toContainText("review your message");
    expect(web3FormsCalls).toBe(0);

    // Move mountedAt past dwell window deterministically
    await form.evaluate((el) => {
      el.dataset.mountedAt = String(Date.now() - 5000);
    });

    // 2. Unconfigured access_key falls back gracefully without calling API
    await form.evaluate((el) => {
      const keyInput = el.querySelector('input[name="access_key"]') as HTMLInputElement;
      keyInput.value = "";
    });
    await page.locator("#connect-submit-btn").click();
    await expect(statusBox).toContainText("not configured");
    await expect(statusBox).toContainText("ravirajkarn21@gmail.com");
    expect(web3FormsCalls).toBe(0);

    // 3. Configured key submits JSON payload and resets fields
    await form.evaluate((el) => {
      const keyInput = el.querySelector('input[name="access_key"]') as HTMLInputElement;
      keyInput.value = "test-web3forms-key";
    });
    await page.locator("#connect-submit-btn").click();
    await expect(statusBox).toContainText("message has been sent");
    expect(web3FormsCalls).toBe(1);
    expect(postedBodies[0]?.subject).toBe("[Portfolio] Architecture Collaboration");
    expect(postedBodies[0]?.from_name).toBe("Jane Doe");
    await expect(page.locator("#connect-name")).toHaveValue("");

    // 4. API failure surfaces fallback guidance
    shouldFailNext = true;
    await page.locator("#connect-name").fill("Jane Doe");
    await page.locator("#connect-email").fill("jane@example.com");
    await page.locator("#connect-subject").fill("Retry Inquiry");
    await page.locator("#connect-message").fill("Testing error fallback messaging cleanly.");
    await page.locator("#connect-submit-btn").click();
    await expect(statusBox).toContainText("Unable to send");
    await expect(statusBox).toContainText("ravirajkarn21@gmail.com");
    expect(web3FormsCalls).toBe(2);

    // 5. Honeypot checked -> silent calm success without calling Web3Forms
    await form.evaluate((el) => {
      const botInput = el.querySelector('input[name="botcheck"]') as HTMLInputElement;
      botInput.checked = true;
    });
    await page.locator("#connect-submit-btn").click();
    await expect(statusBox).toContainText("message has been sent");
    expect(web3FormsCalls).toBe(2);
  });

  test("has zero overflow at 360px/1280px across /connect and /hi/connect and 0 axe violations in light/dark", async ({
    page,
  }) => {
    for (const route of ["/connect", "/hi/connect"]) {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(appPath(route));

      const overflowMobile = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflowMobile, `Mobile overflow on ${route}`).toBe(false);

      await page.setViewportSize({ width: 1280, height: 800 });
      const overflowDesktop = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflowDesktop, `Desktop overflow on ${route}`).toBe(false);

      for (const mode of ["light", "dark"] as const) {
        await page.evaluate(async (m) => {
          document.documentElement.classList.toggle("dark", m === "dark");
          await new Promise((r) => setTimeout(r, 260));
        }, mode);

        const axe = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "best-practice"])
          .analyze();
        expect(axe.violations, `Axe violations on ${route} (${mode})`).toEqual([]);
      }
    }
  });
});

test.describe("Connect page with JavaScript disabled", () => {
  test.use({ javaScriptEnabled: false });

  test("renders native Web3Forms POST form and direct channels cleanly", async ({ page }) => {
    await page.goto(appPath("/connect"));
    const form = page.locator("#connect-form");
    await expect(form).toHaveAttribute("action", WEB3FORMS_URL);
    await expect(form).toHaveAttribute("method", /POST/i);
    await expect(page.locator('a[href="mailto:ravirajkarn21@gmail.com"]')).toBeVisible();
    await expect(page.locator('a[href="https://github.com/ravirajkarn"]')).toBeVisible();
    await expect(page.locator('a[href="https://www.linkedin.com/in/ravirajkarn"]')).toBeVisible();
    await expect(page.locator('a[href="https://www.instagram.com/_mitsu2_/"]')).toBeVisible();
    await expect(page.locator('a[href="https://ko-fi.com/ravirajkarn"]')).toBeVisible();
  });
});
