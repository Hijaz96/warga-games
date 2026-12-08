// Guru Vokal on a 2D canvas: each stage's scenery in parallax layers (sky, far, near, ground),
// painted once into offscreen canvases and slid along, with UiTM's landmarks and an Arked Warga
// sign in every stage; the stage's own obstacles (flag poles, book stacks, speaker stacks, arcade
// cabinets, degree scrolls); the notes; the bird, a magpie-robin (murai) in a gold bow tie who
// opens its beak to sing; sparkles, feathers and the voice meter on the left.
import { GATE_W, RUNGS, SOLFA, gapAt, rungY } from './levels.js';
import { BIRD_R, NOTE_R } from './rules.js';

/** Where the bird flies across the screen, as a share of the width. */
export const BIRD_AT = 0.3;
/** The notes' colours, do to do' (a rainbow, as on a classroom chart). */
export const RUNG_COLOURS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#00acc1', '#1e88e5', '#8e24aa', '#d81b60'];

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const FONT = "Lexend, system-ui, -apple-system, 'Segoe UI', sans-serif";

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

// ---------- drawing helpers ----------

/** Calls draw(x) at x and at x ± the tile's width when it crosses an edge, so the tile wraps. */
function wrap(tw, x, w, draw) {
  draw(x);
  if (x < 0) draw(x + tw);
  if (x + w > tw) draw(x - tw);
}

function text(g, str, x, y, { size = 20, colour = '#fff', weight = 800, align = 'center', glow = null, spacing = 0 } = {}) {
  g.save();
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
  if (glow) { g.shadowColor = glow; g.shadowBlur = size * 0.6; }
  g.fillStyle = colour;
  g.fillText(str, x, y);
  if (glow) g.fillText(str, x, y);
  g.restore();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
}

/** A block of a building with rows of windows. */
function block(g, x, base, w, h, colour, { win = null, cols = 0, rows = 0, lit = 0.5 } = {}) {
  g.fillStyle = colour;
  g.fillRect(x, base - h, w, h);
  if (!win || !cols) return;
  const ww = (w / cols) * 0.5, wh = (h / rows) * 0.42;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      g.fillStyle = Math.random() < lit ? win : 'rgba(0,0,0,0.18)';
      g.fillRect(x + (c + 0.25) * (w / cols), base - h + (r + 0.3) * (h / rows), ww, wh);
    }
  }
}

function tree(g, x, base, s, leaf, trunk = '#6d4c41') {
  g.fillStyle = trunk;
  g.fillRect(x - s * 0.08, base - s * 0.9, s * 0.16, s * 0.9);
  g.fillStyle = leaf;
  for (const [dx, dy, r] of [[0, -1.15, 0.55], [-0.42, -0.85, 0.42], [0.42, -0.85, 0.42], [0, -0.75, 0.45]]) {
    g.beginPath();
    g.arc(x + dx * s, base + dy * s, r * s, 0, TAU);
    g.fill();
  }
}

function palm(g, x, base, s, leaf = '#2e7d32') {
  g.strokeStyle = '#7b5e3b';
  g.lineWidth = s * 0.09;
  g.beginPath();
  g.moveTo(x, base);
  g.quadraticCurveTo(x + s * 0.15, base - s * 0.6, x + s * 0.05, base - s * 1.3);
  g.stroke();
  g.strokeStyle = leaf;
  g.lineWidth = s * 0.07;
  g.lineCap = 'round';
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (k - 3) * 0.48;
    g.beginPath();
    g.moveTo(x + s * 0.05, base - s * 1.3);
    g.quadraticCurveTo(x + s * 0.05 + Math.cos(a) * s * 0.4, base - s * 1.3 + Math.sin(a) * s * 0.2 - s * 0.1, x + s * 0.05 + Math.cos(a) * s * 0.65, base - s * 1.3 + Math.sin(a) * s * 0.3 + s * 0.25);
    g.stroke();
  }
}

function lamp(g, x, base, h, glow = null) {
  g.fillStyle = '#37474f';
  g.fillRect(x - 2, base - h, 4, h);
  g.fillRect(x - 2, base - h, 14, 3);
  if (glow) {
    const r = g.createRadialGradient(x + 12, base - h + 6, 0, x + 12, base - h + 6, h * 0.25);
    r.addColorStop(0, glow);
    r.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = r;
    g.beginPath();
    g.arc(x + 12, base - h + 6, h * 0.25, 0, TAU);
    g.fill();
  }
  g.fillStyle = glow ? '#fff3c4' : '#cfd8dc';
  g.fillRect(x + 7, base - h + 3, 10, 4);
}

/** A flag on a pole, in UiTM's purple and gold. */
function flag(g, x, base, h) {
  g.fillStyle = '#90a4ae';
  g.fillRect(x - 1.5, base - h, 3, h);
  g.fillStyle = '#6a1b9a';
  g.fillRect(x + 1.5, base - h + 2, h * 0.28, h * 0.17);
  g.fillStyle = '#ffc107';
  g.fillRect(x + 1.5, base - h + 2 + h * 0.11, h * 0.28, h * 0.06);
}

/** The Arked Warga sign: a game pad and the name, gold on purple (or as neon). */
function arkedSign(g, x, y, w, { neon = false } = {}) {
  const h = w * 0.3;
  g.save();
  if (neon) {
    g.strokeStyle = '#ff4fd8';
    g.lineWidth = Math.max(2, w * 0.012);
    g.shadowColor = '#ff4fd8';
    g.shadowBlur = w * 0.05;
    roundRect(g, x, y, w, h, h * 0.18);
    g.stroke();
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(20, 4, 40, 0.85)';
    g.fill();
  } else {
    g.fillStyle = '#4a148c';
    roundRect(g, x, y, w, h, h * 0.16);
    g.fill();
    g.strokeStyle = '#ffc107';
    g.lineWidth = Math.max(2, w * 0.012);
    g.stroke();
  }
  // A little game pad.
  const px = x + h * 0.55, py = y + h * 0.5, pr = h * 0.28;
  g.fillStyle = neon ? '#47f7ff' : '#ffc107';
  if (neon) { g.shadowColor = '#47f7ff'; g.shadowBlur = w * 0.03; }
  roundRect(g, px - pr, py - pr * 0.55, pr * 2, pr * 1.1, pr * 0.5);
  g.fill();
  g.fillStyle = neon ? '#14042a' : '#4a148c';
  g.fillRect(px - pr * 0.62, py - pr * 0.08, pr * 0.5, pr * 0.16);
  g.fillRect(px - pr * 0.45, py - pr * 0.25, pr * 0.16, pr * 0.5);
  g.beginPath();
  g.arc(px + pr * 0.45, py - pr * 0.08, pr * 0.12, 0, TAU);
  g.arc(px + pr * 0.25, py + pr * 0.16, pr * 0.12, 0, TAU);
  g.fill();
  g.restore();
  text(g, 'ARKED', x + h * 1.05 + (w - h * 1.05) / 2, y + h * 0.33, { size: h * 0.3, colour: neon ? '#47f7ff' : '#fff', glow: neon ? '#47f7ff' : null, spacing: 1 });
  text(g, 'WARGA', x + h * 1.05 + (w - h * 1.05) / 2, y + h * 0.7, { size: h * 0.3, colour: neon ? '#ff8bec' : '#ffc107', glow: neon ? '#ff4fd8' : null, spacing: 1 });
}

