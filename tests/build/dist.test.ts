/**
 * Invariants of the built site (run after `npm run build`). Expectations
 * are derived from content, so they hold as editors add entries.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { routes } from "../../src/lib/routes";
import { lookupArticle, type WikipediaCache } from "../../src/lib/wikipedia";
import { DIST, ROOT, readPublished, readSite } from "../helpers/content";

const site = readSite();
// The site URL is defined once, in astro.config.mjs (`site`).
const SITE = readFileSync(path.join(ROOT, "astro.config.mjs"), "utf8").match(/\bsite:\s*"([^"]+)"/)![1];

function htmlFiles(dir = DIST): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === "admin" || name === "_astro" || name === "pagefind" ? [] : htmlFiles(full);
    return name.endsWith(".html") ? [full] : [];
  });
}
const read = (file: string) => readFileSync(file, "utf8");
const page = (route: string) => path.join(DIST, route, "index.html");
const rel = (file: string) => path.relative(DIST, file);

beforeAll(() => {
  if (!existsSync(DIST)) throw new Error("dist/ is missing — run `npm run build` first");
});

describe("Cloudflare Pages files", () => {
  it("ships _headers, _redirects and _routes.json", () => {
    for (const f of ["_headers", "_redirects", "_routes.json"]) expect(existsSync(path.join(DIST, f)), f).toBe(true);
  });

  it("limits the OAuth function to /auth and /callback", () => {
    expect(JSON.parse(read(path.join(DIST, "_routes.json")))).toEqual({ version: 1, include: ["/auth", "/callback"], exclude: [] });
  });

  it("never sets a CSP header (meta tags only) and caches only hashed assets as immutable", () => {
    const headers = read(path.join(DIST, "_headers"));
    expect(headers).not.toMatch(/Content-Security-Policy/i);
    expect(headers).toMatch(/X-Frame-Options: SAMEORIGIN/);
    const rules = headers.split(/\n(?=\/)/).filter((rule) => rule.includes("immutable"));
    expect(rules.map((rule) => rule.split("\n")[0].trim())).toEqual(["/_astro/*"]);
  });

  it("redirects only to pages that exist", () => {
    const lines = read(path.join(DIST, "_redirects"))
      .split("\n")
      .filter((l) => l.trim() && !l.startsWith("#"));
    for (const line of lines) {
      const [, to] = line.trim().split(/\s+/);
      expect(existsSync(page(to)), line).toBe(true);
    }
  });
});

describe("every page", () => {
  const files = htmlFiles();

  it("found the built pages", () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it.each(files.map((f) => [rel(f), f]))("%s has a strict CSP covering its inline code", (_name, file) => {
    const html = read(file);
    const metas = [...html.matchAll(/<meta http-equiv="content-security-policy" content="([^"]+)"/gi)];
    expect(metas).toHaveLength(1);
    const csp = metas[0][1];
    const directive = (name: string) =>
      csp
        .split(";")
        .map((d) => d.trim())
        .find((d) => d.split(/\s+/)[0] === name)
        ?.split(/\s+/)
        .slice(1) ?? [];
    expect(directive("default-src")).toEqual(["'self'"]);
    expect(directive("object-src")).toEqual(["'none'"]);
    expect(directive("form-action")).toContain("https://formsubmit.co");
    const scriptSrc = directive("script-src");
    const styleSrc = directive("style-src");
    expect(scriptSrc).toContain("'wasm-unsafe-eval'");
    // Token by token: 'unsafe-eval' is a substring of 'wasm-unsafe-eval'.
    for (const token of ["'unsafe-inline'", "'unsafe-eval'"]) {
      expect(scriptSrc).not.toContain(token);
      expect(styleSrc).not.toContain(token);
    }

    const hash = (code: string) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`;
    for (const [, attrs, code] of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
      if (/\bsrc=/.test(attrs ?? "") || /application\/ld\+json/.test(attrs ?? "")) continue;
      expect(scriptSrc, "inline script hash").toContain(hash(code));
    }
    for (const [, code] of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      expect(styleSrc, "inline style hash").toContain(hash(code));
    }
  });

  it.each(files.map((f) => [rel(f), f]))("%s has no inline styles, event handlers or legacy assets", (_name, file) => {
    const html = read(file);
    expect(html).not.toMatch(/\sstyle="/);
    expect(html).not.toMatch(/<[^>]+\son[a-z]+="/i);
    expect(html).not.toMatch(/x-data|alpine|decap-cms|fonts\.googleapis|["(]\/images\//i);
  });

  it.each(files.map((f) => [rel(f), f]))("%s is Norwegian, has one h1 and sized, described images", (_name, file) => {
    const html = read(file);
    expect(html).toContain('<html lang="nb-NO"');
    expect(html.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
    for (const [img] of html.matchAll(/<img\s[^>]*>/g)) {
      // Astro writes an empty (decorative) alt as a bare `alt` attribute.
      expect(img, "alt").toMatch(/\salt(="|[\s>])/);
      expect(img, "width").toMatch(/\swidth="\d+"/);
      expect(img, "height").toMatch(/\sheight="\d+"/);
    }
  });

  it.each(files.map((f) => [rel(f), f]))("%s has valid structured data", (_name, file) => {
    for (const [, json] of read(file).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const data = JSON.parse(json);
      expect(JSON.stringify(data)).not.toMatch(/https?:\/\/[^/"]+\/\//);
    }
  });
});

describe("content pages", () => {
  const expectPages = (label: string, list: string[]) =>
    it(`builds a page for every published ${label}`, () => {
      expect(list.filter((route) => !existsSync(page(route)))).toEqual([]);
    });

  expectPages("photo", readPublished("photos").map((p) => routes.photo(p.id)));
  expectPages("place", readPublished("places").map((p) => routes.place(p.id)));
  expectPages("news item", readPublished("news").map((n) => routes.newsItem(n.id)));
  expectPages("event", readPublished("events").map((e) => routes.event(e.id)));
  expectPages("product category", readPublished("productCategories").map((c) => routes.productCategory(c.id)));
  expectPages("report", readPublished("reports").map((r) => routes.report(r.id)));

  it("shows every published timeline entry on the timeline", () => {
    const html = read(page(routes.timeline()));
    for (const entry of readPublished("timeline")) expect(html, entry.id).toContain(`id="${entry.id}"`);
  });

  it("draws every map place on the illustrated map", () => {
    const html = read(page(routes.places()));
    const onMap = readPublished("places").filter((p) => p.data.showOnMap);
    expect(html.match(/<li id="sted-/g) ?? []).toHaveLength(onMap.length);
    expect(html).toContain("Kartverket");
  });
});

describe("Wikipedia texts", () => {
  const cache = JSON.parse(read(path.join(ROOT, "src/data/wikipedia.json"))) as WikipediaCache;
  const linked = readPublished("places").filter((p) => lookupArticle(cache, p.data.wikipedia));

  it("found places with Wikipedia text", () => {
    expect(linked.length).toBeGreaterThan(0);
  });

  it.each(linked.map((p) => [p.id, p]))("%s shows the text with CC BY-SA attribution and sameAs links", (_id, place) => {
    const article = lookupArticle(cache, place.data.wikipedia)!;
    const html = read(page(routes.place(place.id)));
    expect(html).toContain("Fra Wikipedia");
    expect(html).toContain(`href="${article.url}"`);
    expect(html).toContain('href="https://creativecommons.org/licenses/by-sa/4.0/deed.no"');
    expect(html).toMatch(/data-pagefind-ignore="all"/);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, json]) => JSON.parse(json));
    expect(ld.flatMap((d) => d.sameAs ?? [])).toContain(article.url.split("#")[0]);
  });
});

describe("feeds and files", () => {
  it("publishes an RSS feed with every published news item", () => {
    const xml = read(path.join(DIST, "rss.xml"));
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml.match(/<item>/g) ?? []).toHaveLength(readPublished("news").length);
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
  });

  it("writes valid calendar files for every event", () => {
    for (const event of readPublished("events")) {
      const ics = read(path.join(DIST, routes.eventCalendar(event.id)));
      expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
      expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
      for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });

  it("generates robots.txt and a sitemap without the search page", () => {
    expect(read(path.join(DIST, "robots.txt"))).toContain(`Sitemap: ${new URL("/sitemap-index.xml", SITE).href}`);
    const sitemap = read(path.join(DIST, "sitemap-0.xml"));
    expect(sitemap).not.toContain("/sok/");
    expect(sitemap).not.toContain("/admin/");
    expect(sitemap).toContain(routes.timeline());
  });

  it("indexes the site with Pagefind", () => {
    for (const f of ["pagefind.js", "pagefind-entry.json"]) expect(existsSync(path.join(DIST, "pagefind", f)), f).toBe(true);
  });

  it("serves the CMS from a vendored Sveltia bundle with a JSON config", () => {
    const admin = read(path.join(DIST, "admin/index.html"));
    expect(admin).toContain('src="/admin/sveltia-cms.js"');
    expect(admin).toContain('href="/admin/config.json"');
    expect(existsSync(path.join(DIST, "admin/sveltia-cms.js"))).toBe(true);
    expect(existsSync(path.join(DIST, "admin/chunks/git.js"))).toBe(true);
    const csp = admin.match(/content="([^"]*connect-src[^"]*)"/)?.[1] ?? "";
    expect(csp).toMatch(/connect-src [^;]*https:\/\/api\.github\.com/);
    const scriptSrc = csp.split(";").map((d) => d.trim().split(/\s+/)).find(([name]) => name === "script-src") ?? [];
    expect(scriptSrc).toContain("'wasm-unsafe-eval'");
    // Token by token: 'unsafe-eval' is a substring of 'wasm-unsafe-eval'.
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    const config = JSON.parse(read(path.join(DIST, "admin/config.json")));
    expect(config.backend.repo).toBe("toreau/frosta-historielag.no");
  });

  it("posts the membership form to FormSubmit and returns to the site", () => {
    const html = read(page(routes.membership()));
    expect(html).toContain(`action="https://formsubmit.co/${site.email}"`);
    expect(html).toContain(`value="${new URL(`${routes.membership()}?takk=1`, SITE).href}"`);
  });
});

describe("internal links", () => {
  const ids = new Map<string, Set<string>>();
  const idsOf = (file: string) => {
    if (!ids.has(file)) ids.set(file, new Set([...read(file).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
    return ids.get(file)!;
  };
  /** The built file a path is served from (directories serve their index.html). */
  const served = (pathname: string) =>
    [path.join(DIST, pathname), path.join(DIST, pathname, "index.html")].find((f) => existsSync(f) && statSync(f).isFile());

  it("every internal link and #fragment on every page resolves", () => {
    const broken: string[] = [];
    for (const file of htmlFiles()) {
      for (const [, raw] of read(file).matchAll(/\shref="([^"]+)"/g)) {
        const href = raw.replace(/&amp;/g, "&");
        if (href.startsWith("#")) {
          if (href.length > 1 && !idsOf(file).has(decodeURIComponent(href.slice(1)))) broken.push(`${rel(file)} → ${href}`);
          continue;
        }
        if (!href.startsWith("/") || href.startsWith("//")) continue;
        const url = new URL(href, SITE);
        const target = served(decodeURIComponent(url.pathname));
        if (!target) broken.push(`${rel(file)} → ${href}`);
        else if (url.hash && target.endsWith(".html") && !idsOf(target).has(decodeURIComponent(url.hash.slice(1)))) {
          broken.push(`${rel(file)} → ${href} (anker mangler)`);
        }
      }
    }
    expect(broken).toEqual([]);
  });
});

describe("text for the search index", () => {
  // Pagefind glues adjacent elements together («TemaSjø og kai»), so a label
  // and its value need a space between them in the HTML.
  it.each(htmlFiles().map((f) => [rel(f), f]))("%s keeps dt and dd apart", (_name, file) => {
    const html = read(file);
    expect(html).not.toMatch(/<\/dt><dd/);
    expect(html).not.toMatch(/<\/dd><dt/);
  });
});
