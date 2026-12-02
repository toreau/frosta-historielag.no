import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { NAV, routes } from "../src/lib/routes";
import { readPublished, stubExternal } from "./utils";

const first = <T>(items: T[]) => items[0];
const PAGES = [
  "/",
  ...NAV.map((n) => n.href),
  routes.timeline(),
  routes.places(),
  routes.events(),
  routes.reports(),
  routes.membership(),
  routes.privacy(),
  routes.search("frostatinget"),
  routes.place(first(readPublished("places").filter((p) => p.data.showOnMap)).id),
  routes.photo(first(readPublished("photos")).id),
  routes.newsItem(first(readPublished("news")).id),
  routes.event(first(readPublished("events")).id),
  routes.productCategory("smykker"),
  routes.article("samlinger"),
  "/finnes-ikke-xyz/",
];

test.describe("accessibility (axe)", () => {
  for (const path of PAGES) {
    test(`${path} has no serious or critical violations`, async ({ page }) => {
      await stubExternal(page);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(
        serious.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`),
        `violations on ${path}`
      ).toEqual([]);
    });
  }
});