/** "UiTM" in big letters, with the full name small beneath when there's room. */
function uitmLetters(g, x, y, size, colour, { glow = null, sub = null } = {}) {
  text(g, 'UiTM', x, y, { size, colour, glow, weight: 800 });
  if (sub) text(g, sub, x, y + size * 0.72, { size: size * 0.2, colour, weight: 600, spacing: 1 });
}

/** Menara SAAS: a slender tower with a crown, UiTM Shah Alam's landmark. */
function tower(g, x, base, h, colour, lit = null) {
  const w = h * 0.12;
  g.fillStyle = colour;
  g.fillRect(x - w / 2, base - h * 0.82, w, h * 0.82);
  g.fillRect(x - w * 0.8, base - h * 0.86, w * 1.6, h * 0.05);
  g.beginPath();
  g.moveTo(x - w * 0.55, base - h * 0.86);
  g.lineTo(x, base - h);
  g.lineTo(x + w * 0.55, base - h * 0.86);
  g.fill();
  if (lit) {
    g.fillStyle = lit;
    for (let k = 0; k < 9; k++) g.fillRect(x - w * 0.2, base - h * 0.78 + k * h * 0.085, w * 0.4, h * 0.03);
  }
}

/** Dewan Agung Tuanku Canselor: a wide hall under a great curved roof. */
function hall(g, x, base, w, colour, roof, lit = null) {
  const h = w * 0.3;
  g.fillStyle = colour;
  g.fillRect(x, base - h, w, h);
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(x - w * 0.05, base - h);
  g.quadraticCurveTo(x + w / 2, base - h - w * 0.32, x + w * 1.05, base - h);
  g.closePath();
  g.fill();
  // Columns along the front.
  g.fillStyle = lit ?? 'rgba(255,255,255,0.35)';
  for (let k = 0; k < 9; k++) g.fillRect(x + w * 0.06 + k * w * 0.11, base - h * 0.85, w * 0.035, h * 0.85);
}

// ---------- the stages ----------

/**
 * Each stage: sky (top and bottom colours), its painters for the far and near layers and the
 * ground (g, tw, H, hz: the horizon, U: the play area's height in px), the obstacle's look, the
 * colour of the voice meter, and whether it is night (the bird's outline glows).
 */
