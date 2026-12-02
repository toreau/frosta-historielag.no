import { expect, test } from "@playwright/test";
import { NAV } from "../src/lib/routes";
import { readPublished, readSite } from "./utils";

test.describe("front page", () => {
  test("presents the society, the latest news and the archive", async ({ page }) => {
    const site = readSite();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(site.name);
    await expect(page.getByText(site.tagline, { exact: false }).first()).toBeVisible();

    const latest = readPublished("news").sort((a, b) => String(b.data.date).localeCompare(String(a.data.date)))[0];
    await expect(page.getByRole("link", { name: latest.data.title }).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Fra arkivet" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Utforsk historien" })).toHaveAttribute("href", "/historie/");

    // The word an editor stressed with *stars* is set in italics.
    const title = String(readPublished("pages").find((p) => p.id === "forside")?.data.title ?? "");
    const stressed = title.match(/\*([^*]+)\*/)?.[1];
    if (stressed) {
      await expect(page.locator(".display em", { hasText: stressed })).toBeVisible();
      await expect(page.getByText(`*${stressed}*`)).toHaveCount(0);
    }

    const entrances = page.getByRole("region", { name: "Utforsk historielaget" });
    for (const [name, href] of [["Historie", "/historie/"], ["Bildearkiv", "/bildearkiv/"], ["Slekt", "/slekt/"], ["Produkter", "/produkter/"]]) {
      await expect(entrances.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
    }
  });
});

test.describe("navigation", () => {
  for (const item of NAV) {
    test(`${item.label} leads to its section`, async ({ page }) => {
      const res = await page.goto(item.href);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });
  }

  test("marks the current section in the desktop menu", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.startsWith("mobile"), "desktop menu");
    await page.goto("/historie/steder/tinghaugen/");
    const nav = page.getByRole("navigation", { name: "Hovedmeny" });
    await expect(nav.getByRole("link", { name: "Historie" })).toHaveAttribute("aria-current", "true");
    await expect(nav.getByRole("link", { name: "Bildearkiv" })).not.toHaveAttribute("aria-current", /.+/);
  });
});

test.describe("redirects and 404", () => {
  const redirects: [string, string][] = [
    ["/bildegalleri", "/bildearkiv/"],
    ["/om-oss/informasjon/", "/om-oss/historielaget-100-ar/"],
    ["/historie", "/historie/"],
    ["/slekt", "/slekt/"],
  ];
  for (const [from, to] of redirects) {
    test(`${from} → ${to}`, async ({ page }) => {
      await page.goto(from);
      await expect(page).toHaveURL(new RegExp(`${to.replace(/\//g, "\\/")}$`));
    });
  }

  test("unknown pages show the 404 page with search", async ({ page }) => {
    const res = await page.goto("/finnes-ikke-xyz/");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Siden finnes ikke" })).toBeVisible();
    await expect(page.getByRole("searchbox", { name: "Søk på sidene" })).toBeVisible();
  });
});
