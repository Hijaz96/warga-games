// The class: the teacher (Ustaz Anas or Ustazah Aisyah) sitting behind a low table with a rehal and
// an open Mushaf, in a surau with arched windows, in Three.js. Loaded only when needed (main.js
// imports it with import()), so the game opens without waiting for Three.js.
//
// The figure is low-poly and flat-shaded, built the way Raja Ping Pong builds its players
// (raja-ping-pong/js/scene.js, makeBot): copied and changed here rather than shared between games.
// Moves are made in code: breathing and blinking all the time, the mouth while speaking, a pose
// held (resting the hands on the table, pointing at the question, a hand to the ear while
// listening, a hand on the chin when time runs short, waving hello) and moments on top (a nod, a
// gentle shake of the head, both hands raised in joy).
//
// It draws only while something moves and the canvas shows, at about 30 frames a second.
import * as THREE from '../../shared/vendor/three.module.min.js';

const facet = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });

function mesh(geo, mat) {
  return new THREE.Mesh(geo, mat);
}

/** A tapered limb hanging down from its joint: `len` long, `top` and `bottom` radii. */
function limb(top, bottom, len, mat, sides = 6) {
  return mesh(new THREE.CylinderGeometry(top, bottom, len, sides).translate(0, -len / 2, 0), mat);
}

/**
 * A low-poly sphere from the top down to `thetaLength`, without the facets whose middle lies in
 * `hole` (a test on the unit direction from the centre): a hood with an opening for the face.
 */
