/**
 * Content queries. Every page goes through these helpers, so unpublished
 * entries (`published: false`) never reach the site.
 */
import { getCollection, type CollectionEntry, type CollectionKey } from "astro:content";
import { osloToday } from "./format";

export async function getPublished<C extends CollectionKey>(collection: C): Promise<CollectionEntry<C>[]> {
  const all = await getCollection(collection);
  return all.filter((entry) => (entry.data as { published?: boolean }).published !== false);
}

/** Newest first. */
export async function getNews() {
  return (await getPublished("news")).sort((a, b) => b.data.date.localeCompare(a.data.date));
}

/** Split into upcoming (soonest first) and past (newest first) as of `today`. */
export async function getEvents(today = osloToday()) {
  const events = await getPublished("events");
  const lastDay = (e: CollectionEntry<"events">) => e.data.endDate ?? e.data.date;
  const upcoming = events.filter((e) => lastDay(e) >= today).sort((a, b) => a.data.date.localeCompare(b.data.date));
  const past = events.filter((e) => lastDay(e) < today).sort((a, b) => b.data.date.localeCompare(a.data.date));
  return { upcoming, past, all: [...upcoming, ...past] };
}

/** Oldest first; undated photos last, then by `order` and title. */
export async function getPhotos() {
  return (await getPublished("photos")).sort((a, b) => {
    const ay = a.data.year ?? a.data.decade ?? 9999;
    const by = b.data.year ?? b.data.decade ?? 9999;
    return ay - by || a.data.order - b.data.order || a.data.title.localeCompare(b.data.title, "nb");
  });
}

export async function getPlaces() {
  return (await getPublished("places")).sort(
    (a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name, "nb")
  );
}

/** Oldest first; entries in the same year by id, so the order is the same on every machine. */
export async function getTimeline() {
  return (await getPublished("timeline")).sort((a, b) => a.data.year - b.data.year || a.id.localeCompare(b.id));
}

/** A landing page's editable text (section: landing). */
export async function getLanding(id: string) {
  const entry = (await getPublished("pages")).find((p) => p.id === id && p.data.section === "landing");
  if (!entry) throw new Error(`Mangler sidetekst «${id}» i src/content/pages/`);
  return entry;
}

export async function getPagesInSection(section: "historie" | "om-oss") {
  return (await getPublished("pages"))
    .filter((p) => p.data.section === section)
    .sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title, "nb"));
}
