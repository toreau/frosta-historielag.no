import { expect, test } from "@playwright/test";
import { collectConsoleErrors, readPublished } from "./utils";

const results = '#search-page-results a:not([href="/"])';

test.describe("search", () => {
  test("the header search link opens the search page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Søk", exact: true }).first().click();
    await expect(page).toHaveURL(/\/sok\/$/);
    await expect(page.getByRole("searchbox", { name: "Søk på sidene" })).toBeVisible();
  });

  test("shows results for a query in the URL (Pagefind runs under the CSP)", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/sok/?q=frostatinget");
    await expect(page.locator("#search-status")).toContainText("treff for «frostatinget»", { timeout: 10_000 });
    await expect(page.locator(results).first()).toBeVisible();
    expect(await page.locator(results).first().getAttribute("href")).toMatch(/^\//);
    expect(errors).toEqual([]);
  });

  test("typing searches and keeps the query in the URL", async ({ page }) => {
    await page.goto("/sok/");
    await page.getByRole("searchbox", { name: "Søk på sidene" }).fill("logtun");
    await expect(page).toHaveURL(/\?q=logtun$/);
    await expect(page.locator(results).first()).toBeVisible({ timeout: 10_000 });
  });

  test("says so when nothing matches", async ({ page }) => {
    await page.goto("/sok/?q=zzzzzqqqxy");
    await expect(page.getByText("Ingen treff for «zzzzzqqqxy»")).toBeVisible({ timeout: 10_000 });
  });

  test("query is rendered as text, never as HTML (XSS regression)", async ({ page }) => {
    const dialogs: string[] = [];
    page.on("dialog", async (dialog) => {
      dialogs.push(dialog.message());
      await dialog.dismiss();
    });
    const payload = '<img src=x onerror="alert(1)">';
    await page.goto(`/sok/?q=${encodeURIComponent(payload)}`);
    await expect(page.locator("#search-status")).toContainText(payload, { timeout: 10_000 });
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
    expect(dialogs).toEqual([]);
  });

  test("keeps stemmed matches (no literal-substring post-filter)", async ({ page }) => {
    // "kirkene" never appears verbatim; the Norwegian stemmer matches "kirke".
    await page.goto("/sok/?q=kirkene");
    await expect(page.locator(results).first()).toBeVisible({ timeout: 10_000 });
  });

  test("an unknown name gives no hits, not every page with «å»", async ({ page }) => {
    // Pagefind falls back to the indexed prefix «a», which also matches «å».
    await page.goto("/sok/?q=aursand");
    await expect(page.getByText("Ingen treff for «aursand»")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(results)).toHaveCount(0);
  });

  test("finds words with æøå", async ({ page }) => {
    await page.goto(`/sok/?q=${encodeURIComponent("årsmøte")}`);
    await expect(page.locator(results).first()).toContainText(/årsmøte/i, { timeout: 10_000 });
  });

  test("finds å-words typed without å", async ({ page }) => {
    await page.goto("/sok/?q=asholmen");
    await expect(page.locator(results).first()).toContainText(/åsholmen/i, { timeout: 10_000 });
  });

  test("a hit in a timeline entry links to that entry, not the top of the timeline", async ({ page }) => {
    const about = readPublished("timeline").filter((t) => /\bVold\b/.test(`${t.data.title} ${t.body}`));
    test.skip(about.length === 0, "no timeline entry mentions Vold");
    await page.goto("/sok/?q=Vold");
    const hits = page.locator('#search-page-results a[href^="/historie/tidslinje/#"]');
    await expect(hits.first()).toBeVisible({ timeout: 10_000 });
    const hrefs = await hits.evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    expect(hrefs.every((href) => about.some((t) => href === `/historie/tidslinje/#${t.id}`))).toBe(true);
    await expect(hits.first()).toContainText("Tidslinje ›");

    const target = hrefs[0]!.split("#")[1];
    await hits.first().click();
    await expect(page).toHaveURL(new RegExp(`/historie/tidslinje/#${target}$`));
    await expect(page.locator(`[id="${target}"]`)).toBeInViewport();
  });
});
