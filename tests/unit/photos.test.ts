import { describe, expect, it } from "vitest";
import { decadeFacets, neighbours, photoDate, photoOfTheMonth, placeFacets, themeFacets } from "../../src/lib/photos";

const photo = (id: string, decade: number | undefined, themes: any[] = [], places: string[] = []) => ({
  id,
  data: { decade, themes, places, title: id },
});

describe("photo facets", () => {
  const photos = [
    photo("a", 1950, ["kirke"], ["logtun-kirke"]),
    photo("b", 1950, ["skole"]),
    photo("c", 1920, ["kirke"], ["logtun-kirke", "ukjent"]),
    photo("d", undefined),
  ];

  it("counts decades in order", () => {
    expect(decadeFacets(photos)).toEqual([
      { key: 1920, label: "1920-tallet", count: 1 },
      { key: 1950, label: "1950-tallet", count: 2 },
    ]);
  });

  it("counts themes in vocabulary order", () => {
    expect(themeFacets(photos).map((f) => [f.key, f.count])).toEqual([
      ["kirke", 2],
      ["skole", 1],
    ]);
  });

  it("only lists known places", () => {
    expect(placeFacets(photos, new Map([["logtun-kirke", "Logtun kirke"]]))).toEqual([
      { key: "logtun-kirke", label: "Logtun kirke", count: 2 },
    ]);
  });

  it("wraps previous/next at the ends", () => {
    expect(neighbours(photos, "a")).toEqual({ prev: photos[3], next: photos[1] });
    expect(neighbours(photos, "missing")).toBeNull();
  });
});

describe("photoDate", () => {
  it("prefers free-text dating, then years, then decade", () => {
    expect(photoDate({ dateText: "før 1914", year: 1914 })).toBe("før 1914");
    expect(photoDate({ year: 1929, yearEnd: 1931 })).toBe("1929–1931");
    expect(photoDate({ year: 1958, approx: true })).toBe("ca. 1958");
    expect(photoDate({ decade: 1950 })).toBe("1950-tallet");
    expect(photoDate({})).toBeUndefined();
  });
});

describe("photoOfTheMonth", () => {
  it("is stable within a month and changes between months", () => {
    const items = ["a", "b", "c"];
    expect(photoOfTheMonth(items, "2026-12-01")).toBe(photoOfTheMonth(items, "2026-12-31"));
    expect(photoOfTheMonth(items, "2026-12-01")).not.toBe(photoOfTheMonth(items, "2027-01-01"));
    expect(photoOfTheMonth([], "2026-12-01")).toBeUndefined();
  });
});