function sphereWithHole(r, ws, hs, thetaLength, hole) {
  const src = new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, thetaLength).toNonIndexed();
  const pos = src.getAttribute('position').array;
  const uv = src.getAttribute('uv').array;
  const keep = [];
  const c = new THREE.Vector3();
  for (let t = 0; t < pos.length / 9; t++) {
    const us = [uv[t * 6], uv[t * 6 + 2], uv[t * 6 + 4]];
    const vs = [uv[t * 6 + 1], uv[t * 6 + 3], uv[t * 6 + 5]];
    const ix = Math.min(ws - 1, Math.floor(Math.min(...us) * ws + 1e-6));
    const iy = Math.round((1 - Math.max(...vs)) * hs);
    const phi = ((ix + 0.5) / ws) * Math.PI * 2;
    const theta = ((iy + 0.5) / hs) * thetaLength;
    c.set(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
    if (!hole(c)) keep.push(...pos.slice(t * 9, t * 9 + 9));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * The tudung labuh below the face: from under the chin it follows the shoulders' curve (over the
 * shoulder caps, so it rests on them), then falls to the chest. Its hem is longest in front and
 * behind and higher at the sides, where the arms come out from under it, as a tudung falls.
 */
function khimar() {
  const SHOULDER = 0.45;
  const profile = [
    [0.08, 0.62], [0.12, 0.58], [0.17, 0.545], [0.222, 0.515], [0.256, 0.485], [0.268, SHOULDER],
    [0.272, 0.38], [0.268, 0.28], [0.262, 0.17],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(profile, 16);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = pos.getY(i);
    if (y >= SHOULDER) continue;
    const side = (x * x) / (x * x + z * z || 1); // 0 in front and behind, 1 at the sides
    pos.setY(i, SHOULDER - (SHOULDER - y) * (1 - 0.5 * side));
  }
  geo.computeVertexNormals();
  return geo;
}

const UPPER_ARM = 0.27;
const FOREARM = 0.25;

/** An arm from the shoulder: sleeve to the wrist (long sleeves), and a hand. Rotate shoulder and elbow to pose it. */
function makeArm(mats) {
  const shoulder = new THREE.Group();
  shoulder.add(limb(0.06, 0.05, UPPER_ARM + 0.02, mats.cloth, 7));
  const cap = mesh(new THREE.IcosahedronGeometry(0.066, 0), mats.cloth);
  shoulder.add(cap);
  const elbow = new THREE.Group();
  elbow.position.y = -UPPER_ARM;
  elbow.add(limb(0.05, 0.042, FOREARM, mats.cloth, 7));
  const hand = mesh(new THREE.IcosahedronGeometry(0.038, 0), mats.skin);
  hand.scale.set(0.85, 1.15, 0.6);
  hand.position.y = -FOREARM - 0.03;
  elbow.add(hand);
  shoulder.add(elbow);
  return { shoulder, elbow };
}

const LOOKS = {
  ustaz: { cloth: 0x4f9e7a, trim: 0x2f6f53, skin: 0xd9a27a, hair: 0x2b211c, cap: 0xf4efe3 },
  // Calm colours for the class: a dark blue tudung over a soft slate-blue baju kurung.
  ustazah: { cloth: 0x5d6f95, trim: 0x3d4c6e, skin: 0xe2b28c, hood: 0x34477a, inner: 0xf3eee4, hair: 0x2b211c },
};

/** A teacher sitting cross-legged, from the waist up (the table hides the rest). */
function makeTeacher(who) {
  const c = LOOKS[who];
  const mats = {
    cloth: facet(c.cloth),
    trim: facet(c.trim),
    skin: facet(c.skin),
    hair: facet(c.hair),
    eye: new THREE.MeshBasicMaterial({ color: 0x241c22 }),
    lips: facet(0x8f4a45),
    mouth: new THREE.MeshBasicMaterial({ color: 0x4a1f1f }),
  };
  const root = new THREE.Group();
  // The lap and crossed legs: a low, wide mound on the floor.
  const lap = mesh(new THREE.SphereGeometry(0.3, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), mats.trim);
  lap.scale.set(1.25, 0.5, 0.95);
  lap.position.y = 0.0;
  root.add(lap);

  const upper = new THREE.Group();
  upper.position.y = 0.12;
  root.add(upper);
  const torso = mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.46, 7), mats.cloth);
  torso.position.y = 0.25;
  torso.scale.z = 0.62;
  upper.add(torso);
  const neck = mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.11, 6), mats.skin);
  neck.position.y = 0.52;
  upper.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.67;
  const skull = mesh(new THREE.IcosahedronGeometry(0.105, 1), mats.skin);
  skull.scale.set(0.86, 1.12, 0.94);
  head.add(skull);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.012, 6, 4), mats.eye);
    eye.scale.set(1, 1.35, 0.5);
    eye.position.set(s * 0.036, 0.01, 0.094);
    eyes.push(eye);
    const brow = mesh(new THREE.BoxGeometry(0.032, 0.007, 0.008), mats.hair);
    brow.position.set(s * 0.037, 0.04, 0.095);
    brow.rotation.z = s * -0.12;
    head.add(eye, brow);
  }
  const nose = mesh(new THREE.ConeGeometry(0.016, 0.04, 4), mats.skin);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.016, 0.1);
  head.add(nose);
  // The mouth: a smile line, and behind it a dark opening that grows while speaking.
  const smile = mesh(new THREE.TorusGeometry(0.02, 0.0045, 4, 10, Math.PI), mats.lips);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.05, 0.092);
  const mouth = mesh(new THREE.SphereGeometry(0.016, 8, 5), mats.mouth);
  mouth.scale.set(1.2, 0.08, 0.4);
  mouth.position.set(0, -0.056, 0.088);
  head.add(smile, mouth);

  if (who === 'ustaz') {
    // A white kopiah, a short beard and moustache, and glasses.
    const kopiah = mesh(new THREE.CylinderGeometry(0.1, 0.104, 0.075, 12), facet(c.cap));
    kopiah.position.y = 0.085;
    const top = mesh(new THREE.SphereGeometry(0.1, 12, 4, 0, Math.PI * 2, 0, Math.PI * 0.18), facet(c.cap));
    // The cap's rim (r·cos 0.18π ≈ 0.084 above its centre) meets the cylinder's top at 0.1225.
    top.position.y = 0.038;
    const band = mesh(new THREE.TorusGeometry(0.103, 0.006, 4, 16), facet(0xdcd3bf));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.06;
    head.add(kopiah, top, band);
    const hair = mesh(new THREE.SphereGeometry(0.108, 8, 4, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.25), mats.hair);
    hair.scale.set(0.9, 1.1, 0.98);
    hair.position.z = -0.01;
    head.add(hair);
    const beard = mesh(new THREE.IcosahedronGeometry(0.068, 0), mats.hair);
    beard.scale.set(1.15, 0.8, 0.7);
    beard.position.set(0, -0.085, 0.045);
    const moustache = mesh(new THREE.BoxGeometry(0.05, 0.011, 0.012), mats.hair);
    moustache.position.set(0, -0.035, 0.098);
    head.add(beard, moustache);
    const frame = new THREE.MeshBasicMaterial({ color: 0x2a2528 });
    for (const s of [-1, 1]) {
      const lens = mesh(new THREE.TorusGeometry(0.025, 0.004, 4, 12), frame);
      lens.position.set(s * 0.037, 0.01, 0.102);
      head.add(lens);
    }
    const bridge = mesh(new THREE.BoxGeometry(0.024, 0.004, 0.004), frame);
    bridge.position.set(0, 0.014, 0.106);
    head.add(bridge);
    // The baju Melayu's collar.
    const collar = mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 12), mats.trim);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.48;
    upper.add(collar);
  } else {
    // The tudung labuh: a hood round the face, the inner cap across the forehead, and the cloth
    // falling over the shoulders to the chest.
    const hoodMat = facet(c.hood, { side: THREE.DoubleSide });
    const hood = mesh(sphereWithHole(0.146, 30, 20, Math.PI * 0.86, (d) => d.z > 0.15 && (d.x / 0.56) ** 2 + ((d.y - 0.03) / 0.66) ** 2 < 1), hoodMat);
    hood.scale.set(0.97, 1.16, 1);
    hood.position.set(0, -0.004, -0.01);
    const innerCap = mesh(new THREE.SphereGeometry(0.113, 14, 4, Math.PI / 2 - 1.1, 2.2, Math.PI * 0.2, Math.PI * 0.13), facet(c.inner));
    innerCap.scale.set(0.9, 1.12, 0.98);
    head.add(hood, innerCap);
    const drape = mesh(khimar(), hoodMat);
    drape.scale.z = 0.7;
    upper.add(drape);
  }
  upper.add(head);

  // The ustazah's shoulders a little narrower, so her tudung falls from them, not out over them.
  const sx = who === 'ustazah' ? 0.19 : 0.215;
  const armR = makeArm(mats); // the teacher's right hand: on our left
  armR.shoulder.position.set(-sx, 0.44, 0);
  const armL = makeArm(mats);
  armL.shoulder.position.set(sx, 0.44, 0);
  upper.add(armR.shoulder, armL.shoulder);

  return { root, upper, torso, head, eyes, mouth, armR, armL };
}

