// Karom in 3D (Three.js from shared/vendor): a carrom board of light plywood with its markings,
// a teak frame with rounded corners, and the men, the Queen and the striker. The rules and
// physics (js/rules.js) move the pieces; this file draws them, takes the player's input (slide
// the striker along the baseline; press it, pull back and let go to shoot) and shows the guide.
// It only redraws when something changed.
/* global Path2D */
import * as THREE from '../../shared/vendor/three.module.min.js';
import {
  HALF, PIECE_R, STRIKER_R, POCKET_R, POCKET_AT, POCKETS, BASE_Z, BASE_HALF, BAND,
  WHITE, BLACK, QUEEN, STRIKER, P1, castPath,
} from './rules.js';

const FRAME = 1.5; // the frame's width round the playing surface
const FRAME_H = 0.55; // how far it stands above the surface
const POCKET_DEPTH = 0.5; // the plywood's thickness: how far a piece drops into a pocket
const H = { man: 0.22, striker: 0.26 }; // thickness
const PULL_PX = 150; // a pull this long (less near the screen's edge) is full power
const PULL_MIN = 70;
const EDGE = 28; // keep clear of the bottom edge, where the phone's own gestures start
const MOVE_PX = 6;
// Pressing the striker: a move this far (px) decides it. Mostly along the baseline, the striker
// slides; any other way, it aims. Held still this long (ms), it is picked up to slide.
const DECIDE_PX = 10, HOLD_MS = 380;
// A piece going into a pocket. It goes over the edge the way it was moving, tips down on the
// hole's side as it loses the rim, and drops: `g` (units/s², slowed from life so the drop reads
// on screen, about 0.17 s), `drag` how fast the rim and the pocket's wall take its speed away,
// `tip` the most it leans (radians), `rest` seconds at the bottom before it goes.
const SINK = { g: 34, drag: 7, tip: 0.85, rest: 0.12 };
// A weaker phone (little memory or few cores, where the browser says): a smaller shadow map, fewer
// pixels and a slower pulse round the striker, so it stays smooth and cool.
const LOW = (navigator.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4;

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}
function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- the board ----------

