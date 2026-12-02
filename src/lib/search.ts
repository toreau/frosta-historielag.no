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
 * Runs a Pagefind search. Results keep Pagefind's ranking, including stemmed
 * and multi-word matches (a literal substring filter used to discard them);
 * only prefix fallbacks that don't resemble the query are dropped.
 */
export async function executeSearch(
  query: string,
  limit?: number
): Promise<SearchResult[]> {
  const pf = await getPagefind();
  const result = await pf.search(query);
  if (!result?.results?.length) return [];

  const pages = await Promise.all(result.results.map((r: any) => r.data()));
  const relevant = pages.filter((data) => isRelevantMatch(query, data));

  return (limit != null ? relevant.slice(0, limit) : relevant).map((data) => ({
    url: data.url,
    title: data.meta?.title || data.url,
    excerpt: data.excerpt || "",
  }));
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
    url.textContent = item.url;
    link.append(url);
  }

  return link;
}
