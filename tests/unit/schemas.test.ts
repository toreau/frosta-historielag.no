import { describe, expect, it } from "vitest";
import { z } from "astro/zod";
import * as schemas from "../../src/lib/content-schemas";

const image = () => z.string().min(1);

describe("content schemas", () => {
  it("treats empty optional CMS fields as absent", () => {
    const result = schemas.news(image).parse({
      title: "Nyhet",
      date: "2026-01-01",
      ingress: "En kort ingress om saken.",
      imageCaption: "",
      places: null,
    });
    expect(result.imageCaption).toBeUndefined();
    expect(result.places).toEqual([]);
    expect(result.published).toBe(true);
  });

  it("stores YAML dates as YYYY-MM-DD", () => {
    const result = schemas.events(image).parse({ title: "Møte", date: new Date("2026-02-26T00:00:00Z"), startTime: "18.00" });
    expect(result.date).toBe("2026-02-26");
    expect(result.startTime).toBe("18:00");
  });

  it("requires alt text whenever there is an image", () => {
    const result = schemas.news(image).safeParse({
      title: "Nyhet",
      date: "2026-01-01",
      ingress: "En kort ingress om saken.",
      image: "bilde.webp",
    });
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain("imageAlt");
  });

  it("derives the decade of a photo from its year", () => {
    const photo = schemas.photos(image).parse({ title: "Bilde", image: "a.jpg", alt: "Et bilde", year: 1958 });
    expect(photo.decade).toBe(1950);
    const decadeOnly = schemas.photos(image).parse({ title: "Bilde", image: "a.jpg", alt: "Et bilde", decade: 1950 });
    expect(decadeOnly.decade).toBe(1950);
  });

  it("rejects unknown photo themes", () => {
    expect(schemas.photos(image).safeParse({ title: "Bilde", image: "a.jpg", alt: "Et bilde", themes: ["ukjent"] }).success).toBe(false);
  });

  it("parses map points from the CMS and keeps them inside Frosta", () => {
    const place = (location: string) =>
      schemas.places(image).safeParse({ name: "Sted", type: "kulturminne", location, showOnMap: true });
    const ok = place('{"type":"Point","coordinates":[10.70414,63.56845]}');
    expect(ok.success && ok.data.location).toEqual({ lat: 63.56845, lon: 10.70414 });
    expect(place('{"type":"Point","coordinates":[63.56845,10.70414]}').success).toBe(false); // swapped
    expect(place("ikke json").success).toBe(false);
    expect(schemas.places(image).safeParse({ name: "Sted", type: "kulturminne", showOnMap: true }).success).toBe(false);
  });

  it("requires a source for every timeline entry", () => {
    expect(schemas.timeline(image).safeParse({ year: 1924, title: "Stiftet" }).success).toBe(false);
    expect(schemas.timeline(image).safeParse({ year: -1500, approx: true, title: "Helleristninger", source: "Historiesiden" }).success).toBe(true);
  });

  it("leaves out the price for «Pris på forespørsel»", () => {
    expect(schemas.products(image).parse({ name: "Bok", category: "div-boker" }).price).toBeUndefined();
    expect(schemas.products(image).safeParse({ name: "Bok", category: "div-boker", price: 0 }).success).toBe(false);
  });

  it("reads a YAML timestamp in a free-text field back as text", () => {
    // Sveltia writes 1955-06-17 unquoted; Astro's YAML parser turns it into a Date.
    const photo = schemas.photos(image).parse({ title: "Bilde", image: "a.jpg", alt: "Et bilde", dateText: new Date("1955-06-17") });
    expect(photo.dateText).toBe("1955-06-17");
    expect(schemas.asText(new Date("2026-01-02T10:30:00Z"))).toBe("2026-01-02 10:30:00");
    expect(schemas.asText("før 1914")).toBe("før 1914");
  });

  it("rejects an event that ends before it starts", () => {
    const base = { title: "Møte", date: "2027-06-12" };
    expect(schemas.events(image).safeParse({ ...base, endDate: "2027-06-11" }).success).toBe(false);
    expect(schemas.events(image).safeParse({ ...base, endDate: "2027-06-14" }).success).toBe(true);
  });
});
