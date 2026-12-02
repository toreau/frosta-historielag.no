/**
 * Single source of truth for every URL on the site.
 *
 * Pure functions only (no `astro:` imports) so pages, components, the
 * sitemap filter and the test suite all build links the same way. Every
 * route ends with a trailing slash, matching how Cloudflare Pages serves
 * directory indexes.
 */

export const routes = {
  home: () => "/",

  history: () => "/historie/",
  article: (slug: string) => `/historie/${slug}/`,
  timeline: () => "/historie/tidslinje/",
  places: () => "/historie/steder/",
  place: (slug: string) => `/historie/steder/${slug}/`,

  photos: () => "/bildearkiv/",
  photo: (slug: string) => `/bildearkiv/${slug}/`,
  photosByDecade: (decade: number) => `/bildearkiv/tiar/${decade}/`,
  photosByTheme: (theme: string) => `/bildearkiv/tema/${theme}/`,
  photosByPlace: (place: string) => `/bildearkiv/sted/${place}/`,

  current: () => "/aktuelt/",
  newsItem: (slug: string) => `/aktuelt/${slug}/`,
  events: () => "/hva-skjer/",
  event: (slug: string) => `/hva-skjer/${slug}/`,
  eventCalendar: (slug: string) => `/hva-skjer/${slug}.ics`,
  rss: () => "/rss.xml",

  genealogy: () => "/slekt/",

  products: () => "/produkter/",
  productCategory: (slug: string) => `/produkter/${slug}/`,

  about: () => "/om-oss/",
  aboutPage: (slug: string) => `/om-oss/${slug}/`,
  reports: () => "/arsmeldinger/",
  report: (slug: string) => `/arsmeldinger/${slug}/`,

  membership: () => "/bli-medlem/",
  privacy: () => "/personvern/",
  search: (query?: string) =>
    query ? `/sok/?q=${encodeURIComponent(query)}` : "/sok/",
} as const;

/** Main navigation, in display order. */
export const NAV: readonly { label: string; href: string }[] = [
  { label: "Historie", href: routes.history() },
  { label: "Bildearkiv", href: routes.photos() },
  { label: "Aktuelt", href: routes.current() },
  { label: "Slekt", href: routes.genealogy() },
  { label: "Produkter", href: routes.products() },
  { label: "Om oss", href: routes.about() },
];

/**
 * Slugs that would collide with fixed sub-routes. Content tests fail if an
 * entry in the given collection uses one of them.
 */
export const RESERVED_SLUGS = {
  pages: ["tidslinje", "steder"], // /historie/tidslinje/, /historie/steder/
  photos: ["tiar", "tema", "sted"], // /bildearkiv/tiar|tema|sted/…
} as const;

/** True when `href` is the current page or a section the page belongs to. */
export function isActive(href: string, pathname: string): boolean {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  if (href === "/") return path === "/";
  if (path === href || path.startsWith(href)) return true;
  // Events and reports live outside their section's URL prefix.
  if (href === routes.current()) return path.startsWith(routes.events());
  if (href === routes.about()) return path.startsWith(routes.reports());
  return false;
}

export interface Crumb {
  label: string;
  href: string;
}

/** Breadcrumb trail for a page, home first and the page itself last. */
export function crumbs(...trail: Crumb[]): Crumb[] {
  return [{ label: "Forside", href: routes.home() }, ...trail];
}
