/**
 * Geometry for the illustrated map: a local equirectangular projection
 * (accurate enough for one municipality), smoothed SVG paths, marker
 * de-cluttering, and WGS84 → UTM zone 33 for Norgeskart links.
 */

export type LonLat = [number, number];
export type Frame = [minLon: number, minLat: number, maxLon: number, maxLat: number];

export interface Projection {
  width: number;
  height: number;
  project: (point: LonLat) => [number, number];
}

/** Fits the frame into `width` px, scaling longitude by cos(latitude). */
export function createProjection(frame: Frame, width: number): Projection {
  const [x0, y0, x1, y1] = frame;
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const scale = width / ((x1 - x0) * k);
  const height = Math.round((y1 - y0) * scale);
  return {
    width,
    height,
    project: ([lon, lat]) => [(lon - x0) * k * scale, (y1 - lat) * scale],
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Closed ring → smooth SVG path (Catmull–Rom converted to cubic Béziers).
 * `tension` 0 gives straight segments, 1 the full Catmull–Rom curve.
 */
export function smoothRing(points: [number, number][], tension = 0.5): string {
  const pts = points.slice(0, -1); // drop the repeated closing point
  const n = pts.length;
  if (n < 3) return "";
  const t = tension / 6;
  let d = `M${r1(pts[0][0])},${r1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
    const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
    d += `C${r1(c1[0])},${r1(c1[1])} ${r1(c2[0])},${r1(c2[1])} ${r1(p2[0])},${r1(p2[1])}`;
  }
  return `${d}Z`;
}

/** MultiPolygon (lon/lat) → one SVG path string. */
export function multiPolygonPath(
  coordinates: LonLat[][][],
  projection: Projection,
  tension = 0.5
): string {
  return coordinates
    .flatMap((polygon) => polygon.map((ring) => smoothRing(ring.map(projection.project), tension)))
    .join("");
}

export interface Marker {
  id: string;
  x: number;
  y: number;
  /** Where the marker is drawn after de-cluttering. */
  dx: number;
  dy: number;
}

/**
 * Pushes markers apart until they are at least `minDistance` px from each
 * other (true positions are kept, so a leader line can point back).
 */
export function spreadMarkers(
  points: { id: string; x: number; y: number }[],
  minDistance: number,
  iterations = 60
): Marker[] {
  const markers = points.map((p) => ({ ...p, dx: p.x, dy: p.y }));
  for (let step = 0; step < iterations; step++) {
    let moved = false;
    for (let i = 0; i < markers.length; i++) {
      for (let j = i + 1; j < markers.length; j++) {
        const a = markers[i];
        const b = markers[j];
        let vx = b.dx - a.dx;
        let vy = b.dy - a.dy;
        let dist = Math.hypot(vx, vy);
        if (dist >= minDistance) continue;
        if (dist === 0) {
          vx = 1;
          vy = 0;
          dist = 1;
        }
        const push = (minDistance - dist) / 2;
        a.dx -= (vx / dist) * push;
        a.dy -= (vy / dist) * push;
        b.dx += (vx / dist) * push;
        b.dy += (vy / dist) * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return markers;
}

/**
 * WGS84/ETRS89 latitude and longitude → UTM zone 33N (EUREF89 UTM33,
 * EPSG:25833), the grid Norgeskart uses. Standard transverse Mercator
 * series (Krüger); sub-metre accuracy in Norway.
 */
export function toUtm33(lat: number, lon: number): { north: number; east: number } {
  const a = 6378137;
  const f = 1 / 298.257222101; // GRS80
  const k0 = 0.9996;
  const lon0 = (15 * Math.PI) / 180;
  const n = f / (2 - f);
  const A = (a / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64);
  const alpha = [
    n / 2 - (2 / 3) * n ** 2 + (5 / 16) * n ** 3,
    (13 / 48) * n ** 2 - (3 / 5) * n ** 3,
    (61 / 240) * n ** 3,
  ];
  const phi = (lat * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180 - lon0;
  const e = Math.sqrt(f * (2 - f));
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi)));
  const xiP = Math.atan2(t, Math.cos(lambda));
  const etaP = Math.atanh(Math.sin(lambda) / Math.sqrt(1 + t * t));
  let xi = xiP;
  let eta = etaP;
  for (let j = 1; j <= 3; j++) {
    xi += alpha[j - 1] * Math.sin(2 * j * xiP) * Math.cosh(2 * j * etaP);
    eta += alpha[j - 1] * Math.cos(2 * j * xiP) * Math.sinh(2 * j * etaP);
  }
  return { north: k0 * A * xi, east: 500000 + k0 * A * eta };
}

/** Link that opens the point in Norgeskart with a marker. */
export function norgeskartUrl(lat: number, lon: number, zoom = 15): string {
  const { north, east } = toUtm33(lat, lon);
  const n = north.toFixed(2);
  const e = east.toFixed(2);
  return `https://norgeskart.no/#!?project=norgeskart&layers=1002&zoom=${zoom}&lat=${n}&lon=${e}&markerLat=${n}&markerLon=${e}`;
}
