import { describe, expect, it } from "vitest";
import {
  createProjection,
  multiPolygonPath,
  norgeskartUrl,
  smoothRing,
  spreadMarkers,
  toUtm33,
  type Frame,
} from "../../src/lib/geo";
import mapData from "../../src/data/kart/frosta.json";

describe("toUtm33", () => {
  // Reference values from Kartverket's place-name API (EPSG:4258 and EPSG:25833).
  const references = [
    { name: "Tinghaugen", lat: 63.56845, lon: 10.70414, north: 7056089.66221, east: 286766.56636 },
    { name: "Frosta kirke", lat: 63.5872, lon: 10.75395, north: 7058010.37489, east: 289374.94166 },
    { name: "Åsholmen", lat: 63.66977, lon: 10.87447, north: 7066805.15799, east: 295940.49267 },
  ];

  for (const ref of references) {
    it(`matches Kartverket within 1 m for ${ref.name}`, () => {
      const { north, east } = toUtm33(ref.lat, ref.lon);
      expect(Math.abs(north - ref.north)).toBeLessThan(1);
      expect(Math.abs(east - ref.east)).toBeLessThan(1);
    });
  }

  it("builds a Norgeskart link with a marker", () => {
    const url = new URL(norgeskartUrl(63.56845, 10.70414));
    expect(url.host).toBe("norgeskart.no");
    expect(url.hash).toContain("markerLat=7056089");
    expect(url.hash).toContain("markerLon=28676");
  });
});

describe("map projection", () => {
  const projection = createProjection(mapData.frame as Frame, 1000);

  it("fits the frame into the viewBox", () => {
    const [x0, y0, x1, y1] = mapData.frame;
    expect(projection.project([x0, y1])).toEqual([0, 0]);
    const [x, y] = projection.project([x1, y0]);
    expect(x).toBeCloseTo(1000, 6);
    expect(y).toBeCloseTo(projection.height, 0);
    // Longitude is compressed by cos(latitude) at ~63.6°N.
    expect(projection.height / projection.width).toBeGreaterThan(0.6);
  });

  it("draws Frosta as a closed, smoothed path", () => {
    const frosta = mapData.features.find((f) => f.properties.role === "frosta")!;
    const d = multiPolygonPath(frosta.geometry.coordinates as [number, number][][][], projection);
    expect(d.startsWith("M")).toBe(true);
    expect(d.endsWith("Z")).toBe(true);
    expect(d).toContain("C");
  });

  it("returns nothing for degenerate rings", () => {
    expect(smoothRing([[0, 0], [1, 1], [0, 0]])).toBe("");
  });

  it("credits Kartverket in the data", () => {
    expect(mapData.attribution).toMatch(/Kartverket/);
  });
});

describe("spreadMarkers", () => {
  it("pushes overlapping markers apart but keeps true positions", () => {
    const markers = spreadMarkers(
      [
        { id: "a", x: 100, y: 100 },
        { id: "b", x: 104, y: 100 },
        { id: "c", x: 500, y: 500 },
      ],
      30
    );
    const [a, b, c] = markers;
    expect(Math.hypot(b.dx - a.dx, b.dy - a.dy)).toBeGreaterThanOrEqual(29.9);
    expect([a.x, a.y]).toEqual([100, 100]);
    expect([c.dx, c.dy]).toEqual([500, 500]);
  });
});