/** The low table, the rehal crossed on it, and the open Mushaf (its pages plain). */
function makeTable() {
  const g = new THREE.Group();
  const wood = facet(0x8a5a3a);
  const top = mesh(new THREE.BoxGeometry(0.9, 0.04, 0.42), wood);
  top.position.y = 0.2;
  g.add(top);
  for (const x of [-0.4, 0.4]) for (const z of [-0.17, 0.17]) {
    const leg = mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), wood);
    leg.position.set(x, 0.1, z);
    g.add(leg);
  }
  const rehal = new THREE.Group();
  const rw = facet(0xa8723f);
  for (const s of [-1, 1]) {
    const board = mesh(new THREE.BoxGeometry(0.28, 0.012, 0.2), rw);
    board.rotation.z = s * 0.5;
    board.position.set(s * 0.115, 0.075, 0);
    rehal.add(board);
    // The open Mushaf on it: a cover and its pages.
    const cover = mesh(new THREE.BoxGeometry(0.2, 0.012, 0.15), facet(0x2e6b4f));
    cover.rotation.z = s * 0.42;
    cover.position.set(s * 0.1, 0.1, 0);
    const page = mesh(new THREE.BoxGeometry(0.18, 0.008, 0.13), facet(0xf6efdc));
    page.rotation.z = s * 0.42;
    page.position.set(s * 0.095, 0.107, 0);
    rehal.add(cover, page);
  }
  rehal.position.set(0, 0.22, 0.02);
  rehal.rotation.x = -0.55;
  g.add(rehal);
  return g;
}