/** The playing surface: pale plywood with its grain, the four pockets and the markings. */
function boardTexture() {
  const S = 2048;
  const [c, g] = canvas(S, S);
  const k = S / (2 * HALF); // pixels a unit
  const X = (x) => S / 2 + x * k;
  const base = g.createRadialGradient(S / 2, S / 2, 80, S / 2, S / 2, S * 0.72);
  base.addColorStop(0, '#f6e2c0');
  base.addColorStop(0.7, '#ecd09f');
  base.addColorStop(1, '#ddbc88');
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  // Long, faint grain.
  for (let i = 0; i < 260; i++) {
    const y0 = Math.random() * S, amp = 2 + Math.random() * 8, ph = Math.random() * 6.3;
    g.strokeStyle = Math.random() < 0.75 ? '#9a6a35' : '#fff3da';
    g.globalAlpha = 0.03 + Math.random() * 0.06;
    g.lineWidth = 1 + Math.random() * 3;
    g.beginPath();
    for (let x = 0; x <= S; x += 16) {
      const y = y0 + Math.sin((x / S) * Math.PI * 2 + ph) * amp;
      if (x) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  const ink = '#2a1d14', red = '#c0281f';

  // The centre: an outer circle, a ring of petals, and the Queen's red spot.
  const outer = 2.55 * k;
  g.lineWidth = 5;
  g.strokeStyle = ink;
  g.beginPath(); g.arc(S / 2, S / 2, outer, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2.5;
  g.beginPath(); g.arc(S / 2, S / 2, outer + 12, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI * 2) / 16, b = a + Math.PI / 16, c2 = a - Math.PI / 16;
    g.beginPath();
    g.moveTo(S / 2 + Math.cos(a) * outer * 0.92, S / 2 + Math.sin(a) * outer * 0.92);
    g.lineTo(S / 2 + Math.cos(b) * outer * 0.42, S / 2 + Math.sin(b) * outer * 0.42);
    g.lineTo(S / 2, S / 2);
    g.lineTo(S / 2 + Math.cos(c2) * outer * 0.42, S / 2 + Math.sin(c2) * outer * 0.42);
    g.closePath();
    g.fillStyle = i % 2 ? 'rgba(42, 29, 20, 0.78)' : 'rgba(192, 40, 31, 0.78)';
    g.fill();
  }
  g.fillStyle = red;
  g.beginPath(); g.arc(S / 2, S / 2, PIECE_R * k * 1.05, 0, Math.PI * 2); g.fill();
  g.lineWidth = 3;
  g.strokeStyle = '#fff3da';
  g.stroke();

  // Each side: the baseline's two lines, ending in red circles, and the foul arrow to the
  // pocket on its left, with its arc.
  for (let side = 0; side < 4; side++) {
    g.save();
    g.translate(S / 2, S / 2);
    g.rotate((side * Math.PI) / 2);
    const z = BASE_Z * k, half = (BASE_HALF + STRIKER_R * 0.15) * k, band = BAND * k;
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(-half, z - band); g.lineTo(half, z - band); g.stroke();
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(-half, z + band); g.lineTo(half, z + band); g.stroke();
    for (const x of [-half, half]) {
      g.fillStyle = red;
      g.beginPath(); g.arc(x, z, band, 0, Math.PI * 2); g.fill();
      g.lineWidth = 3;
      g.strokeStyle = ink;
      g.stroke();
      g.fillStyle = '#fff3da';
      g.beginPath(); g.arc(x, z, band * 0.32, 0, Math.PI * 2); g.fill();
    }
    g.rotate(Math.PI / 4);
    const a0 = outer * 1.3, a1 = (POCKET_AT * Math.SQRT2 - POCKET_R * 1.9) * k;
    g.strokeStyle = ink;
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(a0, 0); g.lineTo(a1, 0); g.stroke();
    g.beginPath(); g.moveTo(a1, 0); g.lineTo(a1 - 24, -12); g.moveTo(a1, 0); g.lineTo(a1 - 24, 12); g.stroke();
    g.beginPath(); g.arc(a0 + 40, 0, 40, Math.PI * 0.62, Math.PI * 1.38); g.stroke();
    g.restore();
  }

  // The pockets: dark holes with a soft rim.
  for (const p of POCKETS) {
    const x = X(p.x), y = X(p.z), r = POCKET_R * k;
    const rim = g.createRadialGradient(x, y, r * 0.8, x, y, r * 1.18);
    rim.addColorStop(0, 'rgba(20, 12, 6, 0.9)');
    rim.addColorStop(1, 'rgba(120, 80, 40, 0)');
    g.fillStyle = rim;
    g.beginPath(); g.arc(x, y, r * 1.18, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0b0705';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return texture(c);
}

/** Warm teak for the frame, long grain along it: darker than the plywood, but well clear of the
 *  dark room round the board. */
function frameTexture() {
  const [c, g] = canvas(512, 128);
  g.fillStyle = '#9c5a2b';
  g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 90; i++) {
    g.globalAlpha = 0.08 + Math.random() * 0.14;
    g.fillStyle = Math.random() < 0.7 ? '#5e2f14' : '#c8844a';
    g.fillRect(0, Math.random() * 128, 512, 1 + Math.random() * 3);
  }
  g.globalAlpha = 1;
  const t = texture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------- carved lettering on the frame ----------

const CARVE = { w: 16, h: 1, px: 2048, py: 128 }; // a strip along one edge of the frame, in units and pixels
const CARVE_FONT = (size) => `700 ${size}px Lexend, system-ui, sans-serif`;

/** A small seeded random (0–1), so the same text is always carved the same way. */
function seededRandom(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 2 ** 32; };
}

/** The letters, white on clear, each a little crooked, high or low, big or small, unevenly spaced. */
function letterMask(text, W, Hh, rnd) {
  const [m, g] = canvas(W, Hh);
  let size = 84;
  const spacing = (sz) => sz * 0.12;
  const widthAt = (sz) => {
    g.font = CARVE_FONT(sz);
    return [...text].reduce((w, ch) => w + g.measureText(ch).width + spacing(sz), -spacing(sz));
  };
  while (size > 30 && widthAt(size) > W * 0.84) size -= 2;
  g.font = CARVE_FONT(size);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  let x = (W - widthAt(size)) / 2;
  for (const ch of text) {
    const w = g.measureText(ch).width;
    if (ch.trim()) {
      g.save();
      g.translate(x + w / 2, Hh / 2 + size * 0.04 + (rnd() - 0.5) * size * 0.1);
      g.rotate((rnd() - 0.5) * 0.14);
      const k = 1 + (rnd() - 0.5) * 0.1;
      g.scale(k, k);
      g.fillText(ch, -w / 2, 0);
      g.restore();
    }
    x += w + spacing(size) + (rnd() - 0.5) * size * 0.06;
  }
  return m;
}

/**
 * The outlines of a mask as closed loops of points (marching squares on every `step`-th pixel),
 * in canvas pixels. Holes (the middle of an A or an O) are loops too: filled even-odd, they stay open.
 */
function outlines(mask, step) {
  const W = mask.width, Hh = mask.height;
  const data = mask.getContext('2d').getImageData(0, 0, W, Hh).data;
  const gw = Math.ceil(W / step) + 2, gh = Math.ceil(Hh / step) + 2; // a clear border all round
  const on = new Uint8Array(gw * gh);
  for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) {
    const px = Math.min(W - 1, (x - 1) * step), py = Math.min(Hh - 1, (y - 1) * step);
    on[y * gw + x] = data[(py * W + px) * 4 + 3] > 128 ? 1 : 0;
  }
  // Each cell's crossings, joined at the middles of its edges (in doubled grid units, so they're whole).
  const T = (x, y) => [2 * x + 1, 2 * y], R = (x, y) => [2 * x + 2, 2 * y + 1];
  const B = (x, y) => [2 * x + 1, 2 * y + 2], L = (x, y) => [2 * x, 2 * y + 1];
  const CASES = { 1: [[L, B]], 2: [[B, R]], 3: [[L, R]], 4: [[T, R]], 5: [[T, L], [B, R]], 6: [[T, B]], 7: [[T, L]], 8: [[T, L]],
    9: [[T, B]], 10: [[T, R], [L, B]], 11: [[T, R]], 12: [[L, R]], 13: [[B, R]], 14: [[L, B]] };
  const key = ([a, b]) => b * 8192 + a;
  const links = new Map();
  const link = (p, q) => {
    const kp = key(p), kq = key(q);
    if (!links.has(kp)) links.set(kp, { p, n: [] });
    if (!links.has(kq)) links.set(kq, { p: q, n: [] });
    links.get(kp).n.push(kq);
    links.get(kq).n.push(kp);
  };
  for (let y = 0; y < gh - 1; y++) for (let x = 0; x < gw - 1; x++) {
    const c = on[y * gw + x] * 8 + on[y * gw + x + 1] * 4 + on[(y + 1) * gw + x + 1] * 2 + on[(y + 1) * gw + x];
    for (const [a, b] of CASES[c] ?? []) link(a(x, y), b(x, y));
  }
  const loops = [];
  const seen = new Set();
  for (const [k0, node] of links) {
    if (seen.has(k0)) continue;
    const loop = [];
    let prev = -1, k = k0, cur = node;
    while (cur && !seen.has(k)) {
      seen.add(k);
      loop.push([((cur.p[0] / 2 - 1) * step), ((cur.p[1] / 2 - 1) * step)]);
      const next = cur.n[0] === prev ? cur.n[1] : cur.n[0];
      prev = k;
      k = next;
      cur = links.get(k);
    }
    if (loop.length > 6) loops.push(loop);
  }
  return loops;
}

/** A closed loop with its points on near-straight runs dropped (Ramer–Douglas–Peucker): straight cuts. */
function straighten(loop, eps) {
  const simplify = (pts) => {
    if (pts.length < 3) return pts;
    const [ax, ay] = pts[0], [bx, by] = pts.at(-1);
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let far = 0, at = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len;
      if (d > far) { far = d; at = i; }
    }
    if (far <= eps) return [pts[0], pts.at(-1)];
    return [...simplify(pts.slice(0, at + 1)).slice(0, -1), ...simplify(pts.slice(at))];
  };
  // Split at the point farthest from the first, and straighten both halves.
  let far = 0, at = 0;
  for (let i = 1; i < loop.length; i++) {
    const d = Math.hypot(loop[i][0] - loop[0][0], loop[i][1] - loop[0][1]);
    if (d > far) { far = d; at = i; }
  }
  const a = simplify(loop.slice(0, at + 1));
  const b = simplify([...loop.slice(at), loop[0]]);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

/**
 * Cuts `text` into a strip of the frame (a transparent canvas laid on its top), as by hand with a
 * knife: the letters' outlines straightened into short flat cuts, their corners nudged off true;
 * each cut a sloping wall down into a V-shaped groove, lit or shaded by which way it faces the lamp
 * (in front and to the left); the lip of the cut catching the light; the blade's strokes in the
 * groove's floor.
 */
function drawCarving(c, g, text) {
  g.clearRect(0, 0, c.width, c.height);
  if (!text) return;
  const rnd = seededRandom(text);
  const loops = outlines(letterMask(text, c.width, c.height, rnd), 2)
    .map((loop) => straighten(loop, 3.4).map(([x, y]) => [x + (rnd() - 0.5) * 2.4, y + (rnd() - 0.5) * 2.4]))
    .filter((loop) => loop.length >= 3);
  const cut = new Path2D();
  for (const loop of loops) {
    cut.moveTo(...loop[0]);
    for (const p of loop.slice(1)) cut.lineTo(...p);
    cut.closePath();
  }
  g.globalCompositeOperation = 'source-over';
  g.save(); // the lip, catching the light
  g.translate(-2, 3);
  g.fillStyle = 'rgba(255, 226, 184, 0.3)';
  g.fill(cut, 'evenodd');
  g.restore();
  g.fillStyle = '#2a1206'; // the groove, before its walls
  g.fill(cut, 'evenodd');
  // The walls: from each cut, a face sloping in towards the middle of the stroke. Its brightness
  // goes by how squarely it faces the lamp.
  g.save();
  g.clip(cut, 'evenodd');
  const light = [-0.6, 0.8]; // towards the lamp, on the canvas: left and down (to the near side)
  const deep = 8; // how far a wall reaches in, in pixels: about half a stroke
  for (const loop of loops) {
    for (let i = 0; i < loop.length; i++) {
      const [x0, y0] = loop[i], [x1, y1] = loop[(i + 1) % loop.length];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 0.5) continue;
      let nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      if (!g.isPointInPath(cut, mx + nx * 2, my + ny * 2, 'evenodd')) { nx = -nx; ny = -ny; } // inwards
      const lit = 0.5 + 0.5 * (nx * light[0] + ny * light[1]);
      const r = Math.round(18 + lit * 110), gg = Math.round(7 + lit * 55), b = Math.round(2 + lit * 24);
      g.fillStyle = `rgb(${r}, ${gg}, ${b})`;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.lineTo(x1 + nx * deep, y1 + ny * deep);
      g.lineTo(x0 + nx * deep, y0 + ny * deep);
      g.closePath();
      g.fill();
    }
  }
  // The blade's strokes: short slanting marks, a little lighter or darker.
  for (let k = 0; k < 420; k++) {
    const x = rnd() * c.width, y = rnd() * c.height, a = -0.9 + (rnd() - 0.5) * 0.5, len = 3 + rnd() * 8;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(150, 84, 40, 0.35)' : 'rgba(8, 3, 1, 0.35)';
    g.lineWidth = 0.8 + rnd();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  g.restore();
}

// The frame's texture coordinates, in the flat shape's units (before it is stood up): the grain
// runs along each side, as if the frame were four mitred pieces, and round its edges.
const GRAIN_U = 1 / 12, GRAIN_V = 1 / 3; // the texture is 4:1, so this keeps the grain's shape
const frameUV = {
  generateTopUV(geometry, v, a, b, c) {
    const pts = [a, b, c].map((k) => [v[k * 3], v[k * 3 + 1]]);
    const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
    const alongX = Math.abs(cy) >= Math.abs(cx); // the top or bottom side
    return pts.map(([x, y]) => (alongX ? new THREE.Vector2(x * GRAIN_U, y * GRAIN_V) : new THREE.Vector2(y * GRAIN_U, x * GRAIN_V)));
  },
  generateSideWallUV(geometry, v, a, b, c, d) {
    const along = Math.abs(v[a * 3 + 1] - v[b * 3 + 1]) < Math.abs(v[a * 3] - v[b * 3]) ? 0 : 1;
    return [a, b, c, d].map((k) => new THREE.Vector2(v[k * 3 + along] * GRAIN_U, v[k * 3 + 2] * GRAIN_V));
  },
};

function makeBoard() {
  const group = new THREE.Group();
  // The playing surface: a plywood slab POCKET_DEPTH thick with the four pockets cut right through
  // it, so a piece that goes in really drops into its hole. Its top carries the painted board
  // (texture coordinates 0–1 across it); the cut walls, like its hidden outer edges, are dark.
  const ply = new THREE.Shape();
  ply.moveTo(-HALF, -HALF);
  ply.lineTo(HALF, -HALF);
  ply.lineTo(HALF, HALF);
  ply.lineTo(-HALF, HALF);
  ply.closePath();
  // The shape lies in x, y and is then laid flat with y becoming -z: a pocket at z sits at y = -z.
  for (const p of POCKETS) ply.holes.push(new THREE.Path().absarc(p.x, -p.z, POCKET_R, 0, Math.PI * 2, true));
  const toUV = (v, a, b, c) => [a, b, c].map((k) => new THREE.Vector2((v[k * 3] + HALF) / (2 * HALF), (v[k * 3 + 1] + HALF) / (2 * HALF)));
  const slab = new THREE.ExtrudeGeometry(ply, {
    depth: POCKET_DEPTH, bevelEnabled: false, curveSegments: 40,
    UVGenerator: {
      generateTopUV: (geometry, v, a, b, c) => toUV(v, a, b, c),
      generateSideWallUV: () => [0, 0, 0, 0].map(() => new THREE.Vector2()),
    },
  });
  slab.rotateX(-Math.PI / 2); // flat, its top at y = POCKET_DEPTH before the move down
  const top = new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.42, metalness: 0 });
  const wall = new THREE.MeshStandardMaterial({ color: 0x1a100a, roughness: 0.9 });
  const surface = new THREE.Mesh(slab, [top, wall]); // ExtrudeGeometry: caps, then walls
  surface.position.y = -POCKET_DEPTH;
  surface.receiveShadow = true;
  group.add(surface);
  // The bottom of each pocket: dark, just above the floor (it would show through the hole).
  const well = new THREE.MeshLambertMaterial({ color: 0x0c0705 });
  for (const p of POCKETS) {
    const floorOf = new THREE.Mesh(new THREE.CircleGeometry(POCKET_R, 40), well);
    floorOf.rotation.x = -Math.PI / 2;
    floorOf.position.set(p.x, -POCKET_DEPTH + 0.005, p.z);
    group.add(floorOf);
  }

  // The frame: one piece of wood, its outside corners rounded as on a real board, the playing
  // surface square inside it, and its edges softly rounded over (the bevel). The bevel widens the
  // shape by BEVEL at the sides, so the outline is drawn that much smaller and the hole that much
  // bigger: the frame's outside stays at HALF + FRAME and its inside wall at HALF, where the
  // cushions are.
  const BEVEL = 0.12, BEVEL_T = 0.1, CORNER = FRAME * 0.9;
  const o = HALF + FRAME - BEVEL, r = CORNER - BEVEL, i = HALF + BEVEL;
  const outline = new THREE.Shape();
  outline.moveTo(-o + r, -o);
  outline.lineTo(o - r, -o);
  outline.absarc(o - r, -o + r, r, -Math.PI / 2, 0, false);
  outline.lineTo(o, o - r);
  outline.absarc(o - r, o - r, r, 0, Math.PI / 2, false);
  outline.lineTo(-o + r, o);
  outline.absarc(-o + r, o - r, r, Math.PI / 2, Math.PI, false);
  outline.lineTo(-o, -o + r);
  outline.absarc(-o + r, -o + r, r, Math.PI, Math.PI * 1.5, false);
  const hole = new THREE.Path();
  hole.moveTo(-i, -i);
  hole.lineTo(-i, i);
  hole.lineTo(i, i);
  hole.lineTo(i, -i);
  hole.closePath();
  outline.holes.push(hole);
  const frame = new THREE.ExtrudeGeometry(outline, {
    depth: FRAME_H + 0.5 - 2 * BEVEL_T,
    bevelEnabled: true,
    bevelThickness: BEVEL_T,
    bevelSize: BEVEL,
    bevelSegments: 3,
    curveSegments: 14,
    UVGenerator: frameUV,
  });
  frame.rotateX(-Math.PI / 2); // the shape lies flat, extruded upwards
  const woodMat = new THREE.MeshStandardMaterial({ map: frameTexture(), roughness: 0.38, metalness: 0.05 });
  const wood = new THREE.Mesh(frame, woodMat);
  wood.position.y = -0.5 + BEVEL_T;
  wood.castShadow = true;
  wood.receiveShadow = true;
  group.add(wood);
  // The table the board lies on: just a dark floor to catch its shadow. It reaches further than
  // the fog (see createScene), so its edge never shows; and it is matte (Lambert: no glare at a
  // low angle), so it fades evenly into the dark.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshLambertMaterial({ color: 0x1f150e }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.55;
  floor.receiveShadow = true;
  group.add(floor);
  // The polished surfaces, and how glossy each is in 3D and from above (see setView).
  group.userData.gloss = [[top, 0.42, 0.9], [woodMat, 0.38, 0.75]];
  return group;
}

