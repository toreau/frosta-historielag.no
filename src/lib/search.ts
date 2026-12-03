interface SearchResult {
  url: string;
  title: string;
  excerpt: string;
}

const PAGEFIND_URL = "/pagefind/pagefind.js";
let pagefindInstance: any;

async function getPagefind() {
  if (!pagefindInstance) {
    // /pagefind/* is generated into dist/ by the pagefind CLI after the
    // Astro build, so the bundler must not try to resolve it.
    pagefindInstance = await import(/* @vite-ignore */ PAGEFIND_URL);
    await pagefindInstance.options({ baseUrl: "/" });
  }
  return pagefindInstance;
}

/**
 * The parts of a Pagefind result (`await result.data()`) that show why it
 * matched: `locations` index the words in `content` that hit the query.
 * Pagefind also searches metadata (title, image file name), which explains
 * hits that have no locations.
 */
export interface MatchData {
  content: string;
  locations: number[];
  meta?: Record<string, string | undefined>;
}

/**
 * Lower case, without diacritics (å → a, é → e), æ → ae and ø → o, split into
 * runs of letters and digits: «100-Års» → ["100", "ars"].
 */
function foldedTerms(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function sharedPrefixLength(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/**
 * Pagefind looks up the longest indexed prefix of a word it doesn't know and
 * ignores diacritics, so a search for a name that isn't on the site
 * («aursand») returns every page with «å» or «A.» in it. A result counts only
 * if every search term shares its first three letters (all of a shorter term)
 * with a word that made Pagefind return it. Inflected forms («kirkene» →
 * «kirke») and searches without å («asholmen» → «Åsholmen») still match.
 */
export function isRelevantMatch(query: string, data: MatchData): boolean {
  // Split the text the way Pagefind does when it marks excerpt words.
  const words = data.content.includes("\u200B") ? data.content.split("\u200B") : data.content.split(/[^\S\uFEFF]+/);
  const hits = [...data.locations.map((i) => words[i]), ...Object.values(data.meta ?? {})].flatMap((text) =>
    foldedTerms(text ?? "")
  );
  return foldedTerms(query).every((term) =>
    hits.some((hit) => sharedPrefixLength(term, hit) >= Math.min(3, term.length))
  );
}

/**
 * A section of a page result. Pagefind builds these from headings with an
 * `id` (the text before the first such heading is the page itself, with the
 * page URL); `locations` index the same words as the page's.
 */
export interface SubResult {
  title: string;
  url: string;
  excerpt: string;
  locations: number[];
}

/** The parts of `await result.data()` the search page uses. */
export interface PageData extends MatchData {
  url: string;
  excerpt?: string;
  sub_results?: SubResult[];
}

/** At most this many sections of one page are listed. */
const MAX_SECTIONS = 3;

/**
 * One hit per matching section, so a search for «Vold» links straight to the
 * timeline entries about him rather than the top of the timeline. Sections
 * with the most matches come first; a section only counts if its own matches
 * are relevant (see isRelevantMatch). Pages without sections, or whose only
 * relevant hits are in metadata, give one hit for the page.
 */
export function sectionHits(query: string, data: PageData): SearchResult[] {
  const pageTitle = data.meta?.title || data.url;
  const sections = (data.sub_results ?? [])
    .filter((s) => s.locations.length > 0 && isRelevantMatch(query, { content: data.content, locations: s.locations }))
    .sort((a, b) => b.locations.length - a.locations.length)
    .slice(0, MAX_SECTIONS);
  if (sections.length === 0) return [{ url: data.url, title: pageTitle, excerpt: data.excerpt ?? "" }];
  return sections.map((s) => ({
    url: s.url,
    title: s.url.includes("#") && s.title && s.title !== pageTitle ? `${pageTitle} › ${s.title}` : pageTitle,
    excerpt: s.excerpt,
  }));
}

/**
 * Runs a Pagefind search. Results keep Pagefind's ranking, including stemmed
 * and multi-word matches (a literal substring filter used to discard them);
 * only prefix fallbacks that don't resemble the query are dropped. Each
 * matching section of a page is its own hit, linked to its heading.
 */
export async function executeSearch(
  query: string,
  limit?: number
): Promise<SearchResult[]> {
  const pf = await getPagefind();
  const result = await pf.search(query);
  if (!result?.results?.length) return [];

  const pages: PageData[] = await Promise.all(result.results.map((r: any) => r.data()));
  const hits = pages.filter((data) => isRelevantMatch(query, data)).flatMap((data) => sectionHits(query, data));
  return limit != null ? hits.slice(0, limit) : hits;
}

/**
 * Appends a Pagefind excerpt to `target` without ever assigning HTML:
 * the excerpt is parsed in an inert document and only text plus <mark>
 * highlights are copied over, so markup in indexed content (or anything
 * else) can never become live DOM.
 */
export function appendHighlighted(target: HTMLElement, html: string): void {
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const node of Array.from(doc.body.childNodes)) {
    if (node.nodeName === "MARK") {
      const mark = document.createElement("mark");
      mark.textContent = node.textContent ?? "";
      target.append(mark);
    } else {
      target.append(node.textContent ?? "");
    }
  }
}

/** Only same-site paths are linked; anything else falls back to "/". */
function safeHref(url: string): string {
  return url.startsWith("/") && !url.startsWith("//") ? url : "/";
}

export interface ResultClasses {
  link: string;
  title: string;
  excerpt: string;
  url?: string;
}

/** Builds one result link with DOM APIs (no innerHTML). */
export function createResultLink(
  item: SearchResult,
  classes: ResultClasses
): HTMLAnchorElement {
  const link = document.createElement("a");
  link.href = safeHref(item.url);
  link.className = classes.link;

  const title = document.createElement("span");
  title.className = classes.title;
  title.textContent = item.title.replace(" — Frosta Historielag", "");
  link.append(title);

  const excerpt = document.createElement("span");
  excerpt.className = classes.excerpt;
  appendHighlighted(excerpt, item.excerpt);
  link.append(excerpt);

  if (classes.url) {
    const url = document.createElement("span");
    url.className = classes.url;
    url.textContent = readableUrl(item.url);
    link.append(url);
  }

  return link;
}

/** «/om-oss/heder-og-aere/#for-%C3%A6resmedlemskapet» → «…#for-æresmedlemskapet». */
export function readableUrl(url: string): string {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
}