const STAGE_ART = {
  gerbang: {
    sky: ['#7cc6f5', '#dff4ff'], night: false, ink: '#1b2a49',
    far(g, tw, H, hz) {
      // Hills, the campus skyline in lavender, Menara SAAS, and the Arked Warga airship.
      g.fillStyle = '#bfe3c0';
      g.beginPath();
      g.moveTo(0, hz);
      for (let x = 0; x <= tw; x += 20) g.lineTo(x, hz - 40 - 18 * Math.sin((x / tw) * TAU * 2) - 10 * Math.sin((x / tw) * TAU * 5));
      g.lineTo(tw, hz);
      g.fill();
      const base = hz - 22;
      for (let k = 0; k < 7; k++) block(g, tw * (0.05 + k * 0.14), base + 10, tw * 0.09, 50 + ((k * 37) % 60), '#c9b8e6', { win: '#ede7f6', cols: 3, rows: 4, lit: 0.6 });
      tower(g, tw * 0.62, base + 12, Math.min(H * 0.42, 230), '#a58cd0', '#ede7f6');
      block(g, tw * 0.22, base + 12, tw * 0.16, 70, '#b39ddb');
      uitmLetters(g, tw * 0.3, base - 36, 26, '#5e35b1');
      // The airship.
      const ax = tw * 0.12, ay = H * 0.16, aw = Math.min(tw * 0.32, 180);
      g.fillStyle = '#6a1b9a';
      g.beginPath();
      g.ellipse(ax + aw / 2, ay, aw / 2, aw * 0.17, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#4a148c';
      g.beginPath();
      g.moveTo(ax + aw * 0.02, ay);
      g.lineTo(ax - aw * 0.08, ay - aw * 0.12);
      g.lineTo(ax - aw * 0.08, ay + aw * 0.12);
      g.fill();
      g.fillRect(ax + aw * 0.4, ay + aw * 0.15, aw * 0.18, aw * 0.07);
      text(g, 'ARKED WARGA', ax + aw / 2, ay, { size: aw * 0.1, colour: '#ffc107' });
      // Clouds.
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [cx, cy, s] of [[0.45, 0.12, 1], [0.8, 0.22, 0.7], [0.3, 0.3, 0.6]]) {
        for (const [dx, dy, r] of [[0, 0, 22], [24, -8, 18], [46, 2, 20], [22, 8, 20]]) {
          g.beginPath();
          g.arc(tw * cx + dx * s, H * cy + dy * s, r * s, 0, TAU);
          g.fill();
        }
      }
    },
    near(g, tw, H, hz) {
      // The main gate: two pillars and the lintel with UiTM on it; trees, lamps and flags.
      const gx = tw * 0.42, gw = Math.min(tw * 0.42, 300), gh = Math.min(H * 0.3, 170);
      g.fillStyle = '#5e2a84';
      g.fillRect(gx, hz - gh, gw * 0.12, gh);
      g.fillRect(gx + gw * 0.88, hz - gh, gw * 0.12, gh);
      g.fillStyle = '#4a148c';
      g.fillRect(gx - gw * 0.04, hz - gh - gh * 0.26, gw * 1.08, gh * 0.3);
      g.fillStyle = '#ffc107';
      g.fillRect(gx - gw * 0.04, hz - gh - gh * 0.26, gw * 1.08, gh * 0.04);
      g.fillRect(gx - gw * 0.04, hz - gh + gh * 0.0, gw * 1.08, gh * 0.03);
      uitmLetters(g, gx + gw / 2, hz - gh - gh * 0.12, gh * 0.17, '#ffc107');
      text(g, 'UNIVERSITI TEKNOLOGI MARA', gx + gw / 2, hz - gh + gh * 0.1, { size: Math.max(7, gh * 0.055), colour: '#4a148c', weight: 700, spacing: 1 });
      for (let k = 0; k < 5; k++) flag(g, gx + gw * (0.2 + k * 0.15), hz, gh * 0.55);
      for (const x of [0.05, 0.2, 0.33, 0.9]) tree(g, tw * x, hz, 46 + (x * 100) % 14, x > 0.5 ? '#43a047' : '#388e3c');
      for (const x of [0.13, 0.27, 0.97]) lamp(g, tw * x, hz, 70);
    },
    ground(g, tw, H, hz) {
      g.fillStyle = '#66bb6a';
      g.fillRect(0, hz, tw, 8);
      g.fillStyle = '#5b6770';
      g.fillRect(0, hz + 8, tw, H - hz - 8);
      g.fillStyle = '#f5f5f5';
      for (let x = 0; x < tw; x += 60) g.fillRect(x, hz + 8 + (H - hz - 8) * 0.55, 30, 4);
      for (let x = 0; x < tw; x += 24) { g.fillStyle = (x / 24) % 2 ? '#212121' : '#f5f5f5'; g.fillRect(x, hz + 8, 24, 5); }
    },
    gate: 'tiang',
  },
  ptar: {
    sky: ['#f6a04d', '#ffe3a6'], night: false, ink: '#3e2311',
    far(g, tw, H, hz) {
      const base = hz - 10;
      g.fillStyle = 'rgba(255,240,200,0.9)';
      g.beginPath();
      g.arc(tw * 0.78, hz - 90, 38, 0, TAU);
      g.fill();
      for (let k = 0; k < 8; k++) block(g, tw * (0.02 + k * 0.125), base, tw * 0.1, 40 + ((k * 53) % 70), '#d9935a', { win: '#ffe0b2', cols: 3, rows: 4, lit: 0.4 });
      // PTAR: a long block with tall fins, its name on top.
      const px = tw * 0.25, pw = Math.min(tw * 0.5, 360), ph = Math.min(H * 0.2, 110);
      g.fillStyle = '#b5652d';
      g.fillRect(px, base - ph, pw, ph);
      g.fillStyle = '#8d4a1f';
      for (let k = 0; k <= 14; k++) g.fillRect(px + (k * pw) / 14 - 3, base - ph - 8, 6, ph + 8);
      g.fillStyle = '#ffe0b2';
      g.fillRect(px + pw * 0.1, base - ph * 0.55, pw * 0.8, ph * 0.14);
      text(g, 'PERPUSTAKAAN TUN ABDUL RAZAK', px + pw / 2, base - ph * 0.48, { size: Math.max(7, ph * 0.08), colour: '#5d2c0c', weight: 700, spacing: 1 });
      uitmLetters(g, px + pw * 0.5, base - ph - 30, 24, '#6a1b9a');
      // The Arked Warga billboard on a roof.
      g.fillStyle = '#5d4037';
      g.fillRect(tw * 0.86, base - 150, 4, 60);
      g.fillRect(tw * 0.86 + 70, base - 150, 4, 60);
      arkedSign(g, tw * 0.82, base - 190, 120);
    },
    near(g, tw, H, hz) {
      for (const x of [0.06, 0.4, 0.72]) palm(g, tw * x, hz, 70);
      for (const x of [0.2, 0.55, 0.9]) lamp(g, tw * x, hz, 66);
      // Benches and a Jom Membaca banner.
      g.fillStyle = '#6d4c41';
      for (const x of [0.28, 0.63]) { g.fillRect(tw * x, hz - 16, 44, 5); g.fillRect(tw * x + 3, hz - 16, 4, 16); g.fillRect(tw * x + 37, hz - 16, 4, 16); }
      g.fillStyle = '#90a4ae';
      g.fillRect(tw * 0.46, hz - 90, 3, 90);
      g.fillRect(tw * 0.46 + 94, hz - 90, 3, 90);
      g.fillStyle = '#c62828';
      g.fillRect(tw * 0.46 + 3, hz - 88, 91, 26);
      text(g, 'JOM MEMBACA', tw * 0.46 + 48, hz - 75, { size: 11, colour: '#fff' });
    },
    ground(g, tw, H, hz) {
      g.fillStyle = '#c1876b';
      g.fillRect(0, hz, tw, H - hz);
      g.strokeStyle = 'rgba(80,40,20,0.35)';
      g.lineWidth = 1;
      for (let y = hz + 10; y < H; y += 12) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(tw, y); g.stroke();
        for (let x = ((y / 12) % 2) * 12; x < tw; x += 24) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 12); g.stroke(); }
      }
      g.fillStyle = '#8d6e63';
      g.fillRect(0, hz, tw, 4);
    },
    gate: 'buku',
  },
  dewan: {
    sky: ['#2b1650', '#f0846a'], night: true, ink: '#fff',
    far(g, tw, H, hz) {
      const base = hz - 8;
      g.fillStyle = 'rgba(255,255,255,0.8)';
      for (let k = 0; k < 40; k++) g.fillRect(rnd(0, tw), rnd(0, H * 0.35), 1.5, 1.5);
      for (let k = 0; k < 6; k++) block(g, tw * (0.03 + k * 0.16), base, tw * 0.12, 50 + ((k * 41) % 50), '#4a2c5e', { win: '#ffcc80', cols: 3, rows: 3, lit: 0.5 });
      const hw = Math.min(tw * 0.55, 380);
      hall(g, tw * 0.22, base, hw, '#3b2350', '#5b3478', 'rgba(255,214,140,0.6)');
      text(g, 'DEWAN AGUNG TUANKU CANSELOR', tw * 0.22 + hw / 2, base - hw * 0.3 + 12, { size: Math.max(7, hw * 0.028), colour: '#ffd180', weight: 700, spacing: 1 });
      uitmLetters(g, tw * 0.22 + hw / 2, base - hw * 0.3 - hw * 0.12, hw * 0.075, '#ffd180', { glow: '#ffb74d' });
    },
    near(g, tw, H, hz) {
      // The stage truss with lamps and the LED screen; the crowd's heads and their phone lights.
      g.strokeStyle = '#9e9e9e';
      g.lineWidth = 3;
      const tx = tw * 0.55, tw2 = Math.min(tw * 0.38, 260), th = Math.min(H * 0.32, 180);
      g.strokeRect(tx, hz - th, tw2, th);
      for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(tx + (k * tw2) / 8, hz - th); g.lineTo(tx + ((k + 1) * tw2) / 8, hz - th + 10); g.stroke(); }
      g.fillStyle = '#120a1f';
      g.fillRect(tx + 12, hz - th + 18, tw2 - 24, th * 0.42);
      g.save();
      g.beginPath();
      g.rect(tx + 12, hz - th + 18, tw2 - 24, th * 0.42);
      g.clip();
      arkedSign(g, tx + 22, hz - th + 26, tw2 - 44, { neon: true });
      g.restore();
      for (let k = 0; k < 6; k++) { g.fillStyle = ['#ffeb3b', '#ff4081', '#40c4ff'][k % 3]; g.beginPath(); g.arc(tx + 10 + (k * (tw2 - 20)) / 5, hz - th - 4, 5, 0, TAU); g.fill(); }
      for (let x = 0; x < tw; x += 16) {
        const h = 26 + ((x * 7) % 13);
        g.fillStyle = '#1a0d2b';
        g.beginPath();
        g.arc(x + 8, hz - h, 7, 0, TAU);
        g.fill();
        g.fillRect(x + 1, hz - h + 4, 14, h);
        if ((x / 16) % 3 === 0) { g.fillStyle = '#fff9c4'; g.fillRect(x + 10, hz - h - 12, 3, 5); }
      }
    },
    ground(g, tw, H, hz) {
      g.fillStyle = '#1d1028';
      g.fillRect(0, hz, tw, H - hz);
      g.fillStyle = '#ffb74d';
      for (let x = 10; x < tw; x += 40) { g.beginPath(); g.arc(x, hz + 6, 3, 0, TAU); g.fill(); }
    },
    gate: 'speaker',
    beams: true,
  },
  arked: {
    sky: ['#090322', '#3a0d5e'], night: true, ink: '#fff',
    far(g, tw, H, hz) {
      const base = hz - 6;
      g.fillStyle = '#fff';
      for (let k = 0; k < 60; k++) { const s = Math.random() < 0.2 ? 3 : 2; g.fillRect(Math.round(rnd(0, tw) / 3) * 3, Math.round(rnd(0, H * 0.5) / 3) * 3, s, s); }
      for (let k = 0; k < 9; k++) block(g, tw * (0.01 + k * 0.11), base, tw * 0.09, 60 + ((k * 59) % 110), '#1b0b36', { win: k % 2 ? '#47f7ff' : '#ff4fd8', cols: 3, rows: 6, lit: 0.25 });
      // A tower with UiTM in purple neon.
      g.fillStyle = '#21103f';
      g.fillRect(tw * 0.08, base - 200, 70, 200);
      uitmLetters(g, tw * 0.08 + 35, base - 180, 24, '#e1bee7', { glow: '#ba68c8' });
    },
    near(g, tw, H, hz) {
      // The giant neon sign on its frame, and a row of arcade cabinets.
      const sw = Math.min(tw * 0.5, 320);
      g.fillStyle = '#2a1250';
      g.fillRect(tw * 0.3 + sw * 0.2, hz - 110, 6, 110);
      g.fillRect(tw * 0.3 + sw * 0.8, hz - 110, 6, 110);
      arkedSign(g, tw * 0.3, hz - 110 - sw * 0.3, sw, { neon: true });
      for (let k = 0; k < 6; k++) {
        const x = tw * (0.02 + k * 0.17), w = 34, h = 62;
        g.fillStyle = '#1c0c38';
        g.fillRect(x, hz - h, w, h);
        g.fillStyle = ['#47f7ff', '#ff4fd8', '#ffe66d'][k % 3];
        g.globalAlpha = 0.85;
        g.fillRect(x + 5, hz - h + 8, w - 10, 18);
        g.globalAlpha = 1;
        g.fillStyle = '#ff4fd8';
        g.fillRect(x, hz - h, w, 4);
      }
    },
    ground(g, tw, H, hz) {
      g.fillStyle = '#12052a';
      g.fillRect(0, hz, tw, H - hz);
      g.strokeStyle = 'rgba(255,79,216,0.7)';
      g.lineWidth = 1.5;
      for (let y = hz + 4, k = 1; y < H; y += 5 + k * 3, k++) { g.beginPath(); g.moveTo(0, y); g.lineTo(tw, y); g.stroke(); }
      for (let x = 0; x < tw; x += 32) { g.beginPath(); g.moveTo(x, hz); g.lineTo(x - (x - tw / 2) * 0.25, H); g.stroke(); }
      g.fillStyle = '#47f7ff';
      g.fillRect(0, hz, tw, 2);
    },
    gate: 'arked',
  },
  konvo: {
    sky: ['#050d2a', '#1e3270'], night: true, ink: '#fff',
    far(g, tw, H, hz) {
      const base = hz - 8;
      g.fillStyle = '#fff';
      for (let k = 0; k < 70; k++) { g.globalAlpha = rnd(0.3, 1); g.fillRect(rnd(0, tw), rnd(0, H * 0.55), 1.6, 1.6); }
      g.globalAlpha = 1;
      g.fillStyle = '#fff8e1';
      g.beginPath();
      g.arc(tw * 0.85, H * 0.14, 22, 0, TAU);
      g.fill();
      g.fillStyle = '#1e3270';
      g.beginPath();
      g.arc(tw * 0.85 + 9, H * 0.14 - 5, 20, 0, TAU);
      g.fill();
      tower(g, tw * 0.15, base + 4, Math.min(H * 0.45, 240), '#16244f', '#ffd54f');
      const hw = Math.min(tw * 0.5, 340);
      hall(g, tw * 0.38, base, hw, '#152552', '#22356e', 'rgba(255,213,79,0.55)');
      uitmLetters(g, tw * 0.38 + hw / 2, base - hw * 0.3 - hw * 0.11, hw * 0.08, '#ffd54f', { glow: '#ffb300', sub: 'MAJLIS KONVOKESYEN' });
    },
    near(g, tw, H, hz) {
      // Trees in fairy lights, a TAHNIAH GRADUAN banner, and the Arked Warga banner.
      for (const x of [0.04, 0.3, 0.62, 0.92]) {
        tree(g, tw * x, hz, 50, '#0f2a1f', '#2b1d14');
        g.fillStyle = '#ffe082';
        for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(tw * x + rnd(-24, 24), hz - rnd(30, 80), 1.8, 0, TAU); g.fill(); }
      }
      g.fillStyle = '#b0bec5';
      g.fillRect(tw * 0.4, hz - 96, 3, 96);
      g.fillRect(tw * 0.4 + 120, hz - 96, 3, 96);
      g.fillStyle = '#6a1b9a';
      g.fillRect(tw * 0.4 + 3, hz - 94, 117, 28);
      text(g, 'TAHNIAH GRADUAN!', tw * 0.4 + 61, hz - 80, { size: 11, colour: '#ffd54f' });
      arkedSign(g, tw * 0.7, hz - 120, 100);
      g.fillStyle = '#90a4ae';
      g.fillRect(tw * 0.7 + 20, hz - 90, 3, 90);
      g.fillRect(tw * 0.7 + 77, hz - 90, 3, 90);
    },
    ground(g, tw, H, hz) {
      g.fillStyle = '#0d1f16';
      g.fillRect(0, hz, tw, H - hz);
      g.fillStyle = '#1b3a28';
      g.fillRect(0, hz, tw, 5);
      for (let x = 20; x < tw; x += 70) {
        const r = g.createRadialGradient(x, hz + 10, 0, x, hz + 10, 18);
        r.addColorStop(0, 'rgba(255,224,130,0.8)');
        r.addColorStop(1, 'rgba(255,224,130,0)');
        g.fillStyle = r;
        g.fillRect(x - 18, hz - 8, 36, 36);
      }
    },
    gate: 'skrol',
    fireworks: true,
  },
};

