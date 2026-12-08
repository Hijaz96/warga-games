import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../shared/vendor/three.module.min.js';
import { latLngToXYZ } from '../js/globe.js';

test('latLngToXYZ puts a place where the sphere draws its texture', () => {
  // SphereGeometry: u = 0 at the texture's left edge (lng −180), v = 1 at the top (lat 90).
  const g = new THREE.SphereGeometry(1, 72, 36);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    if (v <= 0.001 || v >= 0.999) continue; // the poles
    const lng = u * 360 - 180, lat = v * 180 - 90;
    const [x, y, z] = latLngToXYZ(lat, lng);
    assert.ok(Math.abs(x - pos.getX(i)) < 1e-6 && Math.abs(y - pos.getY(i)) < 1e-6 && Math.abs(z - pos.getZ(i)) < 1e-6, `vertex ${i}`);
  }
});

test('north is up and lng 0 faces +x', () => {
  const [, y] = latLngToXYZ(90, 0);
  assert.ok(Math.abs(y - 1) < 1e-9);
  const [x] = latLngToXYZ(0, 0);
  assert.ok(Math.abs(x - 1) < 1e-9);
});
