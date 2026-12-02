import { describe, expect, it } from "vitest";
import { NAV, RESERVED_SLUGS, crumbs, isActive, routes } from "../../src/lib/routes";

describe("routes", () => {
  it("builds trailing-slash paths", () => {
    const paths = [
      routes.history(),
      routes.article("samlinger"),
      routes.place("tinghaugen"),
      routes.photo("neset-skole"),
      routes.photosByDecade(1950),
      routes.photosByTheme("kirke"),
      routes.photosByPlace("logtun-kirke"),
      routes.newsItem("x"),
      routes.event("x"),
      routes.productCategory("smykker"),
      routes.aboutPage("heder-og-aere"),
      routes.report("arsmelding-2025"),
    ];
    for (const p of paths) expect(p).toMatch(/^\/.*\/$/);
    expect(routes.eventCalendar("arsmote")).toBe("/hva-skjer/arsmote.ics");
    expect(routes.rss()).toBe("/rss.xml");
  });

  it("encodes search queries", () => {
    expect(routes.search()).toBe("/sok/");
    expect(routes.search("Logtun kirke & co")).toBe("/sok/?q=Logtun%20kirke%20%26%20co");
  });

  it("has six unique top-level nav items", () => {
    expect(NAV).toHaveLength(6);
    expect(new Set(NAV.map((n) => n.href)).size).toBe(6);
  });

  it("marks the current section active", () => {
    expect(isActive(routes.history(), "/historie/steder/tinghaugen/")).toBe(true);
    expect(isActive(routes.history(), "/historie")).toBe(true);
    expect(isActive(routes.photos(), "/historie/")).toBe(false);
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/", "/historie/")).toBe(false);
    // Events and reports live outside their section prefix.
    expect(isActive(routes.current(), "/hva-skjer/arsmote-2026/")).toBe(true);
    expect(isActive(routes.about(), "/arsmeldinger/")).toBe(true);
  });

  it("starts breadcrumbs at the front page", () => {
    expect(crumbs({ label: "Historie", href: "/historie/" })).toEqual([
      { label: "Forside", href: "/" },
      { label: "Historie", href: "/historie/" },
    ]);
  });

  it("reserves the fixed sub-route names", () => {
    expect(RESERVED_SLUGS.pages).toContain("tidslinje");
    expect(RESERVED_SLUGS.photos).toEqual(expect.arrayContaining(["tiar", "tema", "sted"]));
  });
});
