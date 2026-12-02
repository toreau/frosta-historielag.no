/**
 * Bildearkiv facets: pure functions over photo entries, so the filter pages
 * and the tests derive the same decades, themes and places.
 */
import { THEMES, type ThemeId } from "./content-schemas";

export interface PhotoLike {
  id: string;
  data: { decade?: number; themes: ThemeId[]; places: string[]; title: string };
}

export interface Facet<K extends string | number> {
  key: K;
  label: string;
  count: number;
}

export function decadeFacets(photos: PhotoLike[]): Facet<number>[] {
  const counts = new Map<number, number>();
  for (const p of photos) {
    if (p.data.decade !== undefined) counts.set(p.data.decade, (counts.get(p.data.decade) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort(([a], [b]) => a - b)
    .map(([key, count]) => ({ key, label: `${key}-tallet`, count }));
}

export function themeFacets(photos: PhotoLike[]): Facet<ThemeId>[] {
  const counts = new Map<ThemeId, number>();
  for (const p of photos) for (const t of p.data.themes) counts.set(t, (counts.get(t) ?? 0) + 1);
  return (Object.keys(THEMES) as ThemeId[])
    .filter((key) => counts.has(key))
    .map((key) => ({ key, label: THEMES[key], count: counts.get(key)! }));
}

export function placeFacets(
  photos: PhotoLike[],
  placeNames: Map<string, string>
): Facet<string>[] {
  const counts = new Map<string, number>();
  for (const p of photos) for (const id of p.data.places) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts.entries()]
    .filter(([id]) => placeNames.has(id))
    .map(([key, count]) => ({ key, label: placeNames.get(key)!, count }))
    .sort((a, b) => a.label.localeCompare(b.label, "nb"));
}

export const byDecade = (decade: number) => (p: PhotoLike) => p.data.decade === decade;
export const byTheme = (theme: ThemeId) => (p: PhotoLike) => p.data.themes.includes(theme);
export const byPlace = (place: string) => (p: PhotoLike) => p.data.places.includes(place);

/** Previous and next photo in archive order (wrapping at the ends). */
export function neighbours<T extends { id: string }>(ordered: T[], id: string): { prev: T; next: T } | null {
  const i = ordered.findIndex((p) => p.id === id);
  if (i === -1 || ordered.length < 2) return null;
  return {
    prev: ordered[(i - 1 + ordered.length) % ordered.length],
    next: ordered[(i + 1) % ordered.length],
  };
}

/** A photo's dating as shown to readers: «1929–1931», «ca. 1958», «før 1914». */
export function photoDate(data: {
  year?: number;
  yearEnd?: number;
  approx?: boolean;
  dateText?: string;
  decade?: number;
}): string | undefined {
  if (data.dateText) return data.dateText;
  if (data.year) {
    const span = data.yearEnd ? `${data.year}–${data.yearEnd}` : String(data.year);
    return data.approx ? `ca. ${span}` : span;
  }
  if (data.decade) return `${data.decade}-tallet`;
  return undefined;
}

/** Deterministic «photo of the month»: same pick all month, changes monthly. */
export function photoOfTheMonth<T>(photos: T[], today: string): T | undefined {
  if (!photos.length) return undefined;
  const [y, m] = today.split("-").map(Number);
  return photos[(y * 12 + (m - 1)) % photos.length];
}
