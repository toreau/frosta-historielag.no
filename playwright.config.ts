import { defineConfig } from "@playwright/test";

// CI builds once and sets PW_SKIP_BUILD=1 so the suite reuses dist/.
const build = process.env.PW_SKIP_BUILD ? "" : "npm run build && ";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 4 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: "http://localhost:4321",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    locale: "nb-NO",
    timezoneId: "Europe/Oslo",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { browserName: "chromium", viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile-chromium",
      use: { browserName: "chromium", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
      testIgnore: [/admin\.spec\.ts/, /crawl\.spec\.ts/],
    },
    {
      // Dark mode follows the OS: check contrast in both colour schemes.
      name: "desktop-chromium-dark",
      use: { browserName: "chromium", viewport: { width: 1440, height: 900 }, colorScheme: "dark" },
      testMatch: /a11y\.spec\.ts/,
    },
  ],
  webServer: {
    // serve-dist.mjs applies _headers/_redirects like Cloudflare Pages —
    // astro preview omits them and wrangler/workerd crashes under CI load.
    command: `${build}node scripts/serve-dist.mjs --port 4321`,
    url: "http://localhost:4321",
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
