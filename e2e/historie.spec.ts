import { expect, test } from "@playwright/test";
import { readPublished, stubExternal } from "./utils";

const places = readPublished("places");
const onMap = places.filter((p) => p.data.showOnMap);
const timeline = readPublished("timeline").sort((a, b) => a.data.year - b.data.year);

test.describe("historie", () => {
  test("the timeline lists every entry in order", async ({ page }) => {
    await page.goto("/historie/tidslinje/");
    // Each entry's heading carries its id (Pagefind links search hits to it) and its year.
    const headings = page.locator("main ol > li h3");
    expect(await headings.evaluateAll((els) => els.map((el) => el.id))).toEqual(timeline.map((t) => t.id));
    const titles = await page.locator("main ol > li h3 > span:last-child").allTextContents();
    expect(titles.map((t) => t.trim())).toEqual(timeline.map((t) => t.data.title));
  });

  test("the map shows the historic places, each with a Norgeskart link", async ({ page }) => {
    await page.goto("/historie/steder/");
    const map = page.locator("main figure svg");
    await expect(map).toBeVisible();
    await expect(map.locator("a")).toHaveCount(onMap.length);
    const list = page.locator('main li[id^="sted-"]');
    await expect(list).toHaveCount(onMap.length);
    for (const link of await list.getByRole("link", { name: "Åpne i Norgeskart" }).all()) {
      expect(new URL((await link.getAttribute("href"))!).host).toBe("norgeskart.no");
    }
    await expect(page.getByText("Kartgrunnlag: © Kartverket")).toBeVisible();
  });

  test("a place page tells the story and links to the timeline", async ({ page }) => {
    const place = onMap.find((p) => timeline.some((t) => t.data.place === p.id))!;
    await page.goto(`/historie/steder/${place.id}/`);
    await expect(page.getByRole("heading", { level: 1, name: place.data.name })).toBeVisible();
    await expect(page.getByRole("heading", { name: "På tidslinjen" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Åpne i Norgeskart/ })).toBeVisible();
  });

  test("articles show key figures and privacy-friendly video", async ({ page }) => {
    await stubExternal(page);
    await page.goto("/historie/samlinger/");
    await expect(page.getByText("2 500+")).toBeVisible();

    const withVideo = readPublished("pages").find((p) => p.data.youtube);
    test.skip(!withVideo, "no article with video");
    await page.goto(`/historie/${withVideo!.id}/`);
    await expect(page.locator("iframe")).toHaveAttribute("src", `https://www.youtube-nocookie.com/embed/${withVideo!.data.youtube.id}`);
  });
});
