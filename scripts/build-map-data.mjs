// One-off data prep for the illustrated map on /historie/steder/.
//
// Input:  Kommuner-L.geojson from https://github.com/robhop/fylker-og-kommuner
//         (Kartverket data, CC BY 4.0, clipped to the coastline).
// Output: src/data/kart/frosta.json — Frosta + neighbouring municipalities,
//         clipped to a frame around Frosta, simplified and rounded.
//
// Usage:  node scripts/build-map-data.mjs /path/to/Kommuner-L.geojson
//
// The output is committed; this script only needs to run again if the
// source data or the frame changes. It does not run during the build.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FROSTA = "5036";
const MARGIN = 0.12; // frame = Frosta's bbox grown by 12 % on each side
const TOLERANCE = 0.0001; // Douglas–Peucker tolerance in degrees (~5–10 m); the source is already generalised
const DECIMALS = 5;

const input = process.argv[2];
if (!input) {
  console.error("Usage: node scripts/build-map-data.mjs <Kommuner-L.geojson>");
  process.exit(1);
}

const source = JSON.parse(readFileSync(input, "utf8"));
const polygonsOf = (geometry) =>
  geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;

function bboxOf(polygons) {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const polygon of polygons)
    for (const ring of polygon)
      for (const [x, y] of ring) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
  return [minX, minY, maxX, maxY];
}

const frosta = source.features.find((f) => f.properties.kommunenummer === FROSTA);
if (!frosta) throw new Error("Frosta (5036) not found in input");
const [fx0, fy0, fx1, fy1] = bboxOf(polygonsOf(frosta.geometry));
const dx = (fx1 - fx0) * MARGIN;
const dy = (fy1 - fy0) * MARGIN;
const frame = [fx0 - dx, fy0 - dy, fx1 + dx, fy1 + dy];

// Sutherland–Hodgman clip of one ring against the frame rectangle.
function clipRing(ring, [x0, y0, x1, y1]) {
  const edges = [
    { inside: (p) => p[0] >= x0, cut: (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])] },
    { inside: (p) => p[0] <= x1, cut: (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])] },
    { inside: (p) => p[1] >= y0, cut: (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0] },
    { inside: (p) => p[1] <= y1, cut: (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1] },
  ];
  let output = ring.slice(0, -1); // drop the closing point
  for (const edge of edges) {
    const points = output;
    output = [];
    for (let i = 0; i < points.length; i++) {
      const current = points[i];
      const previous = points[(i + points.length - 1) % points.length];
      if (edge.inside(current)) {
        if (!edge.inside(previous)) output.push(edge.cut(previous, current));
        output.push(current);
      } else if (edge.inside(previous)) {
        output.push(edge.cut(previous, current));
      }
    }
    if (!output.length) return null;
  }
  return output.length >= 3 ? [...output, output[0]] : null;
}

// Douglas–Peucker on an open polyline (iterative, to stay off the stack).
function simplify(points, tolerance) {
  if (points.length < 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop();
    const [ax, ay] = points[first];
    const [bx, by] = points[last];
    const length = Math.hypot(bx - ax, by - ay);
    let maxDistance = 0;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const [px, py] = points[i];
      // A closed ring starts and ends on the same point: measure to that
      // point instead of to a zero-length segment.
      const distance =
        length === 0
          ? Math.hypot(px - ax, py - ay)
          : Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length;
      if (distance > maxDistance) { maxDistance = distance; index = i; }
    }
    if (maxDistance > tolerance && index > 0) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const round = (n) => Number(n.toFixed(DECIMALS));

function prepare(geometry) {
  const polygons = [];
  for (const polygon of polygonsOf(geometry)) {
    const rings = [];
    for (const [i, ring] of polygon.entries()) {
      const clipped = clipRing(ring, frame);
      if (!clipped) { if (i === 0) break; continue; }
      const simplified = simplify(clipped, TOLERANCE).map(([x, y]) => [round(x), round(y)]);
      if (simplified.length >= 4) rings.push(simplified);
      else if (i === 0) break;
    }
    if (rings.length) polygons.push(rings);
  }
  return polygons.length ? { type: "MultiPolygon", coordinates: polygons } : null;
}

const features = [];
for (const feature of source.features) {
  const [x0, y0, x1, y1] = bboxOf(polygonsOf(feature.geometry));
  if (x1 < frame[0] || x0 > frame[2] || y1 < frame[1] || y0 > frame[3]) continue;
  const geometry = prepare(feature.geometry);
  if (!geometry) continue;
  features.push({
    type: "Feature",
    properties: {
      kommunenummer: feature.properties.kommunenummer,
      name: feature.properties.name,
      role: feature.properties.kommunenummer === FROSTA ? "frosta" : "nabo",
    },
    geometry,
  });
}

const output = {
  type: "FeatureCollection",
  attribution: "Kartgrunnlag: © Kartverket (CC BY 4.0), via github.com/robhop/fylker-og-kommuner",
  frame: frame.map(round),
  features,
};

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outFile = join(root, "src/data/kart/frosta.json");
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(output) + "\n");

const points = features.reduce(
  (sum, f) => sum + f.geometry.coordinates.flat(2).length, 0);
console.log(
  `Wrote ${outFile}: ${features.length} municipalities (${features
    .map((f) => f.properties.name)
    .join(", ")}), ${points} points, frame ${output.frame.join(", ")}`
);
