// Lif Fakulti's little pictures, drawn instead of emoji so they look the same on every phone:
// the hearts (patience), the people delivered, the clock and the powers. One set of path data
// (24 × 24 units) draws them on the page as SVG and on the canvas as Path2D.
//
// A part's fill or stroke 'color' means the icon's own colour: currentColor on the page, so CSS
// can grey out a lost heart, and `color` on the canvas.

const HEART = 'M12 20.6C6.1 16.4 2.4 13 2.4 8.9 2.4 6 4.6 3.7 7.5 3.7c1.9 0 3.5 1 4.5 2.6 1-1.6 2.6-2.6 4.5-2.6 2.9 0 5.1 2.3 5.1 5.2 0 4.1-3.7 7.5-9.6 11.7z';
const SHINE = 'M5.75 9.59a2.1 1.3 -38 1 1 3.31 -2.59a2.1 1.3 -38 1 1 -3.31 2.59z';

export const ICONS = {
  heart: {
    color: '#f5b82e',
    parts: [
      { d: HEART, fill: 'color', stroke: 'rgba(0,0,0,0.16)', width: 1.2 },
      { d: SHINE, fill: '#fff', shine: true },
    ],
  },
  laju: {
    color: '#ffcf33',
    parts: [{ d: 'M13.8 2 4.6 13.4h6.2L9.4 22l10-12.6h-6.3L13.8 2z', fill: 'color', stroke: '#8a5a00', width: 1.4 }],
  },
  teh: {
    color: '#c98247',
    parts: [
      { d: 'M16.6 11.2h1.1a2.5 2.5 0 0 1 0 5h-1.9', stroke: '#8a5a33', width: 2 },
      { d: 'M4.4 9.4h12.4v4.4a6.2 6.2 0 0 1-12.4 0z', fill: 'color', stroke: '#8a5a33', width: 1.4 },
      { d: 'M4.4 9.4h12.4v2.4H4.4z', fill: '#f4e3c8' },
      { d: 'M8.4 2.8c-1 1.1 1 2.1 0 3.4M12.6 2.8c-1 1.1 1 2.1 0 3.4', stroke: '#b8a99a', width: 1.6 },
    ],
  },
  // Someone delivered, a hand up (like 🙋): shirt in the theme colour, face and hand in skin.
  person: {
    parts: [
      { d: 'M14.4 14.6 17.9 7.2', stroke: 'color', width: 3.2 },
      { d: 'M3.6 21.4v-1.2c0-3.7 2.9-6.6 6.4-6.6s6.4 2.9 6.4 6.6v1.2z', fill: 'color', stroke: 'rgba(0,0,0,0.18)', width: 1 },
      { d: 'M10 3.4a3.6 3.6 0 1 1 0 7.2A3.6 3.6 0 1 1 10 3.4z', fill: '#f1c08f', stroke: '#b9835a', width: 1.1 },
      { d: 'M10 3.4a3.6 3.6 0 0 0-3.6 3.4c1.6.2 4.6-.3 6.5-1.6A3.6 3.6 0 0 0 10 3.4z', fill: '#3b2a22' },
      { d: 'M18.4 3.2a2 2 0 1 1 0 4A2 2 0 1 1 18.4 3.2z', fill: '#f1c08f', stroke: '#b9835a', width: 1.1 },
    ],
  },
  clock: {
    parts: [
      { d: 'M12 6a7.5 7.5 0 1 1 0 15 7.5 7.5 0 1 1 0-15z', stroke: 'color', width: 2.2 },
      { d: 'M12 9.5v4.2l2.6 1.6M10 3h4M12 3v3', stroke: 'color', width: 2.2 },
    ],
  },
  // The result screen's badges.
  trophy: {
    color: '#f5b82e',
    parts: [
      { d: 'M7 5.2H4.6v1.4a3 3 0 0 0 3 3M17 5.2h2.4v1.4a3 3 0 0 1-3 3', stroke: '#a86b00', width: 1.6 },
      { d: 'M10.6 13.4h2.8v3.8h-2.8z', fill: '#d99a1b', stroke: '#a86b00', width: 1 },
      { d: 'M7 3.4h10v5.4a5 5 0 0 1-10 0z', fill: 'color', stroke: '#a86b00', width: 1.2 },
      { d: 'M9.4 5.4v3.2', stroke: '#fff', width: 1.4, shine: true },
      { d: 'M7.8 17.2h8.4a1.2 1.2 0 0 1 1.2 1.2v2.4H6.6v-2.4a1.2 1.2 0 0 1 1.2-1.2z', fill: '#8a5a33', stroke: '#5e3b1e', width: 1 },
    ],
  },
  angry: {
    color: '#ef5350',
    parts: [
      { d: 'M12 2.8a9.2 9.2 0 1 1 0 18.4A9.2 9.2 0 1 1 12 2.8z', fill: 'color', stroke: '#b71c1c', width: 1.2 },
      { d: 'M6.9 8.4l3.3 1.7M17.1 8.4l-3.3 1.7M8.6 17.2c1.9-1.5 4.9-1.5 6.8 0', stroke: '#5d0f0f', width: 1.8 },
      { d: 'M8.7 11.7a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 1 1 0-2.4zM15.3 11.7a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 1 1 0-2.4z', fill: '#5d0f0f' },
    ],
  },
  phone: {
    parts: [
      { d: 'M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z', stroke: 'color', width: 2 },
      { d: 'M10.5 18.5h3', stroke: 'color', width: 2 },
    ],
  },
};

/** The SVG markup for an icon, sized by CSS (class lf-ico, plus lf-ico-<name>). */
export function iconSvg(name, extra = '') {
  const parts = ICONS[name].parts.map((p) => {
    const fill = p.fill === 'color' ? 'currentColor' : p.fill ?? 'none';
    const stroke = p.stroke === 'color' ? 'currentColor' : p.stroke ?? 'none';
    const shine = p.shine ? ' style="opacity: var(--shine, 0.6)"' : '';
    return `<path d="${p.d}" fill="${fill}" stroke="${stroke}" stroke-width="${p.width ?? 0}" stroke-linecap="round" stroke-linejoin="round"${shine}/>`;
  }).join('');
  // Its own colour as a presentation attribute: the default, which any CSS rule still beats
  // (a lost heart turns grey).
  const color = ICONS[name].color ? ` color="${ICONS[name].color}"` : '';
  return `<svg class="lf-ico lf-ico-${name}${extra ? ` ${extra}` : ''}" viewBox="0 0 24 24"${color} aria-hidden="true">${parts}</svg>`;
}

/** An icon as an element, for building cards and counts. */
export function icon(name, extra) {
  const t = document.createElement('template');
  t.innerHTML = iconSvg(name, extra);
  return t.content.firstChild;
}

const paths = new Map();
const path2d = (d) => {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  return paths.get(d);
};

/** Draws an icon on the canvas, `size` wide, centred on (cx, cy). */
export function drawIcon(ctx, name, cx, cy, size) {
  const ic = ICONS[name];
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of ic.parts) {
    const path = path2d(p.d);
    ctx.globalAlpha = p.shine ? 0.6 : 1;
    if (p.fill) {
      ctx.fillStyle = p.fill === 'color' ? ic.color : p.fill;
      ctx.fill(path);
    }
    if (p.stroke) {
      ctx.strokeStyle = p.stroke === 'color' ? ic.color : p.stroke;
      ctx.lineWidth = p.width ?? 2;
      ctx.stroke(path);
    }
  }
  ctx.restore();
}
