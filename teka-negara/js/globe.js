// Teka Negara's globe, in Three.js (shared/vendor): the countries drawn onto the sphere's
// texture, a sharper patch of texture round the country being asked (so even Singapore has a
// clear outline up close), great-circle arcs from wrong guesses, a glow of atmosphere and
// stars. The land is drawn flat, or over a photo of the Earth (NASA's Blue Marble) when the
// player picks it. The camera is the game's: it flies to each country and widens its view as
// the clock runs; the player can't move it (only the Zoom Keluar hint does). The globe fills the
// screen; the part between the bar and the panel is framed as the view.
import * as THREE from '../../shared/vendor/three.module.min.js';

const RAD = Math.PI / 180;

/**
 * A point on the unit sphere for (lat, lng), as Three's SphereGeometry maps an equirectangular
 * texture onto it: u = 0 at lng −180 (−x), lng 0 at +x, north up (+y).
 */
export function latLngToXYZ(lat, lng, r = 1) {
  const phi = (lng + 180) * RAD, la = lat * RAD;
  return [-Math.cos(phi) * Math.cos(la) * r, Math.sin(la) * r, Math.sin(phi) * Math.cos(la) * r];
}

export const COLOURS = {
  ocean: '#0b2a4a',
  grid: 'rgba(140, 190, 255, 0.09)',
  land: '#4f7a63',
  border: 'rgba(225, 245, 232, 0.55)',
  target: '#ffd54a',
  right: '#2bc48a',
  missed: '#ef5350',
  near: '#ffa726',
  far: '#e2566b',
  photoBorder: 'rgba(255, 255, 255, 0.42)',
};

/**
 * The part of an equirectangular `image` of the whole Earth that `view` shows, drawn to fill it
 * (repeated 360° either side, so a view across the 180° meridian is whole).
 */
function drawImageView(ctx, image, view, sx, sy) {
  const { lng0, lngLen, lat1, latLen } = view;
  const iw = image.naturalWidth || image.width, ih = image.naturalHeight || image.height;
  const top = Math.min(90, lat1), bottom = Math.max(-90, lat1 - latLen);
  for (const shift of [-360, 0, 360]) {
    const a = Math.max(lng0, -180 + shift), b = Math.min(lng0 + lngLen, 180 + shift);
    if (b <= a) continue;
    ctx.drawImage(image,
      ((a - (-180 + shift)) / 360) * iw, ((90 - top) / 180) * ih, ((b - a) / 360) * iw, ((top - bottom) / 180) * ih,
      (a - lng0) * sx, (lat1 - top) * sy, (b - a) * sx, (top - bottom) * sy);
  }
}

/**
 * One drawing of the map: lng0 … lng0 + lngLen across, lat1 down to lat1 − latLen. With `image`
 * (a photo of the Earth) the land isn't filled: only the countries coloured by `fillOf` are,
 * see-through, with their outline in the same colour. Borders between countries only with
 * `borders` (the Sempadan hint, and once a country is answered).
 */
