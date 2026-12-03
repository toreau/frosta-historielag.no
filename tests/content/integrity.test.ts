/**
 * Content integrity: everything an editor can change in the CMS is checked
 * here, before the build. Expectations come from the content itself, so
 * adding, editing or unpublishing entries never needs a test change.
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LANDING_PAGES } from "../../src/lib/content-schemas";
import { RESERVED_SLUGS, routes } from "../../src/lib/routes";
import { FOLDERS, ROOT, imageRefs, isPublished, parseEntry, readEntries, readPublished, type CollectionKey } from "../helpers/content";
import wikipedia from "../../src/data/wikipedia.json";
import { lookupArticle, normalizeWikipediaUrl, type WikipediaCache } from "../../src/lib/wikipedia";

const COLLECTIONS = Object.keys(FOLDERS) as CollectionKey[];
const all = COLLECTIONS.flatMap((c) => readEntries(c));
const ids = (c: CollectionKey) => new Set(readEntries(c).map((e) => e.id));
const label = (e: { collection: string; id: string }) => `${e.collection}/${e.id}`;

describe("content collections", () => {
  it("has content in every collection", () => {
    for (const c of COLLECTIONS) expect(readEntries(c).length, c).toBeGreaterThan(0);
  });

  it("uses lowercase ASCII folder names (they become URLs)", () => {
    const bad = all.filter((e) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)).map(label);
    expect(bad).toEqual([]);
  });

  it("keeps every entry in its own folder (no stray files)", () => {
    for (const c of COLLECTIONS.filter((c) => c !== "reports")) {
      const base = path.join(ROOT, "src/content", FOLDERS[c]);
      const stray = readdirSync(base).filter((name) => !statSync(path.join(base, name)).isDirectory());
      expect(stray, c).toEqual([]);
    }
  });
});

describe.each(COLLECTIONS)("%s entries", (collection) => {
  const entries = readEntries(collection);

  it.each(entries.map((e) => [e.id, e] as const))("%s matches the schema", (_id, entry) => {
    const result = parseEntry(entry);
    expect(result.success ? [] : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`)).toEqual([]);
  });

  it("references only image files that exist next to the entry", () => {
    const missing = entries.flatMap((e) =>
      imageRefs(e)
        .filter((ref) => !/^https?:/.test(ref))
        .filter((ref) => !existsSync(path.resolve(e.dir, ref)))
        .map((ref) => `${label(e)}: ${ref}`)
    );
    expect(missing).toEqual([]);
  });

  it("uses web image formats only", () => {
    const files = entries.flatMap((e) =>
      e.collection === "reports" ? [] : readdirSync(e.dir).filter((f) => f !== "index.md").map((f) => `${label(e)}/${f}`)
    );
    expect(files.filter((f) => !/\.(jpe?g|png|webp|avif|gif)$/i.test(f))).toEqual([]);
  });

  it("has no raw HTML that could run script (Markdown is not sanitised)", () => {
    const unsafe = entries
      .filter((e) => /<\s*(script|iframe|style|object|embed)\b|\son\w+\s*=|javascript:/i.test(e.body))
      .map(label);
    expect(unsafe).toEqual([]);
  });

  it("has no links to the old /images/ folder", () => {
    expect(entries.filter((e) => JSON.stringify(e.data).includes("/images/") || e.body.includes("/images/")).map(label)).toEqual([]);
  });
});

describe("cross-references", () => {
  const places = ids("places");

  it("points only at places that exist", () => {
    const refs = all.flatMap((e) => {
      const values = [...(e.data.places ?? []), ...(e.data.place ? [e.data.place] : [])];
      return values.filter((id: string) => !places.has(id)).map((id: string) => `${label(e)} → ${id}`);
    });
    expect(refs).toEqual([]);
  });

  it("puts every product in an existing category", () => {
    const categories = ids("productCategories");
    const bad = readEntries("products").filter((p) => !categories.has(p.data.category)).map(label);
    expect(bad).toEqual([]);
  });

  it("avoids slugs that collide with fixed routes", () => {
    const pages = readEntries("pages").filter((p) => p.data.section === "historie").map((p) => p.id);
    expect(pages.filter((id) => (RESERVED_SLUGS.pages as readonly string[]).includes(id))).toEqual([]);
    const photos = readEntries("photos").map((p) => p.id);
    expect(photos.filter((id) => (RESERVED_SLUGS.photos as readonly string[]).includes(id))).toEqual([]);
  });

  it("has every landing page text the site needs", () => {
    const landing = readEntries("pages").filter((p) => p.data.section === "landing").map((p) => p.id);
    expect(landing.sort()).toEqual([...LANDING_PAGES].sort());
  });
});

describe("internal links in content", () => {
  // Routes that exist for the current content (mirrors src/pages via src/lib/routes).
  // Only published entries get a page: a link to an unpublished one is a 404.
  const valid = new Set<string>([
    routes.home(),
    routes.history(),
    routes.timeline(),
    routes.places(),
    routes.photos(),
    routes.current(),
    routes.events(),
    routes.genealogy(),
    routes.products(),
    routes.about(),
    routes.reports(),
    routes.membership(),
    routes.privacy(),
    routes.search(),
    ...readPublished("pages").flatMap((p) =>
      p.data.section === "historie" ? [routes.article(p.id)] : p.data.section === "om-oss" ? [routes.aboutPage(p.id)] : []
    ),
    ...readPublished("places").map((p) => routes.place(p.id)),
    ...readPublished("photos").map((p) => routes.photo(p.id)),
    ...readPublished("news").map((n) => routes.newsItem(n.id)),
    ...readPublished("events").map((e) => routes.event(e.id)),
    ...readPublished("productCategories").map((c) => routes.productCategory(c.id)),
    ...readPublished("reports").map((r) => routes.report(r.id)),
  ]);

  it("links only to pages that exist", () => {
    // Unpublished entries aren't built, so their own links don't matter.
    const broken = all.filter(isPublished).flatMap((e) => {
      const links = [
        ...[...e.body.matchAll(/\]\((\/[^)\s#]*)/g)].map((m) => m[1]),
        ...(typeof e.data.link === "string" ? [e.data.link] : []),
      ];
      return links.filter((href) => !valid.has(href.endsWith("/") ? href : `${href}/`)).map((href) => `${label(e)} → ${href}`);
    });
    expect(broken).toEqual([]);
  });
});

describe("Wikipedia texts (src/data/wikipedia.json, from `npm run wikipedia`)", () => {
  const cache = wikipedia as WikipediaCache;
  const linked = all.filter((e) => typeof e.data.wikipedia === "string");

  it("has stored text for every linked article", () => {
    const missing = linked.filter((e) => !lookupArticle(cache, e.data.wikipedia)).map((e) => `${label(e)} → ${e.data.wikipedia}`);
    expect(missing, "kjør `npm run wikipedia` og commit src/data/wikipedia.json").toEqual([]);
  });

  it("stores no article that nothing links to", () => {
    const used = new Set(linked.map((e) => normalizeWikipediaUrl(e.data.wikipedia)));
    expect(Object.keys(cache).filter((url) => !used.has(url))).toEqual([]);
  });

  it("keeps what attribution needs: title, address, revision and date", () => {
    for (const [key, article] of Object.entries(cache)) {
      expect(article.title, key).toBeTruthy();
      expect(article.url, key).toMatch(/^https:\/\/n[no]\.wikipedia\.org\/wiki\//);
      expect(article.revision, key).toMatch(/^\d+$/);
      expect(article.fetched, key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(article.lead.length + article.sections.length, key).toBeGreaterThan(0);
    }
  });
});
