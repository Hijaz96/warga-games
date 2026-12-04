import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeTopology, unwrap, wrapLng, shapeInfo, withBoxes, distanceKm, bearing, compass, DIRECTIONS } from '../js/geo.js';
import { COUNTRIES } from '../js/countries.js';

const topo = JSON.parse(readFileSync(new URL('../data/countries-50m.json', import.meta.url)));
const shapes = withBoxes(decodeTopology(topo));
const byId = new Map(shapes.map((s) => [s.id, s]));
const info = (id) => shapeInfo(byId.get(id));

test('the map decodes to a shape for every country, with closed rings', () => {
  for (const c of COUNTRIES) {
    const s = byId.get(c.id);
    assert.ok(s?.polygons.length, c.id);
    for (const poly of s.polygons) for (const ring of poly) assert.ok(ring.length >= 4, `${c.id}: ring of ${ring.length}`);
  }
  assert.ok(!byId.has('Somaliland') && !byId.has('N. Cyprus'), 'pieces merged into their country');
});

test('no ring jumps across the 180° meridian after unwrapping (except along a pole it is closed over)', () => {
  for (const s of shapes) for (const poly of s.polygons) for (const ring of poly) {
    for (let i = 1; i < ring.length; i++) {
      const atPole = Math.abs(ring[i][1]) === 90 && ring[i][1] === ring[i - 1][1];
      assert.ok(atPole || Math.abs(ring[i][0] - ring[i - 1][0]) <= 180, s.id);
    }
  }
});

test('unwrap: a ring crossing 180° runs on past it; one round a pole is closed over the pole', () => {
  assert.deepEqual(unwrap([[170, 0], [-170, 0], [-170, 10], [170, 10], [170, 0]]).map((p) => p[0]), [170, 190, 190, 170, 170]);
  const polar = unwrap([[-120, -70], [0, -75], [120, -70], [-120, -70]]);
  assert.deepEqual(polar.slice(0, 4).map((p) => p[0]), [-120, 0, 120, 240]);
  assert.equal(polar.at(-2)[1], -90);
  assert.deepEqual(polar.at(-1), polar[0]);
});

test('wrapLng keeps a longitude in [−180, 180)', () => {
  assert.equal(wrapLng(190), -170);
  assert.equal(wrapLng(-190), 170);
  assert.equal(wrapLng(180), -180);
  assert.equal(wrapLng(45), 45);
});

test('centres and sizes: Russia and Fiji across 180°, Indonesia whole, tiny Singapore', () => {
  const ru = info('Russia');
  assert.ok(ru.lat > 55 && ru.lat < 68 && ru.lng > 80 && ru.lng < 115, `Russia ${ru.lat}, ${ru.lng}`);
  assert.ok(ru.span > 50 && ru.span < 120, `Russia span ${ru.span}`);
  const fj = info('Fiji');
  assert.ok(Math.abs(fj.lat + 17.8) < 1.5 && Math.abs(Math.abs(fj.lng) - 178) < 3, `Fiji ${fj.lat}, ${fj.lng}`);
  assert.ok(fj.span < 6, `Fiji span ${fj.span}`);
  const sg = info('Singapore');
  assert.ok(Math.abs(sg.lat - 1.35) < 0.5 && Math.abs(sg.lng - 103.8) < 0.5);
  assert.ok(sg.span <= 1);
  const id = info('Indonesia');
  assert.ok(id.span > 25, `Indonesia span ${id.span}`);
  const us = info('United States of America');
  assert.ok(us.lng > -110 && us.lng < -85, 'the USA looks at its lower 48, not Alaska');
  for (const c of COUNTRIES) {
    const p = info(c.id);
    assert.ok(Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.span > 0, c.id);
    assert.ok(p.lng >= -180 && p.lng < 180, `${c.id} lng ${p.lng}`);
  }
});

test('distance and direction from a wrong guess', () => {
  const my = info('Malaysia'), jp = info('Japan');
  const km = distanceKm(my, jp);
  assert.ok(km > 3800 && km < 5000, `${km} km`);
  assert.equal(DIRECTIONS[compass(bearing(my, jp))], 'Timur Laut');
  assert.equal(distanceKm(my, my), 0);
  assert.equal(DIRECTIONS[compass(0)], 'Utara');
  assert.equal(DIRECTIONS[compass(359)], 'Utara');
  assert.equal(DIRECTIONS[compass(180)], 'Selatan');
  assert.equal(DIRECTIONS[compass(270)], 'Barat');
});