// ---------- the pieces ----------

// edge: a darker band round the face's rim (the bevel), for a man as pale as the plywood. Seen
// from straight above the lamp is behind the camera and each shadow sits right under its piece,
// so nothing else outlines a White man on the board; the band and darker grooves do.
const LOOK = {
  [WHITE]: { body: 0xfbf7ee, ring: 0xa9824f, edge: 0x8a6438 },
  [BLACK]: { body: 0x2a2622, ring: 0x6b625a },
  [QUEEN]: { body: 0xc8231c, ring: 0xf3c94e },
  [STRIKER]: { body: 0xf5ecd7, ring: 0x2f6fc0 },
};

function makePiece(kind) {
  const striker = kind === STRIKER;
  const r = striker ? STRIKER_R : PIECE_R, h = striker ? H.striker : H.man;
  const look = LOOK[kind];
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: look.body, roughness: striker ? 0.2 : 0.34, metalness: 0.02 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.97, h, 40), mat);
  disc.castShadow = true;
  disc.receiveShadow = true;
  group.add(disc);
  // The ridged rings cut into a carrom man's face.
  const ringMat = new THREE.MeshStandardMaterial({ color: look.ring, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -1 });
  for (const [a, b] of striker ? [[0.62, 0.8], [0.18, 0.3]] : [[0.5, 0.62], [0.74, 0.8]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * a, r * b, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = h / 2 + 0.002;
    group.add(ring);
  }
  // Polished in 3D; from above (the lamp behind the camera) matte, or their faces glare white.
  const gloss = [[mat, striker ? 0.2 : 0.34, 0.8], [ringMat, 0.4, 0.85]];
  if (look.edge) {
    const edgeMat = new THREE.MeshStandardMaterial({ color: look.edge, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -1 });
    const edge = new THREE.Mesh(new THREE.RingGeometry(r * 0.88, r, 40), edgeMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.y = h / 2 + 0.002;
    group.add(edge);
    gloss.push([edgeMat, 0.45, 0.85]);
  }
  group.userData = { h, mat, gloss };
  return group;
}

/** A dash and its gap, repeated along a strip (white, so the strip's colour shows). */
function dashTexture() {
  const [c, g] = canvas(64, 8);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 38, 8);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/**
 * A flat strip on the board from (x0, z0) to (x1, z1), `w` wide: the guide's lines. With `dash`
 * (a dash and its gap, in units) it is a dotted line.
 */
function makeStrip(color, opacity, dash = 0) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, map: dash ? dashTexture() : null });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  const holder = new THREE.Group();
  holder.add(m);
  holder.visible = false;
  holder.userData.set = (x0, z0, x1, z1, w, y = 0.012) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    holder.visible = len > 0.01;
    holder.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    holder.rotation.y = Math.atan2(-(z1 - z0), x1 - x0);
    m.scale.set(len, w, 1);
    if (dash) mat.map.repeat.x = len / dash;
  };
  holder.userData.mat = mat;
  return holder;
}

