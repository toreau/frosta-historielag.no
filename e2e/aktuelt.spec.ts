import { expect, test } from "@playwright/test";
import { readPublished } from "./utils";

const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Oslo" }).format(new Date());
const news = readPublished("news");
const events = readPublished("events");
const lastDay = (e: (typeof events)[number]) => String(e.data.endDate ?? e.data.date);

test.describe("aktuelt", () => {
  test("lists every published news item and links to RSS", async ({ page }) => {
    await page.goto("/aktuelt/");
    for (const item of news) await expect(page.getByRole("link", { name: item.data.title, exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /Abonner på nyhetene/ })).toHaveAttribute("href", "/rss.xml");
  });

  test("a news page shows the full story", async ({ page }) => {
    const item = news[0];
    await page.goto(`/aktuelt/${item.id}/`);
    await expect(page.getByRole("heading", { level: 1, name: item.data.title })).toBeVisible();
    await expect(page.getByText(item.data.ingress)).toBeVisible();
  });

  test("the RSS feed is served as RSS", async ({ request }) => {
    const res = await request.get("/rss.xml");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("xml");
    expect((await res.text()).match(/<item>/g)).toHaveLength(news.length);
  });
});

test.describe("hva skjer", () => {
  test("splits upcoming and past events by date", async ({ page }) => {
    await page.goto("/hva-skjer/");
    const upcoming = events.filter((e) => lastDay(e) >= today);
    const past = events.filter((e) => lastDay(e) < today);
    if (upcoming.length === 0) await expect(page.getByText("Ingen kommende arrangementer akkurat nå.")).toBeVisible();
    if (past.length > 0) {
      const section = page.getByRole("region", { name: "Tidligere arrangementer" });
      for (const event of past) await expect(section.getByRole("link", { name: event.data.title })).toBeVisible();
    }
  });

  test("an event page offers a calendar file until the event is over", async ({ page, request }) => {
    const event = events[0];
    await page.goto(`/hva-skjer/${event.id}/`);
    await expect(page.getByRole("heading", { level: 1, name: event.data.title })).toBeVisible();
    const link = page.getByRole("link", { name: "Legg til i kalender" });
    if (lastDay(event) >= today) await expect(link).toHaveAttribute("href", `/hva-skjer/${event.id}.ics`);
    else await expect(link).toHaveCount(0);

    const ics = await request.get(`/hva-skjer/${event.id}.ics`);
    expect(ics.status()).toBe(200);
    // Unfold long lines (RFC 5545 §3.1) before looking for the title.
    const text = (await ics.text()).replace(/\r\n[ \t]/g, "");
    expect(text).toContain(`SUMMARY:${event.data.title.replace(/([\\,;])/g, "\\$1")}`);
  });
});
