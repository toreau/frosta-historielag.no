import { expect, test } from "@playwright/test";
import { readPublished } from "./utils";

const photos = readPublished("photos");
const decadeOf = (p: (typeof photos)[number]) => p.data.decade ?? (p.data.year ? Math.floor(p.data.year / 10) * 10 : undefined);

test.describe("bildearkiv", () => {
  test("shows every published photo", async ({ page }) => {
    await page.goto("/bildearkiv/");
    await expect(page.getByRole("heading", { level: 1, name: "Bildearkiv" })).toBeVisible();
    await expect(page.locator('main img[data-vt^="photo-"]')).toHaveCount(photos.length);
    await expect(page.getByText(`${photos.length} bilder`)).toBeVisible();
  });

  test("filters by decade on a shareable page", async ({ page }) => {
    const decades = [...new Set(photos.map(decadeOf).filter((d) => d !== undefined))].sort();
    const decade = decades[0]!;
    const expected = photos.filter((p) => decadeOf(p) === decade).length;

    await page.goto("/bildearkiv/");
    const filters = page.getByRole("navigation", { name: "Filtrer bildearkivet" });
    await filters.getByRole("link", { name: new RegExp(`^${decade}-tallet`) }).click();
    await expect(page).toHaveURL(new RegExp(`/bildearkiv/tiar/${decade}/$`));
    await expect(page.locator('main img[data-vt^="photo-"]')).toHaveCount(expected);
    await expect(filters.getByRole("link", { name: new RegExp(`^${decade}-tallet`) })).toHaveAttribute("aria-current", "page");
  });

  test("a photo page shows metadata and links to the next photo", async ({ page }) => {
    const dated = photos.find((p) => p.data.year && p.data.themes?.length)!;
    await page.goto(`/bildearkiv/${dated.id}/`);
    await expect(page.getByRole("heading", { level: 1, name: dated.data.title })).toBeVisible();
    await expect(page.getByRole("img", { name: dated.data.alt })).toBeVisible();
    await expect(page.locator("dl").getByText("Datering")).toBeVisible();
    await expect(page.getByRole("link", { name: "Send oss en e-post" })).toHaveAttribute("href", /^mailto:.*subject=/);

    const nav = page.getByRole("navigation", { name: "Bla i bildearkivet" });
    await nav.getByRole("link", { name: "Neste bilde" }).click();
    await expect(page).toHaveURL(/\/bildearkiv\/[a-z0-9-]+\/$/);
    expect(page.url()).not.toContain(`/${dated.id}/`);
  });
});