// ---------- obstacles ----------

/**
 * One obstacle's column, `w` wide and `h` tall (device px), its end (facing the gap) at the top.
 * Returns the canvas; the top obstacles use a copy flipped upside down.
 */
function paintGate(kind, w, h) {
  const pad = Math.ceil(w * 0.18);
  const c = makeCanvas(w + pad * 2, h);
  const g = c.getContext('2d');
  const x0 = pad, cx = pad + w / 2;
  const shade = (a, b, mid) => {
    const gr = g.createLinearGradient(x0, 0, x0 + w, 0);
    gr.addColorStop(0, a);
    gr.addColorStop(0.45, mid ?? b);
    gr.addColorStop(1, a);
    return gr;
  };
  if (kind === 'tiang') {
    g.fillStyle = shade('#3f1764', '#7b3cb0', '#8e4cc4');
    g.fillRect(x0 + w * 0.12, 0, w * 0.76, h);
    g.fillStyle = shade('#b8860b', '#ffd54f', '#ffe082');
    for (let y = w * 0.9; y < h; y += w * 1.1) g.fillRect(x0 + w * 0.08, y, w * 0.84, w * 0.12);
    // The capital: a gold block, a purple plate with a star.
    g.fillStyle = shade('#b8860b', '#ffca28', '#ffe082');
    g.fillRect(x0 - pad * 0.6, 0, w + pad * 1.2, w * 0.3);
    g.fillStyle = '#4a148c';
    g.fillRect(x0 + w * 0.05, w * 0.3, w * 0.9, w * 0.42);
    g.fillStyle = '#ffc107';
    g.font = `800 ${w * 0.32}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('★', cx, w * 0.52);
  } else if (kind === 'buku') {
    const cols = ['#c62828', '#1565c0', '#2e7d32', '#6d4c41', '#283593', '#ad1457', '#ef6c00', '#00695c'];
    let y = 0, k = 0;
    while (y < h) {
      const bh = w * (0.22 + ((k * 37) % 10) / 40);
      const off = ((k * 53) % 9 - 4) * w * 0.02;
      const bw = w * (0.92 + ((k * 29) % 7) / 60);
      g.fillStyle = cols[k % cols.length];
      roundRect(g, cx - bw / 2 + off, y, bw, bh - 1, 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.fillRect(cx - bw / 2 + off + bw * 0.06, y + bh * 0.2, bw * 0.12, bh * 0.5);
      g.fillStyle = 'rgba(255,215,64,0.9)';
      g.fillRect(cx - bw / 2 + off + bw * 0.3, y + bh * 0.38, bw * 0.5, Math.max(1, bh * 0.12));
      y += bh;
      k++;
    }
    // An open book on the end.
    g.fillStyle = '#fafafa';
    g.beginPath();
    g.moveTo(x0 - pad * 0.5, w * 0.16);
    g.quadraticCurveTo(cx - w * 0.2, -w * 0.04, cx, w * 0.08);
    g.quadraticCurveTo(cx + w * 0.2, -w * 0.04, x0 + w + pad * 0.5, w * 0.16);
    g.lineTo(x0 + w + pad * 0.5, w * 0.24);
    g.lineTo(x0 - pad * 0.5, w * 0.24);
    g.fill();
    g.strokeStyle = '#bdbdbd';
    g.beginPath();
    g.moveTo(cx, w * 0.08);
    g.lineTo(cx, w * 0.24);
    g.stroke();
  } else if (kind === 'speaker') {
    const bh = w * 1.05;
    for (let y = 0; y < h; y += bh) {
      g.fillStyle = '#1c1c22';
      roundRect(g, x0, y + 1, w, bh - 2, w * 0.06);
      g.fill();
      g.strokeStyle = '#555a66';
      g.lineWidth = Math.max(1, w * 0.03);
      g.stroke();
      for (const [dy, r] of [[0.32, 0.3], [0.75, 0.17]]) {
        const ry = y + bh * dy, rr = w * r;
        const gr = g.createRadialGradient(cx, ry, rr * 0.1, cx, ry, rr);
        gr.addColorStop(0, '#9e9e9e');
        gr.addColorStop(0.35, '#2a2a30');
        gr.addColorStop(0.8, '#3d3d46');
        gr.addColorStop(1, '#111');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(cx, ry, rr, 0, TAU);
        g.fill();
      }
    }
    // A light bar on the end.
    g.fillStyle = '#ffb300';
    g.fillRect(x0 - pad * 0.4, 0, w + pad * 0.8, w * 0.12);
    g.fillStyle = 'rgba(255,236,179,0.9)';
    for (let k = 0; k < 4; k++) g.fillRect(x0 + (k + 0.3) * (w / 4), w * 0.02, w * 0.12, w * 0.07);
  } else if (kind === 'arked') {
    g.fillStyle = shade('#14062b', '#2b1257', '#34166a');
    g.fillRect(x0, 0, w, h);
    g.strokeStyle = '#47f7ff';
    g.lineWidth = Math.max(1.5, w * 0.04);
    g.shadowColor = '#47f7ff';
    g.shadowBlur = w * 0.15;
    g.strokeRect(x0 + 1, 1, w - 2, h);
    g.shadowBlur = 0;
    for (let y = w * 1.3; y < h; y += w * 1.2) {
      ['#ff4fd8', '#ffe66d', '#47f7ff'].forEach((col, k) => {
        g.fillStyle = col;
        g.beginPath();
        g.arc(x0 + w * (0.28 + k * 0.22), y, w * 0.07, 0, TAU);
        g.fill();
      });
    }
    // The marquee and the screen at the end.
    g.fillStyle = '#ff4fd8';
    g.shadowColor = '#ff4fd8';
    g.shadowBlur = w * 0.25;
    g.fillRect(x0 - pad * 0.4, 0, w + pad * 0.8, w * 0.24);
    g.shadowBlur = 0;
    g.fillStyle = '#fff';
    g.font = `800 ${w * 0.16}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('ARKED', cx, w * 0.125);
    g.fillStyle = '#063b44';
    g.fillRect(x0 + w * 0.14, w * 0.36, w * 0.72, w * 0.5);
    g.fillStyle = '#47f7ff';
    g.fillRect(x0 + w * 0.22, w * 0.46, w * 0.12, w * 0.12);
    g.fillRect(x0 + w * 0.5, w * 0.6, w * 0.2, w * 0.08);
  } else {
    // skrol: a rolled degree scroll with red ribbons and a gold seal.
    g.fillStyle = shade('#d7c49e', '#fff8e7', '#fffdf6');
    g.fillRect(x0 + w * 0.1, 0, w * 0.8, h);
    g.strokeStyle = 'rgba(150,120,70,0.25)';
    for (let y = w * 0.3; y < h; y += w * 0.22) { g.beginPath(); g.moveTo(x0 + w * 0.1, y); g.lineTo(x0 + w * 0.9, y + w * 0.05); g.stroke(); }
    g.fillStyle = '#c62828';
    for (let y = w * 1.2; y < h; y += w * 2.2) g.fillRect(x0 + w * 0.08, y, w * 0.84, w * 0.16);
    g.fillStyle = shade('#cdb88a', '#fff3d6', '#fffaf0');
    g.beginPath();
    g.ellipse(cx, w * 0.14, w * 0.5, w * 0.16, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#e8d5a8';
    g.beginPath();
    g.ellipse(cx, w * 0.14, w * 0.18, w * 0.07, 0, 0, TAU);
    g.fill();
    const seal = g.createRadialGradient(cx - w * 0.06, w * 0.5, 0, cx, w * 0.52, w * 0.2);
    seal.addColorStop(0, '#fff3b0');
    seal.addColorStop(1, '#c79100');
    g.fillStyle = seal;
    g.beginPath();
    g.arc(cx, w * 0.52, w * 0.18, 0, TAU);
    g.fill();
  }
  return c;
}

function flipped(c) {
  const f = makeCanvas(c.width, c.height);
  const g = f.getContext('2d');
  g.translate(0, c.height);
  g.scale(1, -1);
  g.drawImage(c, 0, 0);
  return f;
}

/** A quaver (eighth note) with a soft glow, `s` px high. */
function paintNote(colour, s) {
  const c = makeCanvas(s * 1.4, s * 1.4);
  const g = c.getContext('2d');
  const ox = s * 0.35, oy = s * 0.2;
  g.shadowColor = colour;
  g.shadowBlur = s * 0.25;
  g.fillStyle = colour;
  g.strokeStyle = colour;
  g.lineWidth = s * 0.09;
  g.beginPath();
  g.ellipse(ox + s * 0.28, oy + s * 0.82, s * 0.22, s * 0.16, -0.45, 0, TAU);
  g.fill();
  g.beginPath();
  g.moveTo(ox + s * 0.47, oy + s * 0.8);
  g.lineTo(ox + s * 0.47, oy + s * 0.05);
  g.quadraticCurveTo(ox + s * 0.62, oy + s * 0.3, ox + s * 0.82, oy + s * 0.38);
  g.stroke();
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.ellipse(ox + s * 0.22, oy + s * 0.78, s * 0.07, s * 0.04, -0.45, 0, TAU);
  g.fill();
  return c;
}

// ---------- the bird ----------

/**
 * The murai: glossy blue-black above, white below, a white bar on the wing and a cocked tail; a
 * gold bow tie. `sing` opens the beak, `flap` (radians) moves the wing, `tilt` leans it.
 */
function drawBird(g, x, y, s, { sing = 0, flap = 0, tilt = 0, glow = false, alpha = 1 }) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(tilt);
  if (glow) { g.shadowColor = 'rgba(255,255,255,0.8)'; g.shadowBlur = s * 0.5; }
  // Tail, cocked up behind.
  g.fillStyle = '#141a29';
  g.beginPath();
  g.moveTo(-s * 0.7, -s * 0.05);
  g.lineTo(-s * 1.45, -s * 0.85);
  g.lineTo(-s * 1.2, -s * 0.95);
  g.lineTo(-s * 0.55, -s * 0.3);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(-s * 1.38, -s * 0.78);
  g.lineTo(-s * 1.45, -s * 0.85);
  g.lineTo(-s * 1.25, -s * 0.93);
  g.lineTo(-s * 1.2, -s * 0.86);
  g.fill();
  // Body and belly.
  g.fillStyle = '#1b2236';
  g.beginPath();
  g.ellipse(0, 0, s * 1.0, s * 0.82, 0, 0, TAU);
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = '#f7f7f2';
  g.beginPath();
  g.ellipse(s * 0.18, s * 0.32, s * 0.7, s * 0.48, -0.15, 0, TAU);
  g.fill();
  // Gloss on the back.
  g.fillStyle = 'rgba(120,150,230,0.35)';
  g.beginPath();
  g.ellipse(-s * 0.15, -s * 0.45, s * 0.5, s * 0.18, -0.2, 0, TAU);
  g.fill();
  // Wing with its white bar.
  g.save();
  g.translate(-s * 0.15, -s * 0.05);
  g.rotate(flap);
  g.fillStyle = '#0f1420';
  g.beginPath();
  g.ellipse(-s * 0.2, 0, s * 0.6, s * 0.32, -0.25, 0, TAU);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.ellipse(-s * 0.15, s * 0.02, s * 0.4, s * 0.09, -0.25, 0, TAU);
  g.fill();
  g.restore();
  // Eye.
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(s * 0.5, -s * 0.3, s * 0.2, 0, TAU);
  g.fill();
  g.fillStyle = '#111';
  g.beginPath();
  g.arc(s * 0.56, -s * 0.3, s * 0.11, 0, TAU);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(s * 0.6, -s * 0.34, s * 0.04, 0, TAU);
  g.fill();
  // Beak: open while singing.
  const open = sing * 0.45;
  g.fillStyle = '#3d4152';
  g.beginPath();
  g.moveTo(s * 0.85, -s * 0.2);
  g.lineTo(s * 1.45, -s * 0.12 - open * s * 0.3);
  g.lineTo(s * 0.9, -s * 0.02);
  g.fill();
  g.fillStyle = '#2b2e3b';
  g.beginPath();
  g.moveTo(s * 0.9, -s * 0.02);
  g.lineTo(s * 1.35, s * 0.02 + open * s * 0.35);
  g.lineTo(s * 0.82, s * 0.08);
  g.fill();
  if (open > 0.05) {
    g.fillStyle = '#e57373';
    g.beginPath();
    g.moveTo(s * 0.92, -s * 0.06);
    g.lineTo(s * 1.25, -s * 0.06 + open * s * 0.05);
    g.lineTo(s * 0.92, s * 0.02);
    g.fill();
  }
  // Gold bow tie.
  g.fillStyle = '#ffc107';
  g.beginPath();
  g.moveTo(s * 0.5, s * 0.12);
  g.lineTo(s * 0.28, s * 0.0);
  g.lineTo(s * 0.28, s * 0.26);
  g.closePath();
  g.moveTo(s * 0.5, s * 0.12);
  g.lineTo(s * 0.72, s * 0.0);
  g.lineTo(s * 0.72, s * 0.26);
  g.closePath();
  g.fill();
  g.fillStyle = '#ff8f00';
  g.beginPath();
  g.arc(s * 0.5, s * 0.13, s * 0.07, 0, TAU);
  g.fill();
  g.restore();
}

