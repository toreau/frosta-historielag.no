import { describe, expect, it } from "vitest";
import { isRelevantMatch, type MatchData } from "../../src/lib/search";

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
