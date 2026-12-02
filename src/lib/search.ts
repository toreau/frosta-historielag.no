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
 * Runs a Pagefind search. Results are returned as Pagefind ranks them —
 * including stemmed and multi-word matches, which a literal substring
 * filter used to discard.
 */
export async function executeSearch(
  query: string,
  limit?: number
): Promise<SearchResult[]> {
  const pf = await getPagefind();
  const result = await pf.search(query);
  if (!result?.results?.length) return [];

  const source = limit != null ? result.results.slice(0, limit) : result.results;

  return Promise.all(
    source.map(async (r: any) => {
      const data = await r.data();
      return {
        url: data.url,
        title: data.meta?.title || data.url,
        excerpt: data.excerpt || "",
      };
    })
  );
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
