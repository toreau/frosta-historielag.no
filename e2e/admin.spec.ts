import { expect, test } from "@playwright/test";
import { collectConsoleErrors, collectFailedRequests } from "./utils";

test.describe("admin panel (Sveltia CMS)", () => {
  test("CSP is delivered via meta tag, not response headers", async ({ page }) => {
    // Cloudflare merges duplicate _headers rules and browsers AND multiple
    // CSPs, so the relaxed admin policy must come from the document itself.
    const res = await page.request.get("/admin/");
    expect(res.headers()["content-security-policy"]).toBeUndefined();
    await page.goto("/admin/");
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
    expect(csp).toMatch(/connect-src [^;]*https:\/\/api\.github\.com/);
    expect(csp).toMatch(/script-src (?![^;]*unsafe-)[^;]*;/);
  });

  test("serves the generated configuration", async ({ request }) => {
    const res = await request.get("/admin/config.json");
    expect(res.status()).toBe(200);
    const config = await res.json();
    expect(config.backend.name).toBe("github");
    expect(config.collections.length).toBeGreaterThan(5);
  });

  test("Sveltia boots to its sign-in screen without errors", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    const failed = collectFailedRequests(page);
    await page.goto("/admin/");
    // The sign-in screen only renders when the bundle ran and the config validated.
    await expect(
      // Sveltia wraps interpolated names in Unicode bidi isolates (U+2068/U+2069).
      page.getByRole("button", { name: /(Sign In with|Logg inn med) ⁨?GitHub⁩?/i })
    ).toBeVisible({ timeout: 15_000 });
    const external = await page.evaluate(() =>
      [...document.scripts].map((s) => s.src).filter((s) => s.startsWith("http") && new URL(s).origin !== location.origin)
    );
    expect(external).toEqual([]);
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });
});