// ---------- the renderer ----------

/**
 * opts: topInset() — px at the top covered by the bar and HUD (the play area starts below it).
 * draw(view) each frame, with view: { run, course, level, stage, voice: { voiced, y, label } or
 * null, dt, reduceMotion }.
 */
export function createRenderer(canvas, { topInset = () => 0 } = {}) {
  const ctx = canvas.getContext('2d');
  let W = 1, H = 1, dpr = 1, playTop = 0, U = 100, hz = 0;
  let stageId = null, art = null, layers = null, gates = null, notes = null, built = '';
  const fx = []; // particles in world units: { x, y, vx, vy, life, max, colour, kind }
  const beams = [0.2, 0.5, 0.8].map((p, k) => ({ p, a: k * 1.7 }));
  const bursts = [];
  let flap = 0, sing = 0, clock = 0;

  function geometry() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const groundH = Math.max(40, H * 0.085);
    playTop = Math.min(H * 0.3, Math.max(0, topInset()) + 6);
    hz = H - groundH;
    U = Math.max(60, hz - playTop);
  }

  /** Paints the stage's layers and obstacles for this size (again after a resize). */
  function build() {
    if (!art) return;
    const key = `${stageId}:${W}x${H}:${dpr}:${playTop}`;
    if (key === built) return;
    built = key;
    const ld = Math.min(dpr, 1.5);
    // A whole number of the ground's 120 px pattern, so the tile meets itself without a seam.
    const tw = Math.ceil((Math.max(W, 480) * 1.5) / 120) * 120;
    const paint = (fn) => {
      const c = makeCanvas(tw * ld, H * ld);
      const g = c.getContext('2d');
      g.scale(ld, ld);
      fn(g, tw, H, hz, U);
      return { c, tw };
    };
    const sky = makeCanvas(W * dpr, H * dpr);
    const sg = sky.getContext('2d');
    const grad = sg.createLinearGradient(0, 0, 0, sky.height);
    grad.addColorStop(0, art.sky[0]);
    grad.addColorStop(1, art.sky[1]);
    sg.fillStyle = grad;
    sg.fillRect(0, 0, sky.width, sky.height);
    layers = { sky, far: paint(art.far), near: paint(art.near), ground: paint(art.ground) };
    const gw = Math.max(8, Math.round(GATE_W * U * dpr));
    const tall = Math.ceil((U + playTop + 40) * dpr);
    const col = paintGate(art.gate, gw, tall);
    gates = { up: col, down: flipped(col), pad: (col.width - gw) / 2 };
    const ns = Math.max(14, NOTE_R * U * 1.9 * dpr);
    notes = RUNG_COLOURS.map((c) => paintNote(c, ns));
  }

  function resize() {
    geometry();
    build();
  }

  function setStage(id) {
    stageId = id;
    art = STAGE_ART[id] ?? STAGE_ART.gerbang;
    built = '';
    fx.length = 0;
    bursts.length = 0;
    build();
  }

  // World → screen (css px).
  const sy = (wy) => playTop + (1 - wy) * U;

  function layer(l, scroll, factor) {
    const off = ((scroll * factor) % l.tw + l.tw) % l.tw;
    const sw = l.c.width / l.tw;
    for (let x = -off; x < W; x += l.tw) ctx.drawImage(l.c, Math.floor(x), 0, l.tw + 1, l.c.height / sw);
  }

  function drawGates(course, camX, t) {
    const gwCss = GATE_W * U, pad = gates.pad / dpr, spW = gates.up.width / dpr;
    for (const g of course.gates) {
      const x = (g.x - camX) * U;
      if (x < -gwCss * 2 || x > W + gwCss * 2) continue;
      const c = gapAt(g, t);
      const yLo = sy(c - g.gap / 2), yHi = sy(c + g.gap / 2);
      const left = x - gwCss / 2 - pad;
      // Bottom: from the gap's lower edge down into the ground.
      const hBot = H - yLo;
      if (hBot > 0) ctx.drawImage(gates.up, 0, 0, gates.up.width, Math.min(gates.up.height, hBot * dpr), left, yLo, spW, Math.min(gates.up.height / dpr, hBot));
      // Top: from the top of the screen down to the gap's upper edge.
      if (yHi > 0) {
        const h = Math.min(gates.down.height / dpr, yHi);
        ctx.drawImage(gates.down, 0, gates.down.height - h * dpr, gates.down.width, h * dpr, left, yHi - h, spW, h);
      }
    }
  }

  function drawNotes(run, course, camX) {
    const s = notes[0].width / dpr;
    course.notes.forEach((n, i) => {
      if (run.taken[i]) return;
      const x = (n.x - camX) * U;
      if (x < -s || x > W + s) return;
      const bob = Math.sin(clock * 3 + i) * 0.006;
      ctx.drawImage(notes[n.rung], x - s * 0.5, sy(n.y + bob) - s * 0.62, s, s);
    });
  }

  function drawFinish(course, camX) {
    const x = (course.finish - camX) * U;
    if (x < -40 || x > W + 40) return;
    const sq = Math.max(6, U * 0.03);
    for (let y = playTop, k = 0; y < hz; y += sq, k++) {
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (k + j) % 2 ? '#111' : '#fff';
        ctx.fillRect(x + j * sq, y, sq, sq);
      }
    }
    ctx.save();
    ctx.translate(x + sq, playTop + U * 0.5);
    ctx.rotate(-Math.PI / 2);
    text(ctx, 'TAMAT', 0, -sq * 1.7, { size: sq * 1.6, colour: art.ink, weight: 800, spacing: 3 });
    ctx.restore();
  }

  /** The voice meter: the scale's rungs (do to do') for this level, and where the voice is. */
  function drawMeter(level, voice, run) {
    const x = 6;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = art.night ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
    roundRect(ctx, x, playTop, 22, U, 11);
    ctx.fill();
    for (let k = 0; k < RUNGS; k++) {
      const y = sy(rungY(k, level.gap));
      ctx.fillStyle = RUNG_COLOURS[k];
      ctx.fillRect(x + 4, y - 1, 14, 2);
      text(ctx, SOLFA[k], x + 32, y, { size: 9, colour: art.ink, weight: 700, align: 'left' });
    }
    const vy = voice?.voiced ? sy(voice.y) : sy(run.y);
    ctx.beginPath();
    ctx.arc(x + 11, vy, 7, 0, TAU);
    if (voice?.voiced) {
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = '#7b1fa2';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (voice.label) {
        ctx.fillStyle = '#7b1fa2';
        roundRect(ctx, x + 22, vy - 9, 30, 18, 9);
        ctx.fill();
        text(ctx, voice.label, x + 37, vy, { size: 10, colour: '#fff' });
      }
    } else {
      ctx.strokeStyle = art.night ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFx(camX, dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.life -= dt;
      if (p.life <= 0) { fx.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= (p.kind === 'feather' ? 0.25 : 0.6) * dt;
      const a = p.life / p.max;
      ctx.globalAlpha = Math.min(1, a * 1.5);
      ctx.fillStyle = p.colour;
      const px = (p.x - camX) * U, py = sy(p.y);
      if (p.kind === 'note') {
        ctx.drawImage(notes[p.rung], px - 8, py - 10, 16, 16);
      } else if (p.kind === 'feather') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.life * 6);
        ctx.beginPath();
        ctx.ellipse(0, 0, 6, 2.2, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(px, py, 2 + 3 * a, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawBeams(dt) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of beams) {
      b.a += dt * 0.6;
      const ang = Math.sin(b.a) * 0.45;
      const bx = W * b.p, by = hz;
      const len = H * 1.2;
      const gr = ctx.createLinearGradient(bx, by, bx + Math.sin(ang) * len, by - Math.cos(ang) * len);
      gr.addColorStop(0, 'rgba(255,230,180,0.28)');
      gr.addColorStop(1, 'rgba(255,230,180,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by);
      ctx.lineTo(bx + Math.sin(ang - 0.12) * len, by - Math.cos(ang - 0.12) * len);
      ctx.lineTo(bx + Math.sin(ang + 0.12) * len, by - Math.cos(ang + 0.12) * len);
      ctx.lineTo(bx + 6, by);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFireworks(dt) {
    if (Math.random() < dt * 0.7 && bursts.length < 3) {
      const cols = ['#ffd54f', '#ff8a80', '#80d8ff', '#b9f6ca', '#ea80fc'];
      const b = { x: rnd(0.15, 0.85) * W, y: rnd(0.08, 0.3) * H, t: 0, colour: cols[Math.floor(Math.random() * cols.length)], n: 22 };
      bursts.push(b);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.t += dt;
      if (b.t > 1.6) { bursts.splice(i, 1); continue; }
      const r = Math.min(1, b.t * 2.2) * H * 0.09;
      ctx.globalAlpha = Math.max(0, 1 - b.t / 1.6);
      ctx.fillStyle = b.colour;
      for (let k = 0; k < b.n; k++) {
        const a = (k / b.n) * TAU;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r + b.t * b.t * 12, 1.8, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function draw(view) {
    if (!art || !layers) return;
    const { run, course, level, voice = null, dt = 0 } = view;
    const reduce = view.reduceMotion;
    clock += dt;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const birdX = (W * BIRD_AT) / U; // in units from the left
    const camX = run.x - birdX;
    const scroll = camX * U;
    ctx.drawImage(layers.sky, 0, 0, W, H);
    if (art.fireworks && !reduce) drawFireworks(dt);
    layer(layers.far, scroll, 0.15);
    if (art.beams && !reduce) drawBeams(dt);
    layer(layers.near, scroll, 0.45);
    layer(layers.ground, scroll, 1);
    drawFinish(course, camX);
    drawNotes(run, course, camX);
    drawGates(course, camX, run.t);
    drawFx(camX, dt);
    // The bird.
    const singing = Boolean(voice?.voiced);
    sing += ((singing ? 1 : 0) - sing) * Math.min(1, dt * 14);
    flap += dt * (run.vy > 0.05 || singing ? 22 : 6);
    const s = BIRD_R * U * 1.05;
    const blink = run.safe > 0 && Math.floor(run.safe * 12) % 2 === 0;
    drawBird(ctx, W * BIRD_AT, sy(run.y), s, {
      sing, flap: Math.sin(flap) * (reduce ? 0.1 : 0.5), tilt: Math.max(-0.5, Math.min(0.5, -run.vy * 0.35)),
      glow: art.night, alpha: blink ? 0.35 : 1,
    });
    if (singing && voice?.voiced && !reduce && Math.random() < dt * 4) {
      fx.push({ x: run.x + BIRD_R * 1.4, y: run.y + 0.04, vx: course.speed * 0.7, vy: 0.18, life: 0.9, max: 0.9, colour: '#fff', kind: 'note', rung: Math.floor(Math.random() * RUNGS) });
    }
    drawMeter(level, voice, run);
  }

  /** Sparkles where a note was caught, feathers where a gate was hit. */
  function burst(kind, x, y, rung = 0) {
    const n = kind === 'hit' ? 10 : 12;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU, sp = kind === 'hit' ? rnd(0.1, 0.35) : rnd(0.15, 0.4);
      fx.push({
        x, y, vx: Math.cos(a) * sp + 0.1, vy: Math.sin(a) * sp + (kind === 'hit' ? 0.1 : 0.05), life: kind === 'hit' ? 1.1 : 0.6, max: kind === 'hit' ? 1.1 : 0.6,
        colour: kind === 'hit' ? (k % 2 ? '#1b2236' : '#f7f7f2') : RUNG_COLOURS[rung], kind: kind === 'hit' ? 'feather' : 'spark',
      });
    }
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);
  // The stages' lettering uses Lexend: paint again once the font has loaded.
  document.fonts?.ready.then(() => { built = ''; build(); });

  return { resize, setStage, draw, burst, get size() { return { W, H, U, playTop }; } };
}
