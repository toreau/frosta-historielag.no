import { expect, test } from "@playwright/test";
import { collectConsoleErrors, collectFailedRequests } from "./utils";

test.describe("search", () => {
  test("header dropdown shows debounced results and navigates on Enter", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    const failed = collectFailedRequests(page);

    await page.goto("/");
    await page.getByRole("button", { name: "Åpne søk" }).first().click();
    const input = page.getByRole("textbox", { name: "Søk på siden" });
    await input.fill("frostatinget");

    await expect(page.locator("#search-results a").first()).toBeVisible({ timeout: 10_000 });
    const firstHref = await page.locator("#search-results a").first().getAttribute("href");
    expect(firstHref).toBeTruthy();

    await input.press("Enter");
    await page.waitForURL(/\/sok\/?\?q=frostatinget/);
    await expect(page.getByText(/treff/)).toBeVisible();

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("results page renders matches with link to the page", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/sok/?q=frostatinget");
    await expect(page.getByRole("heading", { name: "Søk: frostatinget" })).toBeVisible();
    // Exclude the "Gå til forsiden" link, which is also rendered with no hits.
    const first = page.locator('#search-page-results a:not([href="/"])').first();
    await expect(first).toBeVisible();
    expect(await first.getAttribute("href")).toBeTruthy();
    expect(errors).toEqual([]);
  });

  test("no-results state renders", async ({ page }) => {
    await page.goto("/sok/?q=zzzzzqqqxy");
    await expect(page.getByText(/Ingen treff for/)).toBeVisible({ timeout: 10_000 });
  });

  test("query is rendered as text, never as HTML (XSS regression)", async ({ page }) => {
    const dialogs: string[] = [];
    page.on("dialog", async (dialog) => {
      dialogs.push(dialog.message());
      await dialog.dismiss();
    });
    const payload = '<img src=x onerror="alert(1)">';
    await page.goto(`/sok/?q=${encodeURIComponent(payload)}`);

    await expect(page.getByText(payload, { exact: false }).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
    expect(dialogs).toEqual([]);
  });

  test("stemmed matches are kept (no literal-substring post-filter)", async ({ page }) => {
    // "kirkene" never appears verbatim on the site; Pagefind's Norwegian
    // stemmer matches it to "kirke"/"kirken".
    await page.goto("/sok/?q=kirkene");
    await expect(page.getByRole("heading", { name: "Søk: kirkene" })).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#search-page-results a:not([href="/"])').first()).toBeVisible();
  });

  test("short queries (<2 chars) do not trigger results", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Åpne søk" }).first().click();
    const input = page.getByRole("textbox", { name: "Søk på siden" });
    await input.fill("a");
    await expect(page.locator("#search-results")).toBeHidden();
  });
});