function drawMap(ctx, w, h, view, shapes, { fillOf, lineWidth, image = null, borders = false }) {
  const { lng0, lngLen, lat1, latLen } = view;
  const sx = w / lngLen, sy = h / latLen;
  ctx.fillStyle = COLOURS.ocean;
  ctx.fillRect(0, 0, w, h);
  if (image) {
    drawImageView(ctx, image, view, sx, sy);
  } else {
    ctx.strokeStyle = COLOURS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let lng = Math.ceil(lng0 / 15) * 15; lng <= lng0 + lngLen; lng += 15) { const x = (lng - lng0) * sx; ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let lat = Math.floor(lat1 / 15) * 15; lat >= lat1 - latLen; lat -= 15) { const y = (lat1 - lat) * sy; ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }
  ctx.lineJoin = 'round';
  for (const s of shapes) {
    const [minLng, minLat, maxLng, maxLat] = s.box;
    if (maxLat < lat1 - latLen || minLat > lat1) continue;
    for (const shift of [-360, 0, 360]) {
      if (maxLng + shift < lng0 || minLng + shift > lng0 + lngLen) continue;
      ctx.beginPath();
      for (const poly of s.polygons) {
        for (const ring of poly) {
          for (let i = 0; i < ring.length; i++) {
            const x = (ring[i][0] + shift - lng0) * sx, y = (lat1 - ring[i][1]) * sy;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          ctx.closePath();
        }
      }
      const fill = fillOf(s.id);
      let line = null;
      if (!image) {
        ctx.fillStyle = fill ?? COLOURS.land;
        ctx.fill('evenodd');
        if (borders) { line = COLOURS.border; ctx.lineWidth = lineWidth; }
      } else if (fill) {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = fill;
        ctx.fill('evenodd');
        ctx.globalAlpha = 1;
        line = fill;
        ctx.lineWidth = lineWidth * 1.8;
      } else if (borders) {
        line = COLOURS.photoBorder;
        ctx.lineWidth = lineWidth;
      }
      if (line && s.id !== 'Antarctica') { ctx.strokeStyle = line; ctx.stroke(); }
    }
  }
}

const ATMOSPHERE = {
  vertexShader: 'varying vec3 vN; void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec3 vN; void main() { float k = pow(max(0.0, 0.7 - dot(vN, vec3(0.0, 0.0, 1.0))), 2.6); gl_FragColor = vec4(0.35, 0.7, 1.0, 1.0) * k * 1.6; }',
};
// Darkens the globe towards its edge, so it reads as a ball rather than a flat disc.
const SHADE = {
  vertexShader: 'varying vec3 vN; void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec3 vN; void main() { float k = 1.0 - max(0.0, dot(vN, vec3(0.0, 0.0, 1.0))); gl_FragColor = vec4(0.0, 0.02, 0.06, pow(k, 2.2) * 0.6); }',
};

const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

/**
 * The globe in `container`, drawing `shapes` (geo.js decodeTopology, each with `box`).
 * Returns its controls.
 */
export function createGlobe(container, shapes) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.domElement.className = 'tn-canvas';
  container.append(renderer.domElement);
  const maxTex = renderer.capabilities.maxTextureSize;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.005, 200);

  // The whole map, and the sharper patch round the country asked.
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = Math.min(4096, maxTex);
  baseCanvas.height = baseCanvas.width / 2;
  const baseTex = new THREE.CanvasTexture(baseCanvas);
  baseTex.colorSpace = THREE.SRGBColorSpace;
  baseTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.MeshBasicMaterial({ map: baseTex }));
  scene.add(earth);

  const patchCanvas = document.createElement('canvas');
  patchCanvas.width = patchCanvas.height = Math.min(2048, maxTex);
  const patchTex = new THREE.CanvasTexture(patchCanvas);
  patchTex.colorSpace = THREE.SRGBColorSpace;
  patchTex.anisotropy = baseTex.anisotropy;
  const patchMat = new THREE.MeshBasicMaterial({ map: patchTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  let patch = null; // { mesh, view }

  const shade = new THREE.Mesh(new THREE.SphereGeometry(1.003, 96, 64), new THREE.ShaderMaterial({ ...SHADE, transparent: true, depthWrite: false }));
  scene.add(shade);
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.13, 96, 64), new THREE.ShaderMaterial({ ...ATMOSPHERE, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  scene.add(air);

  // Stars.
  {
    const n = 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = 60;
      pos.set([Math.sqrt(1 - u * u) * Math.cos(t) * r, u * r, Math.sqrt(1 - u * u) * Math.sin(t) * r], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.75 })));
  }

  const arcs = new THREE.Group();
  scene.add(arcs);

  let fillOf = () => null;
  let image = null; // the Earth photo, when picked
  let borders = false;
  const insets = { top: 0, bottom: 0 }; // px of the canvas under the bar and the panel, as framed
  const insetGoal = { top: 0, bottom: 0 }; // … and as they are (eased to, so the view glides)
  let onView = null;
  const view = { lat: 10, lng: 105, alt: 2.6 };
  let flight = null; // { from, to, t0, ms }
  let altGoal = null;
  let running = false, raf = 0;

  function redraw() {
    drawMap(baseCanvas.getContext('2d'), baseCanvas.width, baseCanvas.height, { lng0: -180, lngLen: 360, lat1: 90, latLen: 180 }, shapes,
      { fillOf, lineWidth: baseCanvas.width / 4096 * 1.1, image, borders });
    baseTex.needsUpdate = true;
    if (patch) {
      drawMap(patchCanvas.getContext('2d'), patchCanvas.width, patchCanvas.height, patch.view, shapes, { fillOf, lineWidth: 1.6, image, borders });
      patchTex.needsUpdate = true;
    }
  }

  // The globe fills the screen, under the bar and the panel: the camera frames the part between
  // them as it would a canvas of that size (40° high), centred there.
  // While the phone's keyboard is up the screen is shorter; framing the smaller gap the same
  // way would widen the view and show more of the globe than the round allows. So with
  // `held`, the gap is framed as if the screen were still `held` px tall: the same scale,
  // the country centred in what's left of the gap, its edges maybe cut off.
  let size = { w: 1, h: 1 };
  let held = 0, releasing = false;
  function resize() {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    // Let go once the screen is its full height again (not while the keyboard is still going
    // down, or the view would widen for a moment), or when it's turned round.
    if (w !== size.w || (releasing && h >= held)) { held = 0; releasing = false; }
    size = { w, h };
    renderer.setSize(size.w, size.h, false);
    project();
  }
  function project() {
    const { w, h } = size;
    const open = Math.max(1, Math.max(h, held) - insets.top - insets.bottom);
    camera.aspect = w / h;
    // (At most 110°: with the phone's keyboard up the gap can be small.)
    camera.fov = Math.min(110, 2 * Math.atan(Math.tan(20 * RAD) * h / open) / RAD);
    const dy = (insets.bottom - insets.top) / 2;
    if (dy) camera.setViewOffset(w, h, 0, dy, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  function placeCamera() {
    const lat = Math.max(-80, Math.min(80, view.lat));
    const [x, y, z] = latLngToXYZ(lat, view.lng, 1 + view.alt);
    camera.position.set(x, y, z);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
  }

  function frame(now) {
    raf = running ? requestAnimationFrame(frame) : 0;
    if (flight) {
      const k = Math.min(1, (now - flight.t0) / flight.ms), e = ease(k);
      const { from, to } = flight;
      let dLng = to.lng - from.lng;
      dLng -= Math.round(dLng / 360) * 360;
      view.lat = from.lat + (to.lat - from.lat) * e;
      view.lng = from.lng + dLng * e;
      view.alt = from.alt + (to.alt - from.alt) * e + flight.bump * Math.sin(Math.PI * e);
      if (k >= 1) flight = null;
    } else if (altGoal != null) {
      view.alt += (altGoal - view.alt) * 0.08;
    }
    if (insets.top !== insetGoal.top || insets.bottom !== insetGoal.bottom) {
      for (const k of ['top', 'bottom']) {
        const d = insetGoal[k] - insets[k];
        insets[k] = Math.abs(d) < 0.5 ? insetGoal[k] : insets[k] + d * 0.15;
      }
      project();
    }
    placeCamera();
    onView?.(view);
    renderer.render(scene, camera);
  }

  return {
    canvas: renderer.domElement,
    /**
     * Countries' colours: fill(id) → a CSS colour, or null for plain land; and whether borders
     * between countries are drawn. Redraws the map.
     */
    setColours(fill, withBorders = borders) { fillOf = fill; borders = withBorders; redraw(); },
    /**
     * Draws the sharper patch round `place` ({ lat, lng, span }), or none. Call setColours after
     * (or it draws with the colours already set).
     */
    focus(place) {
      if (patch) { earth.remove(patch.mesh); patch.mesh.geometry.dispose(); patch = null; }
      if (!place) { redraw(); return; }
      const latLen = Math.max(10, Math.min(60, place.span * 2.6));
      const lngLen = Math.max(10, Math.min(140, latLen / Math.cos(Math.min(70, Math.abs(place.lat)) * RAD)));
      const lat1 = Math.min(89.5, Math.max(-89.5 + latLen, place.lat + latLen / 2));
      const v = { lng0: place.lng - lngLen / 2, lngLen, lat1, latLen };
      const geom = new THREE.SphereGeometry(1.0008, 96, 96, (v.lng0 + 180) * RAD, lngLen * RAD, (90 - lat1) * RAD, latLen * RAD);
      const mesh = new THREE.Mesh(geom, patchMat);
      earth.add(mesh);
      patch = { mesh, view: v };
      redraw();
    },
    /** A great-circle arc from a to b ({ lat, lng }), lifted off the surface, in `colour`. */
    addArc(a, b, colour) {
      const va = new THREE.Vector3(...latLngToXYZ(a.lat, a.lng)), vb = new THREE.Vector3(...latLngToXYZ(b.lat, b.lng));
      const angle = va.angleTo(vb);
      const pts = [];
      for (let i = 0; i <= 64; i++) {
        const t = i / 64;
        const p = new THREE.Vector3().copy(va).multiplyScalar(Math.sin((1 - t) * angle)).addScaledVector(vb, Math.sin(t * angle));
        if (angle > 1e-6) p.divideScalar(Math.sin(angle)); else p.copy(va);
        p.setLength(1.006 + (0.04 + 0.22 * angle / Math.PI) * Math.sin(Math.PI * t));
        pts.push(p);
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: 0.95 }));
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.008, 24), new THREE.MeshBasicMaterial({ color: colour }));
      dot.position.copy(va).setLength(1.005);
      dot.lookAt(va.clone().multiplyScalar(2));
      arcs.add(line, dot);
    },
    clearArcs() {
      for (const o of [...arcs.children]) { o.geometry.dispose(); o.material.dispose(); arcs.remove(o); }
    },
    /** Flies the camera to { lat, lng, alt } (alt: height above the surface, in globe radii). */
    flyTo(to, ms = 1000) {
      const from = { ...view };
      const dist = Math.acos(Math.max(-1, Math.min(1,
        Math.sin(from.lat * RAD) * Math.sin(to.lat * RAD) + Math.cos(from.lat * RAD) * Math.cos(to.lat * RAD) * Math.cos((to.lng - from.lng) * RAD))));
      altGoal = to.alt;
      flight = { from, to, t0: performance.now(), ms, bump: Math.min(1.2, dist * 0.5) };
    },
    /** Draws the land over `img` (an equirectangular photo of the Earth), or flat with null. */
    setImage(img) { if (img !== image) { image = img; redraw(); } },
    /**
     * How much of the canvas the bar (top) and the panel (bottom) cover, in CSS px; the view
     * glides to centre on the rest (at once with `now`).
     */
    setInsets(top, bottom, now = false) {
      insetGoal.top = top;
      insetGoal.bottom = bottom;
      if (now) { insets.top = top; insets.bottom = bottom; project(); }
    },
    /**
     * On: keep the view's scale for the screen's present height, however short it gets (the
     * phone's keyboard opening). Off: frame the screen as it is again, once it is full height.
     */
    holdScale(on) {
      if (on) { held = Math.max(held, size.h); releasing = false; }
      else if (size.h >= held) { held = 0; releasing = false; project(); }
      else releasing = true;
    },
    /** fn(view) after each move of the camera ({ lat, lng, alt }), or null. */
    set onView(fn) { onView = fn; },
    /** Eases the camera's height towards `alt` (the round's widening view). */
    setAltitude(alt) { altGoal = alt; },
    get flying() { return Boolean(flight); },
    get view() { return { ...view }; },
    start() { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } },
    stop() { running = false; cancelAnimationFrame(raf); raf = 0; },
  };
}