function makeRing(r0, r1, color, opacity) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  m.visible = false;
  return m;
}

// ---------- the scene ----------

/**
 * opts: topInset() / bottomInset() (CSS px of the stage the bar and controls cover), onFrame(dt),
 * bodies() (the pieces now, for the guide), canAim(), canPlace(), onPlace(x) (the finger slides
 * the striker), onAim({ power, x, y }), onAimEnd(shot | null), onTurned(turned) (the 3D view has
 * been turned away from where it starts, or put back), assist() (the guide also shows the
 * striker's way off one cushion), onGrab() (the striker, pressed, is picked up to slide).
 */
export function createScene(stage, opts) {
  const {
    topInset = () => 0, bottomInset = () => 0, onFrame = () => {}, bodies: getBodies = () => [],
    canAim = () => false, canPlace = () => false, onPlace = () => {}, onAim = () => {}, onAimEnd = () => {},
    onTurned = () => {}, assist = () => false, onGrab = () => {},
  } = opts;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.className = 'km-canvas';
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  // The room: the floor fades into a dark fog of the background's own colour, so even with the
  // camera tilted right down there's no horizon line. The fog starts beyond the board, wherever
  // the camera is (see aimCamera), so the board itself is never dimmed.
  const ROOM = 0x110b07;
  scene.background = new THREE.Color(ROOM);
  scene.fog = new THREE.Fog(ROOM, 100, 300);
  const camera = new THREE.PerspectiveCamera(34, 1, 1, 4000); // far enough to see the floor out to its end
  scene.add(new THREE.HemisphereLight(0xfff3e0, 0x3a2a1e, 1.1));
  // A lamp above the board: in 3D a little to one side, so the pieces stand up off the board;
  // seen from straight above, right overhead, so each shadow sits under its piece and nothing
  // seems to be where it isn't.
  const lamp = new THREE.DirectionalLight(0xfff1dc, 2.2);
  // From above, the lamp is right behind the camera, so a polished board would throw the lamp's
  // reflection straight back as a white haze: there the board and frame are matte, and the lamp
  // a little softer, so the markings stay sharp.
  const LAMP = { '3d': { at: [-6, 22, 8], power: 2.2 }, atas: { at: [0.01, 26, 0.01], power: 1.7 } };
  lamp.position.set(...LAMP['3d'].at);
  lamp.intensity = LAMP['3d'].power;
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
  Object.assign(lamp.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 5, far: 50 });
  lamp.shadow.bias = -0.0005;
  lamp.shadow.normalBias = 0.02;
  scene.add(lamp);
  const board = makeBoard();
  scene.add(board);
  // Lettering carved into the frame: along its far edge and its near one (as the bottom player
  // sees them, upright). Each strip is a transparent canvas laid just on the frame's top.
  const carvings = {};
  for (const [key, side] of [['top', -1], ['bottom', 1]]) {
    const [c, g] = canvas(CARVE.px, CARVE.py);
    const map = texture(c);
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(CARVE.w, CARVE.h),
      new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    strip.rotation.x = -Math.PI / 2; // flat; the canvas's top towards the far side
    strip.position.set(0, FRAME_H + 0.003, side * (HALF + FRAME / 2));
    strip.receiveShadow = true;
    strip.visible = false;
    scene.add(strip);
    carvings[key] = { c, g, map, strip, text: '' };
  }
  function carveOne(cv, text) {
    drawCarving(cv.c, cv.g, text);
    cv.map.needsUpdate = true;
    cv.strip.visible = !!text;
    dirty = true;
  }
  /** Carves `top` and `bottom` as written ('' for none). Redrawn once the font has loaded. */
  function carve({ top = '', bottom = '' }) {
    for (const [key, raw] of [['top', top], ['bottom', bottom]]) {
      const cv = carvings[key];
      const text = String(raw ?? '').trim(); // as written: 'Arked Warga', the name as the player saved it
      if (text === cv.text) continue;
      cv.text = text;
      carveOne(cv, text);
      document.fonts?.load(CARVE_FONT(86), text || 'A').then(() => { if (cv.text === text) carveOne(cv, text); }, () => {});
    }
  }
  function lightFor(name) {
    lamp.position.set(...LAMP[name].at);
    lamp.intensity = LAMP[name].power;
    for (const g of [board, ...meshes]) for (const [m, glossy, matte] of g.userData.gloss) m.roughness = name === 'atas' ? matte : glossy;
  }

  const meshes = []; // one per body, made on the first setBodies
  const sinking = new Map(); // mesh -> { t, x, z }

  // The guide: the striker's path to where it first touches, a ghost striker there, and the way
  // the man it strikes will go; on Mudah, also its way on off a cushion. The ghost turns red when
  // the striker would drop into a pocket (a foul). A gold ring round the striker while it's yours.
  const AMBER = 0xfbbf24, RED = 0xef4444;
  const path = makeStrip(AMBER, 0.95, 0.5);
  const bounce = makeStrip(AMBER, 0.6, 0.5);
  const after = makeStrip(0xffffff, 0.8, 0.32);
  const ghost = makeRing(STRIKER_R * 0.7, STRIKER_R, AMBER, 0.8);
  const turnRing = makeRing(STRIKER_R * 1.12, STRIKER_R * 1.3, 0xffd166, 0.85);
  scene.add(path, bounce, after, ghost, turnRing);

  // ---------- camera ----------
  let width = 1, height = 1;
  let viewer = P1; // whose side the camera stands on
  let view = '3d'; // '3d' (from the player's side, tilted) or 'atas' (straight down)
  let yaw = 0, wantYaw = 0, tilt = 1.05, wantTilt = 1.05;
  const TILT = { '3d': 1.05, atas: Math.PI / 2 - 0.001 };
  // Down to about 4° above the board (as low as the first version's orbit view went), up to overhead.
  const TILT_MIN = 0.075, TILT_MAX = 1.48, ZOOM_MIN = 0.55, ZOOM_MAX = 1.6;
  // In 3D the player can turn, tilt and zoom the view (drag, pinch or the mouse wheel); ↺ puts it back.
  let offYaw = 0, offTilt = 0, zoom = 1, turned = false;
  /** Where the camera should be: the viewer's side, and in 3D the player's own turn of the view. */
  function retarget() {
    const free = view === '3d';
    wantYaw = (viewer === P1 ? 0 : Math.PI) + (free ? offYaw : 0);
    wantTilt = free ? THREE.MathUtils.clamp(TILT['3d'] + offTilt, TILT_MIN, TILT_MAX) : TILT.atas;
    // Turn the short way round.
    while (wantYaw - yaw > Math.PI) yaw += Math.PI * 2;
    while (yaw - wantYaw > Math.PI) yaw -= Math.PI * 2;
    const now = free && (Math.abs(offYaw) > 0.01 || Math.abs(offTilt) > 0.01 || Math.abs(zoom - 1) > 0.01);
    if (now !== turned) { turned = now; onTurned(turned); }
  }
  /** A drag on the board in 3D: turns it round (sideways) and tilts it (up and down), at once. */
  function turnView(dYaw, dTilt) {
    offYaw = (offYaw + dYaw) % (Math.PI * 2);
    offTilt = THREE.MathUtils.clamp(TILT['3d'] + offTilt + dTilt, TILT_MIN, TILT_MAX) - TILT['3d'];
    retarget();
    yaw = wantYaw;
    tilt = wantTilt;
    refit();
    aimCamera(1);
    dirty = true;
  }
  function zoomBy(k) {
    zoom = THREE.MathUtils.clamp(zoom * k, ZOOM_MIN, ZOOM_MAX);
    retarget();
    aimCamera(1);
    dirty = true;
  }
  function resetView() {
    offYaw = 0;
    offTilt = 0;
    zoom = 1;
    retarget();
    refit();
    dirty = true;
  }
  // Back to the starting angle; shown only once the view has been turned.
  const fit = { dist: 40, look: new THREE.Vector3() };
  const probe = new THREE.PerspectiveCamera();
  const v = new THREE.Vector3();
  const corners = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [-0.5, FRAME_H]) corners.push(new THREE.Vector3(x * (HALF + FRAME), y, z * (HALF + FRAME)));
  const dir = (t, y) => new THREE.Vector3(Math.sin(y) * Math.cos(t), Math.sin(t), Math.cos(y) * Math.cos(t));
  function place(cam, look, dist, t, y) {
    cam.position.copy(look).addScaledVector(dir(t, y), dist);
    cam.up.set(0, 1, 0);
    if (t > 1.5) cam.up.set(-Math.sin(y), 0, -Math.cos(y)); // looking straight down: the viewer's far side is up
    cam.lookAt(look);
    cam.updateMatrixWorld();
  }
  /** The camera distance (and aim) at which the whole board fits between the bar and the controls. */
  function refit() {
    const yTop = 1 - (2 * Math.max(0, topInset())) / height;
    const yBot = -1 + (2 * Math.max(0, bottomInset())) / height;
    const half = ((yTop - yBot) / 2) * 0.97, mid = (yTop + yBot) / 2;
    probe.fov = camera.fov;
    probe.aspect = camera.aspect;
    probe.updateProjectionMatrix();
    const look = new THREE.Vector3();
    let dist = 40;
    for (let pass = 0; pass < 3; pass++) {
      let lo = 5, hi = 160;
      for (let k = 0; k < 26; k++) {
        const d = (lo + hi) / 2;
        place(probe, look, d, wantTilt, wantYaw);
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const c of corners) { v.copy(c).project(probe); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
        if ((x1 - x0) / 2 < 0.97 && (y1 - y0) / 2 < half) hi = d; else lo = d;
      }
      dist = hi;
      place(probe, look, dist, wantTilt, wantYaw);
      let y0 = 1e9, y1 = -1e9;
      for (const c of corners) { v.copy(c).project(probe); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      // Shift the aim so the board's middle sits in the middle of the free space.
      const up = new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 1);
      const vt = Math.tan(THREE.MathUtils.degToRad(probe.fov) / 2);
      look.addScaledVector(up, ((y0 + y1) / 2 - mid) * vt * dist);
    }
    fit.dist = dist;
    fit.look.copy(look);
  }
  function aimCamera(k) {
    yaw += (wantYaw - yaw) * k;
    tilt += (wantTilt - tilt) * k;
    const dist = fit.dist * (view === '3d' ? zoom : 1);
    place(camera, fit.look, dist, tilt, yaw);
    scene.fog.near = dist + HALF + FRAME * 2 + 10; // past the board's far corner, wherever the aim is
    scene.fog.far = scene.fog.near + 160;
    return Math.abs(wantYaw - yaw) > 1e-3 || Math.abs(wantTilt - tilt) > 1e-3;
  }
  function resize() {
    const r = stage.getBoundingClientRect();
    width = Math.max(1, r.width);
    height = Math.max(1, r.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    refit();
    aimCamera(1);
    dirty = true;
  }
  const ro = new ResizeObserver(() => { if (running) resize(); });
  ro.observe(stage);

  // ---------- drawing ----------
  let running = false, raf = 0, last = 0, dirty = true, pulse = 0, pulseWait = 0;
  const PULSE_DT = LOW ? 1 / 20 : 1 / 30; // the ring's pulse is slow: it needn't redraw every frame
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    onFrame(dt);
    if (aimCamera(1 - Math.exp(-dt * 5))) dirty = true;
    // A piece going in (it lost the rim's support: rules.js dropRadius). It carries on the way it
    // was going, slowing, tips down on the hole's side and drops, faster and faster; as it goes
    // down it slides off the rim into the hole (the deeper, the further in it must be, so at the
    // bottom it lies inside the pocket's wall), never pulled sideways to the middle.
    for (const [m, s] of sinking) {
      s.t += dt;
      const slow = Math.exp(-SINK.drag * dt);
      s.vx *= slow;
      s.vz *= slow;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      const depth = POCKET_DEPTH - 0.01;
      const drop = Math.min(depth, 0.5 * SINK.g * s.t * s.t);
      const f = drop / depth;
      const ox = s.x - s.px, oz = s.z - s.pz, d = Math.hypot(ox, oz);
      const room = s.d0 + (Math.max(0, POCKET_R - s.r) - s.d0) * f; // how far from the middle it can be now
      if (d > room && d > 1e-6) {
        const ux = ox / d, uz = oz / d;
        s.x = s.px + ux * room;
        s.z = s.pz + uz * room;
        const out = s.vx * ux + s.vz * uz; // the pocket's wall takes the outward speed
        if (out > 0) { s.vx -= out * ux; s.vz -= out * uz; }
      }
      m.position.set(s.x, m.userData.h / 2 - drop, s.z);
      // It leans down towards the hole, most as it goes over, settling a little at the bottom.
      const lean = SINK.tip * Math.sin(Math.min(1, f * 1.4) * Math.PI * 0.6);
      m.rotation.set(s.lx * lean, 0, s.lz * lean);
      if (f >= 1) s.rested = (s.rested ?? 0) + dt;
      if (s.rested >= SINK.rest) { m.visible = false; m.rotation.set(0, 0, 0); sinking.delete(m); }
      dirty = true;
    }
    if (turnRing.visible) {
      pulse += dt;
      pulseWait += dt;
      const s = meshes[0];
      if (s) turnRing.position.set(s.position.x, 0.01, s.position.z);
      if (pulseWait >= PULSE_DT) {
        pulseWait = 0;
        turnRing.material.opacity = 0.5 + 0.35 * Math.sin(pulse * 4);
        dirty = true;
      }
    }
    if (dirty) { dirty = false; renderer.render(scene, camera); }
  }

  function setBodies(bodies) {
    if (!meshes.length) {
      for (const b of bodies) { const m = makePiece(b.kind); meshes.push(m); scene.add(m); }
      lightFor(view);
    }
    bodies.forEach((b, i) => {
      const m = meshes[i];
      if (b.in) {
        if (m.visible && !sinking.has(m)) {
          // From where it went over the edge (b.x, b.z), at the speed it had (b.vx, b.vz).
          const p = POCKETS.reduce((a, q) => (Math.hypot(q.x - b.x, q.z - b.z) < Math.hypot(a.x - b.x, a.z - b.z) ? q : a));
          const dx = p.x - b.x, dz = p.z - b.z, d0 = Math.hypot(dx, dz);
          // It leans down on the hole's side: towards the pocket's middle, and the way it moves.
          let hx = (d0 ? dx / d0 : 0) + b.vx * 0.04, hz = (d0 ? dz / d0 : 0) + b.vz * 0.04;
          const hl = Math.hypot(hx, hz) || 1;
          hx /= hl;
          hz /= hl;
          sinking.set(m, {
            t: 0, x: b.x, z: b.z, vx: b.vx || 0, vz: b.vz || 0, px: p.x, pz: p.z, d0, r: b.r,
            lx: hz, lz: -hx, // the axis it turns about, square to that lean
          });
        }
        return;
      }
      if (sinking.has(m)) sinking.delete(m);
      m.rotation.set(0, 0, 0);
      m.visible = true;
      m.position.set(b.x, m.userData.h / 2, b.z);
    });
    dirty = true;
  }

  /** Puts every piece where it is at once (no sinking): a new board, or one put back. */
  function snapBodies(bodies) {
    setBodies(bodies);
    sinking.clear();
    bodies.forEach((b, i) => { meshes[i].visible = !b.in; meshes[i].rotation.set(0, 0, 0); });
  }

  // ---------- the guide ----------
  /** Shows the shot along (dx, dz) at `power` from the striker: where it touches, and after. */
  function showAim(dx, dz, power) {
    const bodies = getBodies();
    const s = bodies[0];
    if (!s) return;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len, uz = dz / len;
    const legs = castPath(bodies, s.x, s.z, ux, uz, assist() ? 1 : 0);
    path.userData.set(s.x + ux * STRIKER_R, s.z + uz * STRIKER_R, legs[0].x1, legs[0].z1, 0.13);
    if (legs[1]) bounce.userData.set(legs[1].x0, legs[1].z0, legs[1].x1, legs[1].z1, 0.11);
    else bounce.visible = false;
    const hit = { ...legs.at(-1) };
    hit.x = hit.x1;
    hit.z = hit.z1;
    ghost.visible = true;
    ghost.material.color.setHex(hit.i === -2 ? RED : AMBER);
    ghost.position.set(hit.x, 0.013, hit.z);
    if (hit.i > 0) {
      const t = bodies[hit.i];
      const nx = t.x - hit.x, nz = t.z - hit.z, n = Math.hypot(nx, nz) || 1;
      const reach = 1.4 + power * 3.2;
      after.userData.set(t.x + (nx / n) * t.r, t.z + (nz / n) * t.r, t.x + (nx / n) * reach, t.z + (nz / n) * reach, 0.09);
    } else after.visible = false;
    dirty = true;
  }
  function hideAim() {
    path.visible = false;
    bounce.visible = false;
    after.visible = false;
    ghost.visible = false;
    dirty = true;
  }

  // ---------- input ----------
  const el = renderer.domElement;
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -H.striker / 2);
  const hitP = new THREE.Vector3();
  function boardPoint(e) {
    const r = el.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    return ray.ray.intersectPlane(plane, hitP) ? { x: hitP.x, z: hitP.z } : null;
  }
  let drag = null; // { kind: 'aim' | 'place' | 'view', id, x, y, ... }
  const views = new Map(); // the fingers turning (one) or zooming (two) the view
  let pinch = 0;
  const spread = () => { const [a, b] = [...views.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const capture = (e) => { try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } };
  el.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    if (drag?.kind === 'view' && views.size < 2) { // a second finger: pinch to zoom
      views.set(e.pointerId, { x: e.clientX, y: e.clientY });
      pinch = spread();
      capture(e);
      e.preventDefault();
      return;
    }
    if (drag) return;
    const p = boardPoint(e);
    const s = getBodies()[0];
    const near = p && s && Math.hypot(p.x - s.x, p.z - s.z) < STRIKER_R * 2.2;
    if (near && canAim()) {
      // On the striker: what the finger does next decides (see pointermove), or holding it still.
      drag = {
        kind: 'press', id: e.pointerId, x: e.clientX, y: e.clientY, shot: null, rect: el.getBoundingClientRect(),
        pull: Math.max(PULL_MIN, Math.min(PULL_PX, window.innerHeight - EDGE - e.clientY)),
        grab: s.x - p.x, // where on the striker it was pressed: it keeps to the finger by that much
      };
      const d = drag;
      d.hold = setTimeout(() => { if (drag === d && d.kind === 'press' && canPlace()) { d.kind = 'place'; onGrab(); } }, HOLD_MS);
    } else if (p && s && canPlace() && Math.abs(p.z - s.z) < BAND * 2.6 && Math.abs(p.x) < BASE_HALF + 1.5) {
      drag = { kind: 'place', id: e.pointerId, grab: 0 };
      onPlace(p.x);
    } else if (view === '3d') {
      drag = { kind: 'view', id: e.pointerId };
      views.set(e.pointerId, { x: e.clientX, y: e.clientY });
    } else return;
    capture(e);
    e.preventDefault();
  });
  el.addEventListener('pointermove', (e) => {
    const prev = views.get(e.pointerId);
    if (prev) {
      views.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (views.size >= 2) {
        const d = spread();
        if (pinch > 0 && d > 0) zoomBy(pinch / d);
        pinch = d;
      } else turnView(-(e.clientX - prev.x) * 0.008, (e.clientY - prev.y) * 0.007);
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.kind === 'place') { const p = boardPoint(e); if (p) onPlace(p.x + drag.grab); return; }
    const sx = e.clientX - drag.x, sy = e.clientY - drag.y;
    const px = Math.hypot(sx, sy);
    const [bx, bz] = onBoard(sx, sy), d = Math.hypot(bx, bz);
    if (drag.kind === 'press') {
      // The striker pressed: once the finger has gone far enough, mostly along the baseline it
      // slides the striker; any other way (pulling back) it aims, and stays an aim.
      if (px < DECIDE_PX) return;
      clearTimeout(drag.hold);
      if (Math.abs(bx) > 2 * Math.abs(bz) && canPlace()) {
        drag.kind = 'place';
        const p = boardPoint(e);
        if (p) onPlace(p.x + drag.grab);
        return;
      }
      drag.kind = 'aim';
    }
    const at = { x: e.clientX - drag.rect.left, y: e.clientY - drag.rect.top };
    if (px < MOVE_PX) { drag.shot = null; hideAim(); onAim({ power: 0, ...at }); return; }
    if (d < 1e-6) return;
    // Slingshot: the shot goes away from the pull, harder the further you pull.
    const power = Math.min(1, px / drag.pull);
    drag.shot = { dx: -bx / d, dz: -bz / d, power };
    showAim(drag.shot.dx, drag.shot.dz, power);
    onAim({ power, ...at });
  });
  /**
   * A finger's move on the screen, laid on the board as the camera faces it: across the screen is
   * across the board, down the screen is towards the camera. A tilted board looks shorter that
   * way, so the move is stretched back by the tilt, but only so far: in a low view a small move
   * of the finger would otherwise swing the aim a long way.
   */
  function onBoard(sx, sy) {
    const k = Math.max(0.6, Math.sin(tilt));
    const toward = sy / k, c = Math.cos(yaw), sn = Math.sin(yaw);
    return [sx * c + toward * sn, -sx * sn + toward * c];
  }
  const release = (e, cancel) => {
    if (views.delete(e.pointerId)) {
      pinch = 0;
      // A finger left of two: the other one turns the view on; none left: the drag is over.
      if (drag?.id === e.pointerId) drag = views.size ? { kind: 'view', id: [...views.keys()][0] } : null;
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    clearTimeout(d.hold);
    if (d.kind === 'press') { onAimEnd(null); return; } // a tap on the striker: nothing
    if (d.kind !== 'aim') return;
    hideAim();
    onAimEnd(!cancel && d.shot && d.shot.power >= 0.05 ? d.shot : null);
  };
  el.addEventListener('pointerup', (e) => release(e, false));
  el.addEventListener('pointercancel', (e) => release(e, true));
  // The mouse wheel zooms the 3D view.
  el.addEventListener('wheel', (e) => {
    if (view !== '3d') return;
    e.preventDefault();
    zoomBy(Math.exp(e.deltaY * 0.0015));
  }, { passive: false });
  // Nothing is drawn while the page is hidden (another app, the screen off); a shot in play waits.
  document.addEventListener('visibilitychange', () => {
    if (!running) return;
    cancelAnimationFrame(raf);
    if (!document.hidden) { last = 0; dirty = true; raf = requestAnimationFrame(frame); }
  });

  const proj = new THREE.Vector3();
  return {
    start() {
      if (running) return;
      running = true;
      last = 0;
      resize();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    setBodies,
    snapBodies,
    /** Turns the camera to `player`'s side (two players on one phone take turns from their own side). */
    setViewer(player, instant = false) {
      viewer = player;
      retarget();
      refit();
      if (instant) { yaw = wantYaw; aimCamera(1); }
      dirty = true;
    },
    get viewer() { return viewer; },
    /** '3d' (tilted, from the player's side) or 'atas' (straight down). */
    setView(name, instant = false) {
      view = TILT[name] ? name : '3d';
      lightFor(view);
      retarget();
      refit();
      if (instant) { tilt = wantTilt; aimCamera(1); }
      dirty = true;
    },
    get view() { return view; },
    /** Whether the player has turned, tilted or zoomed the 3D view away from where it starts. */
    get turned() { return turned; },
    /** 1 when the board's +x is to the right on screen, -1 when the view is turned round. */
    get flip() { return Math.cos(wantYaw) >= 0 ? 1 : -1; },
    resetView,
    /** The gold ring round the striker while it's yours to play. */
    setTurn(mine) { turnRing.visible = mine; dirty = true; },
    showAim,
    hideAim,
    /** Lets go of an aim in progress without shooting (the turn ended under the finger). */
    cancelAim() { if (drag) { clearTimeout(drag.hold); drag = null; hideAim(); } },
    /** The striker's place on the stage, in CSS pixels (for the AI's power gauge). */
    strikerOnScreen() {
      const m = meshes[0];
      if (!m) return { x: width / 2, y: height / 2 };
      proj.copy(m.position).project(camera);
      return { x: ((proj.x + 1) / 2) * width, y: ((1 - proj.y) / 2) * height };
    },
    refit() { refit(); aimCamera(1); dirty = true; },
    /** Lettering carved into the frame: { top, bottom }. */
    carve,
  };
}
