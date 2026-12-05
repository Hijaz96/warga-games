// Huffaz Cilik's drawings, as SVG (never emoji): the two teachers as flat portraits (shown until
// the 3D class has loaded, and instead of it where WebGL can't run), the ayah number's rosette,
// stars, and a few small icons. The portraits' mouth and eyes have classes the CSS moves: the
// mouth while the teacher speaks, the eyes blinking.

const LOOK = {
  ustaz: { skin: '#e2b088', cloth: '#3f8f6b', trim: '#2c6b4f', cap: '#f7f3ea', capLine: '#d9d0bc' },
  ustazah: { skin: '#e7b893', cloth: '#7a57a8', trim: '#5c3f86', hood: '#c79ad6', hoodDark: '#a776bd', inner: '#f6f0e6' },
};

/** A teacher's portrait, head and shoulders, facing us: 'ustaz' or 'ustazah'. */
export function guruSvg(who) {
  const c = LOOK[who] ?? LOOK.ustaz;
  const eyes = `
    <g class="eyes"><ellipse class="eye" cx="84" cy="96" rx="4.2" ry="5.4" fill="#2b2230"/><ellipse class="eye" cx="116" cy="96" rx="4.2" ry="5.4" fill="#2b2230"/></g>
    <path d="M75 85q9-6 18 0M107 85q9-6 18 0" fill="none" stroke="#3b2a20" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M100 100q-3 10 0 14" fill="none" stroke="#b9805c" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="74" cy="112" r="7" fill="#f08f86" opacity=".35"/><circle cx="126" cy="112" r="7" fill="#f08f86" opacity=".35"/>`;
  const mouth = `<g class="mouth-wrap"><path class="mouth" d="M88 124q12 11 24 0q-12 5-24 0Z" fill="#8f3d3a" stroke="#7a2f2c" stroke-width="2" stroke-linejoin="round"/></g>`;
  if (who === 'ustazah') {
    return `<svg viewBox="0 0 200 200" class="guru-svg" role="img" aria-label="Ustazah Aisyah">
      <path d="M22 200c4-44 34-66 78-66s74 22 78 66Z" fill="${c.cloth}"/>
      <path d="M100 30c-40 0-60 30-60 66 0 28 8 46 10 62-14 10-24 26-26 42h152c-2-16-12-32-26-42 2-16 10-34 10-62 0-36-20-66-60-66Z" fill="${c.hood}"/>
      <path d="M52 152c14 16 30 24 48 24s34-8 48-24c-6 26-24 44-48 44s-42-18-48-44Z" fill="${c.hoodDark}" opacity=".55"/>
      <ellipse cx="100" cy="104" rx="38" ry="44" fill="${c.skin}"/>
      <path d="M62 88c4-26 20-38 38-38s34 12 38 38c-10-12-24-18-38-18s-28 6-38 18Z" fill="${c.inner}"/>
      ${eyes}${mouth}
    </svg>`;
  }
  return `<svg viewBox="0 0 200 200" class="guru-svg" role="img" aria-label="Ustaz Anas">
    <path d="M20 200c4-46 36-68 80-68s76 22 80 68Z" fill="${c.cloth}"/>
    <path d="M84 134l16 22 16-22" fill="none" stroke="${c.trim}" stroke-width="5" stroke-linejoin="round"/>
    <rect x="90" y="120" width="20" height="18" fill="${c.skin}"/>
    <ellipse cx="100" cy="100" rx="40" ry="46" fill="${c.skin}"/>
    <ellipse cx="60" cy="102" rx="6" ry="10" fill="${c.skin}"/><ellipse cx="140" cy="102" rx="6" ry="10" fill="${c.skin}"/>
    <path d="M62 108c2 24 18 44 38 44s36-20 38-44c-6 14-16 22-22 22l-16 4-16-4c-6 0-16-8-22-22Z" fill="#3a2b24"/>
    <path d="M60 70c0-24 18-38 40-38s40 14 40 38c0 4-1 7-2 8H62c-1-1-2-4-2-8Z" fill="${c.cap}" stroke="${c.capLine}" stroke-width="2"/>
    <path d="M64 62h72M62 72h76" stroke="${c.capLine}" stroke-width="1.6"/>
    <g fill="none" stroke="#2f2a2e" stroke-width="2.6"><circle cx="84" cy="97" r="11"/><circle cx="116" cy="97" r="11"/><path d="M95 96h10"/></g>
    ${eyes}${mouth}
  </svg>`;
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const arabicNumber = (n) => String(n).replace(/\d/g, (d) => ARABIC_DIGITS[d]);

/** The end-of-ayah rosette with its number, as in the Mushaf. */
export function rosette(n) {
  return `<svg viewBox="0 0 40 40" class="rosette" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-width="1.6"><rect x="9" y="9" width="22" height="22" rx="2"/><rect x="9" y="9" width="22" height="22" rx="2" transform="rotate(45 20 20)"/><circle cx="20" cy="20" r="9.5"/></g>
    <text x="20" y="21" text-anchor="middle" dominant-baseline="middle" font-size="${String(n).length > 2 ? 9 : 11}" fill="currentColor" font-family="'Amiri Quran', 'Amiri', serif">${arabicNumber(n)}</text>
  </svg>`;
}

const STAR = 'M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5-4.9-4.6 6.6-.8Z';
/** `n` of `of` stars, filled then hollow. */
export function stars(n, of = 3) {
  return Array.from({ length: of }, (_, i) =>
    `<svg viewBox="0 0 24 24" class="star${i < n ? ' on' : ''}" aria-hidden="true"><path d="${STAR}"/></svg>`).join('');
}

export const ICONS = {
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5Z" fill="currentColor"/></svg>',
  speaker: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  crown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5Z" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5M12 6.5C14 5 17 4.5 20.5 5v13c-3.5-.5-6.5 0-8.5 1.5M12 6.5v13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 7l3 3" stroke="currentColor" stroke-width="2"/></svg>',
  map: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="currentColor" stroke-width="2"/></svg>',
  flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c4.4 0 7-2.9 7-6.6 0-3.8-2.7-6.2-4.3-8.4-.4 2.2-1.5 3.5-2.7 4.2.4-3.5-1-6.8-3.6-9.2.2 3.6-1.8 6-3.4 8.1C3.8 11.8 5 13 5 15.4 5 19.1 7.6 22 12 22Z" fill="currentColor"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cross: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7 6-7ZM12 9l6 6M18 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  space: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h16v-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