/** The surau: a warm wall with two arched windows and a band of tiles, and a patterned carpet. */
function makeRoom() {
  const g = new THREE.Group();
  const wall = mesh(new THREE.PlaneGeometry(8, 4), facet(0xefe2c8));
  wall.position.set(0, 1.6, -0.9);
  g.add(wall);
  const tiles = mesh(new THREE.PlaneGeometry(8, 0.5), facet(0x3f8f7a));
  tiles.position.set(0, 0.25, -0.89);
  g.add(tiles);
  const trimLine = mesh(new THREE.PlaneGeometry(8, 0.04), facet(0xd4a73c));
  trimLine.position.set(0, 0.52, -0.885);
  g.add(trimLine);
  const arch = new THREE.Shape();
  const w = 0.34;
  arch.moveTo(-w, 0);
  arch.lineTo(-w, 0.6);
  arch.absarc(0, 0.6, w, Math.PI, 0, true);
  arch.lineTo(w, 0);
  arch.lineTo(-w, 0);
  for (const x of [-1.25, 1.25]) {
    const frame = mesh(new THREE.ShapeGeometry(arch), facet(0xc99b4a));
    frame.scale.setScalar(1.12);
    frame.position.set(x, 0.66, -0.885);
    const glass = mesh(new THREE.ShapeGeometry(arch), new THREE.MeshBasicMaterial({ color: 0xbfe2ef }));
    glass.position.set(x, 0.7, -0.88);
    const bar = mesh(new THREE.PlaneGeometry(0.025, 0.9), facet(0xc99b4a));
    bar.position.set(x, 1.12, -0.875);
    g.add(frame, glass, bar);
  }
  const carpet = mesh(new THREE.PlaneGeometry(8, 3), facet(0x9c3b3b));
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0, 0.4);
  g.add(carpet);
  for (const z of [-0.3, 0.9]) {
    const stripe = mesh(new THREE.PlaneGeometry(8, 0.06), facet(0xe0b25a));
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(0, 0.002, z);
    g.add(stripe);
  }
  return g;
}

/** Each pose: the angles each joint eases towards. R is the teacher's right arm (our left). */
const POSES = {
  // Hands resting on the table, either side of the rehal.
  idle: { upperX: 0.04, headX: 0.06, headY: 0, headZ: 0, R: [-0.55, 0, -0.12, -1.05, 0, 0], L: [-0.55, 0, 0.12, -1.05, 0, 0] },
  // Pointing down at the question below.
  point: { upperX: 0.1, headX: 0.18, headY: -0.08, headZ: 0, R: [-1.25, 0, -0.18, -0.35, 0, 0], L: [-0.55, 0, 0.12, -1.05, 0, 0] },
  // A hand cupped to the ear, leaning in to listen.
  listen: { upperX: 0.12, headX: 0.05, headY: 0.05, headZ: -0.14, R: [-0.2, 0, -1.05, -2.35, 0, 0.35], L: [-0.55, 0, 0.12, -1.05, 0, 0] },
  // A hand on the chin: time is running short.
  think: { upperX: 0.02, headX: -0.06, headY: 0.12, headZ: 0.06, R: [-0.75, 0, -0.32, -2.3, 0, 0.25], L: [-0.55, 0, 0.12, -1.05, 0, 0] },
  // Waving hello.
  wave: { upperX: 0, headX: 0, headY: 0, headZ: 0.06, R: [0, 0, -2.5, -0.3, 0, 0], L: [-0.55, 0, 0.12, -1.05, 0, 0] },
  // Both hands raised: MasyaAllah!
  cheer: { upperX: -0.04, headX: -0.12, headY: 0, headZ: 0, R: [0, 0, -2.55, -0.25, 0, 0], L: [0, 0, 2.55, -0.25, 0, 0] },
};

/**
 * Builds the class on `canvas`. Returns { setGuru(who), pose(name), gesture(name), talk(on),
 * wake(), dispose() }, or throws when WebGL can't run (main.js then keeps the drawn portrait).
 */
