import { expect, test } from "@playwright/test";
import { collectConsoleErrors, collectFailedRequests } from "./utils";

test.describe("admin panel (Sveltia CMS)", () => {
  test("CSP is delivered via meta tag, not response headers", async ({ page }) => {
    // Cloudflare merges duplicate _headers rules across matching paths, and
    // browsers AND multiple CSPs — which would re-block api.github.com on
    // /admin/*. The relaxed policy must therefore come from the document
    // itself, never from a header.
    const res = await page.request.get("/admin/");
    expect(res.headers()["content-security-policy"]).toBeUndefined();

    await page.goto("/admin/");
    const metaContent = await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute("content");
    expect(metaContent).toMatch(/connect-src [^;]*https:\/\/api\.github\.com/);
    expect(metaContent).toMatch(/script-src (?![^;]*unsafe-)[^;]*;/);
  });

  test("Sveltia boots to its sign-in screen without CSP violations", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    const failed = collectFailedRequests(page);

    await page.goto("/admin/");

    // Sveltia renders its sign-in screen once the bundle has executed and the
    // config validated (a config error replaces it with an error message).
    await expect(
      // Sveltia wraps interpolated names in Unicode bidi isolates (U+2068/U+2069).
      page.getByRole("button", {
        name: /(Sign In with|Logg inn med) \u2068?GitHub\u2069?/i,
      })
    ).toBeVisible({ timeout: 15_000 });

    // Regression guard: the bundle itself must be same-origin (vendored)
    const externalScripts = await page.evaluate(() =>
      [...document.scripts]
        .map((s) => s.src)
        .filter((s) => s.startsWith("http") && new URL(s).origin !== location.origin)
    );
    expect(externalScripts).toEqual([]);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });
});
