import { expect, test } from "@playwright/test";
import { routes } from "../src/lib/routes";
import { collectConsoleErrors, collectFailedRequests, cspViolations, readPublished, stubExternal, watchCsp } from "./utils";

test.describe("sitemap crawl", () => {
  test("every sitemap URL returns 200", async ({ page }) => {
    const sitemap = await (await page.request.get("/sitemap-0.xml")).text();
    const urls = [...sitemap.matchAll(/<loc>(https:\/\/[^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    expect(urls.length).toBeGreaterThan(50);
    const failures: string[] = [];
    for (const path of urls) {
      const res = await page.request.get(path, { maxRedirects: 0 });
      if (res.status() !== 200) failures.push(`${path} -> ${res.status()}`);
    }
    expect(failures).toEqual([]);
  });

  test("key pages run without CSP violations, console errors or failed assets", async ({ page }) => {
    await watchCsp(page);
    await stubExternal(page);
    const paths = [
      "/",
      routes.places(),
      routes.timeline(),
      routes.photos(),
      routes.photo(readPublished("photos")[0].id),
      routes.search("frostatinget"),
      routes.membership(),
      routes.article("amund"),
      routes.current(),
    ];
    for (const path of paths) {
      const errors = collectConsoleErrors(page);
      const failed = collectFailedRequests(page);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await cspViolations(page), `CSP violations on ${path}`).toEqual([]);
      expect(errors, `console errors on ${path}`).toEqual([]);
      expect(failed, `failed assets on ${path}`).toEqual([]);
    }
  });
});
