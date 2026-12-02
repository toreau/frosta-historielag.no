import type { APIRoute, GetStaticPaths } from "astro";
import { getEvents } from "../../lib/content";
import { icsEvent } from "../../lib/feeds";
import { routes } from "../../lib/routes";

export const getStaticPaths: GetStaticPaths = async () =>
  (await getEvents()).all.map((event) => ({ params: { slug: event.id }, props: { event } }));

export const GET: APIRoute = ({ props, site }) => {
  const { event } = props as { event: Awaited<ReturnType<typeof getEvents>>["all"][number] };
  const url = new URL(routes.event(event.id), site).href;
  const body = icsEvent({
    uid: `${event.id}@${new URL(site!).host}`,
    title: event.data.title,
    date: event.data.date,
    endDate: event.data.endDate,
    startTime: event.data.startTime,
    endTime: event.data.endTime,
    location: event.data.location,
    description: event.data.ingress ?? url,
    url,
  });
  return new Response(body, { headers: { "Content-Type": "text/calendar; charset=utf-8" } });
};
