import { describe, expect, it } from "vitest";
import {
  articleApiUrl,
  historyUrl,
  lookupArticle,
  normalizeWikipediaUrl,
  parseExtract,
  toArticle,
  type WikipediaCache,
} from "../../src/lib/wikipedia";

describe("normalizeWikipediaUrl", () => {
  it("spells an article one way: decoded, with underscores", () => {
    const key = "https://no.wikipedia.org/wiki/Helleristningene_på_Evenhus";
    expect(normalizeWikipediaUrl("https://no.wikipedia.org/wiki/Helleristningene_p%C3%A5_Evenhus")).toBe(key);
    expect(normalizeWikipediaUrl("https://no.wikipedia.org/wiki/Helleristningene på Evenhus")).toBe(key);
    expect(normalizeWikipediaUrl(" https://nn.wikipedia.org/wiki/Frosta#Historie ")).toBe("https://nn.wikipedia.org/wiki/Frosta#Historie");
  });

  it("only accepts Norwegian Wikipedia articles", () => {
    for (const url of ["https://en.wikipedia.org/wiki/Frosta", "http://no.wikipedia.org/wiki/Frosta", "https://no.wikipedia.org/w/index.php?title=Frosta"]) {
      expect(() => normalizeWikipediaUrl(url)).toThrow();
    }
  });

  it("asks the action API for the plain-text article", () => {
    const url = new URL(articleApiUrl("https://no.wikipedia.org/wiki/Logtun_kirke"));
    expect(url.origin).toBe("https://no.wikipedia.org");
    expect(url.searchParams.get("titles")).toBe("Logtun_kirke");
    expect(url.searchParams.get("explaintext")).toBe("1");
    expect(url.searchParams.get("redirects")).toBe("1");
  });
});

const EXTRACT = [
  "Tautra kloster er ruinene av et kloster.",
  "Klosteret  brant i 1251 .",
  "",
  "== Klosterets historie ==",
  "Klosteret ble innviet i 1207.",
  "== Samfunn ==",
  "=== Politikk ===",
  "Teksten om politikk.",
  "== Tom seksjon ==",
  "== Referanser ==",
  "== Litteratur ==",
  "Rasmussen (1993). Våre kirker.",
  "=== Undertittel i litteraturen ===",
  "Mer litteratur.",
  "== Eksterne lenker ==",
  "Fortidsminneforeningen",
].join("\n");

describe("parseExtract", () => {
  it("splits the lead from the sections and drops the source lists", () => {
    const { lead, sections } = parseExtract(EXTRACT);
    expect(lead).toEqual(["Tautra kloster er ruinene av et kloster.", "Klosteret brant i 1251."]);
    expect(sections.map((s) => s.heading)).toEqual(["Klosterets historie", "Samfunn", "Politikk"]);
    expect(sections[2]).toEqual({ heading: "Politikk", level: 3, paragraphs: ["Teksten om politikk."] });
  });

  it("keeps a heading only when it or its subsections have text", () => {
    const headings = parseExtract(EXTRACT).sections.map((s) => s.heading);
    expect(headings).toContain("Samfunn");
    expect(headings).not.toContain("Tom seksjon");
  });

  it("can keep just one section and its subsections", () => {
    expect(parseExtract(EXTRACT, "samfunn").sections.map((s) => s.heading)).toEqual(["Samfunn", "Politikk"]);
    expect(() => parseExtract(EXTRACT, "Finnes ikke")).toThrow("Finnes ikke");
  });
});

describe("toArticle", () => {
  const response = {
    query: {
      pages: [
        {
          title: "Frosta",
          extract: "Frosta er en kommune.\n== Historie ==\nFolk har bodd her lenge.\n== Geografi ==\nHalvøy.",
          fullurl: "https://no.wikipedia.org/wiki/Frosta",
          lastrevid: 26076975,
          pageprops: { wikibase_item: "Q489374" },
        },
      ],
    },
  };

  it("stores the text, revision, Wikidata item and fetch date", () => {
    const article = toArticle("https://no.wikipedia.org/wiki/Frosta", response, "2026-12-02");
    expect(article).toMatchObject({
      url: "https://no.wikipedia.org/wiki/Frosta",
      lang: "no",
      title: "Frosta",
      lead: ["Frosta er en kommune."],
      wikidata: "Q489374",
      revision: "26076975",
      fetched: "2026-12-02",
    });
    expect(article.sections.map((s) => s.heading)).toEqual(["Historie", "Geografi"]);
    expect(historyUrl(article)).toBe("https://no.wikipedia.org/wiki/Frosta?action=history");
  });

  it("keeps only the chosen section, and links to it", () => {
    const article = toArticle("https://no.wikipedia.org/wiki/Frosta#Historie", response, "2026-12-02");
    expect(article.section).toBe("Historie");
    expect(article.sections.map((s) => s.heading)).toEqual(["Historie"]);
    expect(article.url).toBe("https://no.wikipedia.org/wiki/Frosta#Historie");
    expect(historyUrl(article)).toBe("https://no.wikipedia.org/wiki/Frosta?action=history");
  });

  it("refuses missing articles", () => {
    expect(() => toArticle("https://no.wikipedia.org/wiki/Finnes_ikke", { query: { pages: [{ title: "Finnes ikke", missing: true }] } }, "2026-12-02")).toThrow();
  });
});

describe("lookupArticle", () => {
  it("finds an article however the link is spelled, and ignores bad links", () => {
    const cache = { "https://no.wikipedia.org/wiki/Helleristningene_på_Evenhus": { title: "Helleristningene på Evenhus" } } as unknown as WikipediaCache;
    expect(lookupArticle(cache, "https://no.wikipedia.org/wiki/Helleristningene_p%C3%A5_Evenhus")?.title).toBe("Helleristningene på Evenhus");
    expect(lookupArticle(cache, "https://example.com/")).toBeUndefined();
    expect(lookupArticle(cache, undefined)).toBeUndefined();
  });
});
