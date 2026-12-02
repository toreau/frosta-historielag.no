import type { APIRoute } from "astro";
import site from "../data/site.json";
import { getNews } from "../lib/content";
import { rssFeed } from "../lib/feeds";
import { routes } from "../lib/routes";

export const GET: APIRoute = async ({ site: siteUrl }) => {
  const news = await getNews();
  const xml = rssFeed(
    {
      title: `Nyheter fra ${site.name}`,
      url: new URL(routes.current(), siteUrl).href,
      description: `Nyheter fra ${site.name}, stiftet ${site.founded}.`,
      feedUrl: new URL(routes.rss(), siteUrl).href,
    },
    news.map((item) => ({
      title: item.data.title,
      url: new URL(routes.newsItem(item.id), siteUrl).href,
      date: item.data.date,
      description: item.data.ingress,
    }))
  );
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
};