export function createStage(canvas, { guru = 'ustaz' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xefe2c8);
  scene.add(new THREE.HemisphereLight(0xfff4e2, 0x6a4c3c, 1.2));
  const sun = new THREE.DirectionalLight(0xffe6c4, 2.2);
  sun.position.set(-2, 3, 3);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd8e6ff, 0.5);
  fill.position.set(2.5, 1.5, 2);
  scene.add(fill);

  scene.add(makeRoom());
  const table = makeTable();
  table.position.set(0, 0, 0.42);
  scene.add(table);

  const camera = new THREE.PerspectiveCamera(30, 2, 0.05, 20);
  const look = new THREE.Vector3(0, 0.55, 0);

  const teachers = { ustaz: makeTeacher('ustaz'), ustazah: makeTeacher('ustazah') };
  let t = teachers[guru] ?? teachers.ustaz;
  for (const x of Object.values(teachers)) {
    x.root.visible = x === t;
    scene.add(x.root);
  }

  // Joint angles now and where they are heading.
  const now = structuredClone(POSES.idle);
  let target = POSES.idle;
  let held = 'idle';
  let moment = null; // { name, until }
  let talking = false;
  let blinkAt = 0;
  let frame = 0;
  let last = 0;
  let paused = false;
  let wakeUntil = 0;

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fit the teacher and the table whatever the shape: further back on a narrow canvas.
    const dist = Math.max(2.1, 2.1 * (1.9 / camera.aspect));
    camera.position.set(0, 0.95, dist);
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    wake(300);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  function ease(a, b, k) {
    return a + (b - a) * k;
  }

  function apply(time, dt) {
    const k = Math.min(1, dt * 7);
    const goal = moment && moment.name in POSES ? POSES[moment.name] : target;
    for (const key of ['upperX', 'headX', 'headY', 'headZ']) now[key] = ease(now[key], goal[key], k);
    for (const side of ['R', 'L']) for (let i = 0; i < 6; i++) now[side][i] = ease(now[side][i], goal[side][i], k);
    // Breathing, and a small sway.
    const breath = Math.sin(time * 1.7);
    t.torso.scale.y = 1 + breath * 0.012;
    t.upper.rotation.x = now.upperX + breath * 0.006;
    let hx = now.headX + Math.sin(time * 0.7) * 0.015;
    let hy = now.headY + Math.sin(time * 0.43) * 0.03;
    // Moments on top of the pose: a nod, a shake of the head.
    if (moment?.name === 'nod') hx += Math.sin((moment.until - time) * 14) * 0.13 * Math.min(1, (moment.until - time) * 2);
    if (moment?.name === 'shake') hy += Math.sin((moment.until - time) * 12) * 0.16 * Math.min(1, (moment.until - time) * 2);
    t.head.rotation.set(hx, hy, now.headZ);
    for (const [arm, side] of [[t.armR, 'R'], [t.armL, 'L']]) {
      const a = now[side];
      arm.shoulder.rotation.set(a[0], a[1], a[2]);
      arm.elbow.rotation.set(a[3], a[4], a[5]);
    }
    // The waving hand.
    if (held === 'wave' && !moment) t.armR.elbow.rotation.z = Math.sin(time * 7) * 0.35;
    // Blinking every few seconds.
    if (time > blinkAt) blinkAt = time + 2.5 + Math.random() * 3;
    const shut = blinkAt - time > 0 && blinkAt - time < 0.12;
    for (const e of t.eyes) e.scale.y = shut ? 0.15 : 1.35;
    // The mouth opens and closes while the teacher speaks.
    t.mouth.scale.y = talking ? 0.25 + Math.abs(Math.sin(time * 15)) * 0.75 : ease(t.mouth.scale.y, 0.08, k);
    if (moment && time > moment.until) moment = null;
  }

  function loop(ms) {
    frame = 0;
    if (paused || document.hidden || !canvas.isConnected || !canvas.offsetParent) return;
    const time = ms / 1000;
    const dt = last ? Math.min(0.1, time - last) : 0;
    // About 30 frames a second: skip a frame when the last was too recent.
    if (last && time - last < 1 / 32) {
      frame = requestAnimationFrame(loop);
      return;
    }
    last = time;
    apply(time, dt);
    renderer.render(scene, camera);
    // Keep going while the teacher moves; idle, a slower breath every few frames is enough.
    const busy = talking || moment || held !== 'idle' || performance.now() < wakeUntil;
    if (busy) frame = requestAnimationFrame(loop);
    else frame = setTimeout(() => requestAnimationFrame(loop), 90);
  }

  function wake(ms = 600) {
    wakeUntil = Math.max(wakeUntil, performance.now() + ms);
    if (!frame) {
      last = 0;
      frame = requestAnimationFrame(loop);
    }
  }

  const onVisible = () => { if (!document.hidden) wake(); };
  document.addEventListener('visibilitychange', onVisible);
  resize();

  return {
    setGuru(who) {
      t = teachers[who] ?? teachers.ustaz;
      for (const x of Object.values(teachers)) x.root.visible = x === t;
      wake();
    },
    /** A pose held until the next: idle, point, listen, think, wave. */
    pose(name) {
      if (!POSES[name]) return;
      held = name;
      target = POSES[name];
      wake(800);
    },
    /** A moment: nod, shake, cheer. */
    gesture(name, seconds = name === 'cheer' ? 1.8 : 0.9) {
      moment = { name, until: performance.now() / 1000 + seconds };
      wake(seconds * 1000 + 600);
    },
    talk(on) {
      talking = on;
      wake();
    },
    pause(p) {
      paused = p;
      if (!p) wake();
    },
    wake,
    dispose() {
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisible);
      cancelAnimationFrame(frame);
      renderer.dispose();
    },
  };
}
