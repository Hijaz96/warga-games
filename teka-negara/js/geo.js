// Teka Negara's geography: the map's TopoJSON decoded into country outlines (in degrees), each
// country's centre and size (where the camera looks and how close it comes), and the distance and
// direction between two countries for a wrong guess. Pure, so tests/geo.test.mjs checks it on
// the real map.
import { PART_OF } from './countries.js';

const RAD = Math.PI / 180;

/**
 * The TopoJSON's countries as shapes: [{ id (the map's name, or the country it is part of),
 * polygons: [[outer, ...holes]] }], each ring a closed list of [lng, lat].
 */
export function decodeTopology(topo, object = 'countries') {
  const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
  const arcs = topo.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; });
  });
  const arcAt = (i) => (i >= 0 ? arcs[i] : arcs[~i].slice().reverse());
  const ring = (ids) => {
    const pts = [];
    ids.forEach((id, k) => { const a = arcAt(id); for (let j = k ? 1 : 0; j < a.length; j++) pts.push(a[j]); });
    return unwrap(pts);
  };
  const byId = new Map();
  for (const g of topo.objects[object].geometries) {
    const name = g.properties?.name;
    if (!name) continue;
    const polygons = g.type === 'Polygon' ? [g.arcs.map(ring)] : g.type === 'MultiPolygon' ? g.arcs.map((p) => p.map(ring)) : [];
    const id = PART_OF[name] ?? name;
    if (!byId.has(id)) byId.set(id, { id, polygons: [] });
    byId.get(id).polygons.push(...polygons);
  }
  return [...byId.values()];
}

/**
 * A ring made continuous across the 180° meridian: a step of more than 180° in longitude is
 * taken the short way, so Russia's far east runs on past 180 instead of jumping back to −180
 * (lng may then be over 180; drawing repeats each shape 360° either side). A ring that crosses
 * once, round a pole (Antarctica), is closed over that pole.
 */
export function unwrap(ring) {
  const out = [ring[0].slice()];
  let shift = 0, crossings = 0;
  for (let i = 1; i < ring.length; i++) {
    const d = ring[i][0] - ring[i - 1][0];
    if (d > 180) { shift -= 360; crossings++; } else if (d < -180) { shift += 360; crossings++; }
    out.push([ring[i][0] + shift, ring[i][1]]);
  }
  if (crossings % 2) {
    const pole = out.reduce((s, p) => s + p[1], 0) < 0 ? -90 : 90;
    const last = out[out.length - 1], first = out[0];
    out.push([last[0], pole], [first[0], pole], first.slice());
  }
  return out;
}

/** −180 ≤ lng < 180. */
export const wrapLng = (lng) => ((((lng + 180) % 360) + 360) % 360) - 180;

/** A ring's area (square degrees, shrunk by cos(lat) as on the globe) and centroid. */
function ringInfo(ring) {
  let a = 0, cx = 0, cy = 0;
  const lat0 = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  const k = Math.cos(lat0 * RAD);
  for (let i = 0, n = ring.length - 1; i < n; i++) {
    const [x0, y0] = ring[i], [x1, y1] = ring[i + 1];
    const cross = x0 * y1 - x1 * y0;
    a += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  if (Math.abs(a) < 1e-12) return { area: 0, lng: ring[0][0], lat: ring[0][1] };
  return { area: Math.abs(a / 2) * k, lng: cx / (3 * a), lat: cy / (3 * a) };
}

/**
 * Where to look and how close: the centre of the country's largest piece; the size (degrees,
 * the larger of height and width on the globe) of its main pieces, those at least MAIN of the
 * largest, so Indonesia's islands all count but not Alaska, French Guiana or Svalbard.
 */
export const MAIN = 0.25;
export function shapeInfo(shape) {
  const parts = shape.polygons.map((p) => ({ ...ringInfo(p[0]), ring: p[0] })).sort((a, b) => b.area - a.area);
  if (!parts.length) return { lat: 0, lng: 0, span: 10, area: 0 };
  const big = parts[0];
  let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
  for (const part of parts) {
    if (part.area < big.area * MAIN) continue;
    for (const [lng, lat] of part.ring) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    }
  }
  const mid = (minLat + maxLat) / 2;
  const span = Math.max(maxLat - minLat, (maxLng - minLng) * Math.cos(mid * RAD), 0.3);
  return { lat: big.lat, lng: wrapLng(big.lng), span, area: parts.reduce((s, p) => s + p.area, 0), bbox: [minLng, minLat, maxLng, maxLat] };
}

/** Each shape with `box`: [minLng, minLat, maxLng, maxLat] over all its rings (for drawing). */
export function withBoxes(shapes) {
  for (const s of shapes) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const poly of s.polygons) for (const ring of poly) for (const [lng, lat] of ring) {
      if (lng < a) a = lng; if (lat < b) b = lat; if (lng > c) c = lng; if (lat > d) d = lat;
    }
    s.box = [a, b, c, d];
  }
  return shapes;
}

/** Great-circle distance in km. */
export function distanceKm(a, b) {
  const dLat = (b.lat - a.lat) * RAD, dLng = (b.lng - a.lng) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** The initial compass bearing from a to b, degrees from north. */
export function bearing(a, b) {
  const p1 = a.lat * RAD, p2 = b.lat * RAD, dl = (b.lng - a.lng) * RAD;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

export const DIRECTIONS = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
export const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
/** Which of the 8 compass points a bearing is nearest (an index into DIRECTIONS and ARROWS). */
export const compass = (deg) => Math.round(deg / 45) % 8;
