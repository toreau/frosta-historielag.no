/**
 * Text from Wikipedia for places and pages. Content links an article with a
 * `wikipedia` URL (optionally `#Section` for one section of a long article);
 * `npm run wikipedia` (scripts/fetch-wikipedia.mjs) stores the article text in
 * src/data/wikipedia.json, which is reviewed in a PR like any other change.
 * The build never calls Wikipedia, so a vandalised article can't reach the
 * site unseen.
 *
 * Plain TypeScript with no imports: the fetch script runs it directly in Node.
 */

/** An article on Norwegian Wikipedia, bokmål (no) or nynorsk (nn), optionally #Section. */
// Spaces are allowed (typed titles); normalizeWikipediaUrl turns them into underscores.
export const WIKIPEDIA_URL = /^https:\/\/(no|nn)\.wikipedia\.org\/wiki\/([^?#]+)(?:#(.+))?$/;

export interface WikipediaSection {
  heading: string;
  /** Wikipedia's level: 2 for «== x ==», 3 for «=== x ===» … */
  level: number;
  paragraphs: string[];
}

export interface WikipediaArticle {
  /** The article's address (after redirects), with #section if one was chosen. */
  url: string;
  lang: "no" | "nn";
  title: string;
  /** The chosen section, if only part of the article is used. */
  section?: string;
  /** Paragraphs before the first heading. */
  lead: string[];
  sections: WikipediaSection[];
  /** Wikidata item, e.g. «Q1770599». */
  wikidata?: string;
  /** Revision the text was taken from. */
  revision: string;
  /** Date it was fetched (YYYY-MM-DD). */
  fetched: string;
}

export type WikipediaCache = Record<string, WikipediaArticle>;

export const WIKIPEDIA_LICENSE = { name: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/deed.no" };

/** Sections that are lists of sources and links, not text (bokmål and nynorsk). */
const SKIPPED_SECTIONS =
  /^(referanser|referansar|fotnoter|noter|kilder|kjelder|litteratur|bibliografi|eksterne lenker|eksterne lenkjer|se også|sjå òg|sjå også|fotnoter og referanser|kilder og litteratur|referanser og noter)$/i;

const decode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

/**
 * One spelling per article, used as the cache key: percent-encoding decoded
 * and spaces as underscores, so «…/Helleristningene_p%C3%A5_Evenhus» and
 * «…/Helleristningene på Evenhus» are the same article.
 */
export function normalizeWikipediaUrl(url: string): string {
  const match = url.trim().match(WIKIPEDIA_URL);
  if (!match) throw new Error(`Ikke en lenke til norsk Wikipedia: ${url}`);
  const [, lang, title, section] = match;
  const clean = (part: string) => decode(part).replace(/ /g, "_");
  return `https://${lang}.wikipedia.org/wiki/${clean(title)}${section ? `#${clean(section)}` : ""}`;
}

function parts(url: string) {
  const [, lang, title, section] = normalizeWikipediaUrl(url).match(WIKIPEDIA_URL)!;
  return { lang: lang as "no" | "nn", title, section: section?.replace(/_/g, " ") };
}

/** MediaWiki's action API: the whole article as plain text with «== headings ==». */
export function articleApiUrl(url: string): string {
  const { lang, title } = parts(url);
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    redirects: "1",
    prop: "extracts|info|pageprops",
    explaintext: "1",
    exsectionformat: "wiki",
    inprop: "url",
    ppprop: "wikibase_item",
    titles: title,
  });
  return `https://${lang}.wikipedia.org/w/api.php?${params}`;
}

/** Light clean-up of plain-text extracts: double spaces and spaces before punctuation left by removed footnotes. */
const tidy = (line: string) => line.replace(/\s{2,}/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim();

/**
 * Splits a plain-text extract into the lead and its sections, without the
 * source and link lists. With `only`, keeps that section and its
 * subsections (e.g. «Historie» from the article about Frosta).
 */
export function parseExtract(extract: string, only?: string): { lead: string[]; sections: WikipediaSection[] } {
  const lead: string[] = [];
  let sections: WikipediaSection[] = [];
  let current: WikipediaSection | undefined;
  let skipLevel = 0;

  for (const raw of extract.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const heading = line.match(/^(={2,6})\s*(.+?)\s*\1$/);
    if (heading) {
      const level = heading[1].length;
      if (skipLevel && level > skipLevel) continue;
      skipLevel = SKIPPED_SECTIONS.test(heading[2]) ? level : 0;
      current = skipLevel ? undefined : { heading: heading[2], level, paragraphs: [] };
      if (current) sections.push(current);
      continue;
    }
    if (skipLevel) continue;
    (current ? current.paragraphs : lead).push(tidy(line));
  }

  if (only) {
    const start = sections.findIndex((s) => s.heading.toLowerCase() === only.toLowerCase());
    if (start === -1) throw new Error(`Fant ikke seksjonen «${only}»`);
    const end = sections.findIndex((s, i) => i > start && s.level <= sections[start].level);
    sections = sections.slice(start, end === -1 ? undefined : end);
  }

  // Drop headings with no text of their own and no subsections that have text.
  const kept = sections.filter((section, i) => {
    if (section.paragraphs.length > 0) return true;
    for (const next of sections.slice(i + 1)) {
      if (next.level <= section.level) return false;
      if (next.paragraphs.length > 0) return true;
    }
    return false;
  });
  return { lead, sections: kept };
}

/** Builds the stored article from an action API response. */
export function toArticle(url: string, json: any, fetched: string): WikipediaArticle {
  const key = normalizeWikipediaUrl(url);
  const page = json?.query?.pages?.[0];
  if (!page || page.missing || typeof page.extract !== "string") throw new Error(`${key}: fant ikke artikkelen`);
  const { lang, section } = parts(url);
  const { lead, sections } = parseExtract(page.extract, section);
  if (lead.length === 0 && sections.length === 0) throw new Error(`${key}: artikkelen har ingen tekst`);
  const address = page.fullurl ?? key.split("#")[0];
  return {
    url: section ? `${address}#${encodeURIComponent(section.replace(/ /g, "_"))}` : address,
    lang,
    title: page.title,
    ...(section ? { section } : {}),
    lead,
    sections,
    ...(page.pageprops?.wikibase_item ? { wikidata: page.pageprops.wikibase_item } : {}),
    revision: String(page.lastrevid),
    fetched,
  };
}

/** The stored article for a content link, if it has been fetched. */
export function lookupArticle(cache: WikipediaCache, url: string | undefined): WikipediaArticle | undefined {
  if (!url) return undefined;
  try {
    return cache[normalizeWikipediaUrl(url)];
  } catch {
    return undefined;
  }
}

/** The article's edit history, where its authors are listed (for attribution). */
export function historyUrl(article: WikipediaArticle): string {
  return `${article.url.split("#")[0]}?action=history`;
}
