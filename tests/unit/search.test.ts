import { describe, expect, it } from "vitest";
import { isRelevantMatch, readableUrl, sectionHits, type MatchData, type PageData } from "../../src/lib/search";

/** A Pagefind result whose marked words are the ones in [brackets]. */
function hit(text: string, meta: MatchData["meta"] = {}): MatchData {
  const words = text.split(" ");
  return {
    content: words.map((word) => word.replace(/^\[|\]$/g, "")).join(" "),
    locations: words.flatMap((word, i) => (word.startsWith("[") ? [i] : [])),
    meta,
  };
}

describe("isRelevantMatch", () => {
  it("drops Pagefind's fallback to a short prefix of an unknown word", () => {
    // «aursand» isn't indexed, so Pagefind matches «a» — and, ignoring diacritics, «å».
    expect(isRelevantMatch("aursand", hit("Det er godt [å] se så mange"))).toBe(false);
    expect(isRelevantMatch("aursand", hit("Redigert av [A.] Hansen"))).toBe(false);
    expect(isRelevantMatch("aursand frosta", hit("[Frosta] er fint [å] besøke"))).toBe(false);
  });

  it("keeps inflected forms the stemmer matches", () => {
    expect(isRelevantMatch("kirkene", hit("Logtun [kirke.] og [kirkegården]"))).toBe(true);
    expect(isRelevantMatch("logtun kirke", hit("[Logtun] [kirke] ble gjenåpnet"))).toBe(true);
  });

  it("matches words with æøå, typed with or without them", () => {
    expect(isRelevantMatch("årsmøte", hit("Innkalling til [årsmøtet] i mars"))).toBe(true);
    expect(isRelevantMatch("asholmen", hit("Båt ved [Åsholmen]"))).toBe(true);
    expect(isRelevantMatch("arsmote", hit("Referat fra [Årsmøte] 2025"))).toBe(true);
    expect(isRelevantMatch("år", hit("For hundre [år] siden"))).toBe(true);
    expect(isRelevantMatch("100-år", hit("Laget feiret [100-årsjubileum.]"))).toBe(true);
  });

  it("checks metadata hits (title, image file name) the same way", () => {
    const photo = { title: "Øyanmoen 1923", image: "/_astro/oyanmoen-1923.PAqXVQlQ_Z7BhAS.webp" };
    expect(isRelevantMatch("oyanmoen", hit("Bildet viser skolen", photo))).toBe(true);
    // A fallback to «z» that only matched the image hash is noise.
    expect(isRelevantMatch("zebra", hit("Bildet viser skolen", photo))).toBe(false);
  });
});

describe("sectionHits", () => {
  const content = "Tidslinje ca. 900 Frostatinget samles 1924 Historielaget stiftes med Hans A. Vold 1952 Hans A. Vold får medalje Vold";
  const words = content.split(" "); // «Vold» is word 11, 15 and 18
  const at = (...targets: string[]) => targets.map((t) => words.indexOf(t));
  const timeline = (subs: PageData["sub_results"]): PageData => ({
    url: "/historie/tidslinje/",
    content,
    locations: words.flatMap((w, i) => (w === "Vold" ? [i] : [])),
    meta: { title: "Tidslinje" },
    excerpt: "side",
    sub_results: subs,
  });

  it("links each matching section to its heading, most matches first", () => {
    const stiftes = { title: "1924 Historielaget stiftes", url: "/historie/tidslinje/#historielaget-stiftes", excerpt: "a", locations: [11] };
    const medalje = { title: "1952 Hans A. Vold får medalje", url: "/historie/tidslinje/#medalje", excerpt: "b", locations: [15, 18] };
    expect(sectionHits("Vold", timeline([stiftes, medalje]))).toEqual([
      { url: "/historie/tidslinje/#medalje", title: "Tidslinje › 1952 Hans A. Vold får medalje", excerpt: "b" },
      { url: "/historie/tidslinje/#historielaget-stiftes", title: "Tidslinje › 1924 Historielaget stiftes", excerpt: "a" },
    ]);
  });

  it("uses the page title for the part before the first heading", () => {
    const intro = { title: "Tidslinje", url: "/historie/tidslinje/", excerpt: "intro", locations: [11] };
    expect(sectionHits("Vold", timeline([intro]))).toEqual([{ url: "/historie/tidslinje/", title: "Tidslinje", excerpt: "intro" }]);
  });

  it("skips sections whose only matches are prefix noise, and falls back to the page", () => {
    const noise = { title: "ca. 900 Frostatinget", url: "/historie/tidslinje/#frostatinget", excerpt: "x", locations: at("ca.") };
    expect(sectionHits("cabaret", timeline([noise]))).toEqual([{ url: "/historie/tidslinje/", title: "Tidslinje", excerpt: "side" }]);
  });

  it("lists at most three sections of one page", () => {
    const subs = [1, 2, 3, 4].map((n) => ({ title: `S${n}`, url: `/historie/tidslinje/#s${n}`, excerpt: "", locations: [11] }));
    expect(sectionHits("Vold", timeline(subs))).toHaveLength(3);
  });
});

describe("result addresses", () => {
  it("shows Norwegian letters instead of percent codes", () => {
    expect(readableUrl("/om-oss/heder-og-aere/#for-%C3%A6resmedlemskapet")).toBe("/om-oss/heder-og-aere/#for-æresmedlemskapet");
    expect(readableUrl("/bad/%E0%A4%A")).toBe("/bad/%E0%A4%A");
  });
});
