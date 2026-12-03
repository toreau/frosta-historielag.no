import { expect, test } from "@playwright/test";

// Long Norwegian compounds must shrink the title, not split it mid-word
// (PageHeader's .fit-NN classes, src/lib/title-fit.ts).
const PAGES = ["/slekt/", "/om-oss/jubileumsmarkering/", "/bildearkiv/aeresmedlemmer/", "/historie/tidslinje/", "/produkter/kalender/"];

for (const path of PAGES) {
  test(`${path} splits no word in its headings`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const split = await page.evaluate(() => {
      const out: string[] = [];
      for (const heading of document.querySelectorAll("h1, h2, h3")) {
        const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          for (const match of (node.textContent ?? "").matchAll(/[^\s\-–]+/g)) {
            const range = document.createRange();
            range.setStart(node, match.index!);
            range.setEnd(node, match.index! + match[0].length);
            const lines = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top / 4)));
            if (lines.size > 1) out.push(match[0]);
          }
        }
      }
      return out;
    });
    expect(split).toEqual([]);
  });
}
