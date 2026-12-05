// Gerai Siswa's drawings, as SVG markup: the food and drinks (for the stations, the tray and the
// order bubbles) and the customers. Drawn, not emoji, so they look the same on every phone.

const SVG = (viewBox, body, cls = '') => `<svg class="${cls}" viewBox="${viewBox}" aria-hidden="true">${body}</svg>`;

/** The glass both drinks come in, filled with `fill`. */
const glass = (fill, extra) => `
  <path d="M14 9h20l-2.6 30.4a2.6 2.6 0 0 1-2.6 2.4H19.2a2.6 2.6 0 0 1-2.6-2.4z" fill="${fill}"/>
  ${extra}
  <path d="M14 9h20l-2.6 30.4a2.6 2.6 0 0 1-2.6 2.4H19.2a2.6 2.6 0 0 1-2.6-2.4z" fill="none" stroke="#5b4636" stroke-opacity="0.45" stroke-width="1.6"/>
  <path d="M17.6 13l1.8 24" stroke="#fff" stroke-opacity="0.45" stroke-width="2" stroke-linecap="round"/>`;

const ITEM_ART = {
  // A mound of rice on a banana leaf, with sambal, timun and kacang.
  nasi: `
    <path d="M3 31c7-9 35-9 42 0-7 9-35 9-42 0z" fill="#3f9b47"/>
    <path d="M6 31h36" stroke="#2c7a35" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M11 31c0-9 6-15 13-15s13 6 13 15z" fill="#fffaf0" stroke="#e2d8c3" stroke-width="1.2"/>
    <path d="M22 17.5c5-2.6 11 .2 11.6 5.6-4 2.6-9.8 1.4-12.6-2.4z" fill="#d63b1f"/>
    <circle cx="26.6" cy="20.4" r="1.1" fill="#8e1f0c"/>
    <circle cx="9.6" cy="33.4" r="4" fill="#d7ecb4" stroke="#4f8a2b" stroke-width="1.4"/>
    <circle cx="15.8" cy="35.2" r="3.4" fill="#d7ecb4" stroke="#4f8a2b" stroke-width="1.4"/>
    <ellipse cx="35" cy="33.6" rx="2" ry="1.4" fill="#c98a4b"/>
    <ellipse cx="38.6" cy="32.4" rx="2" ry="1.4" fill="#c98a4b"/>
    <ellipse cx="37.6" cy="35.4" rx="2" ry="1.4" fill="#b8763a"/>`,
  // Half a boiled egg.
  telur: `
    <ellipse cx="24" cy="25" rx="15" ry="12.5" fill="#fffdf6" stroke="#d9cfbd" stroke-width="1.6"/>
    <circle cx="24" cy="25" r="7" fill="#f7a823"/>
    <circle cx="21.6" cy="22.6" r="2" fill="#ffd27a"/>`,
  // Rendang in a small bowl.
  rendang: `
    <path d="M7 23h34a17 15 0 0 1-34 0z" fill="#f4f1ea" stroke="#b9b1a2" stroke-width="1.6"/>
    <path d="M9 23c1-6 6-8 9-4 2-5 8-6 10-1 3-4 9-3 11 5z" fill="#6b3518"/>
    <path d="M14 21.5c1.4-2 3-2.4 4.4-1.4M25 19c1.6-1.6 3.6-1.4 4.6.2" stroke="#9a5a2c" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    <path d="M9 23h30" stroke="#8a4520" stroke-width="2" stroke-linecap="round"/>`,
  // A drumstick of ayam goreng.
  ayam: `
    <g transform="rotate(-38 24 24)">
      <path d="M6.8 21.3h14v5.4h-14z" fill="#fbf1de" stroke="#c9b79c" stroke-width="1.2"/>
      <circle cx="6.8" cy="20.6" r="3.2" fill="#fbf1de" stroke="#c9b79c" stroke-width="1.2"/>
      <circle cx="6.8" cy="27.4" r="3.2" fill="#fbf1de" stroke="#c9b79c" stroke-width="1.2"/>
      <path d="M7.4 21.3v5.4" stroke="#fbf1de" stroke-width="3"/>
      <ellipse cx="31" cy="24" rx="13" ry="10" fill="#d9822b" stroke="#9a4e17" stroke-width="1.6"/>
      <path d="M24 19.4c3-1.4 6-.6 7.6.4M29.6 28.4c2.6.6 5.4 0 7-1.4M34 19.6c1.4 0 2.6.8 3.2 1.8" stroke="#f2b25e" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    </g>`,
  // Teh tarik: milky brown with a head of froth.
  teh: SVG('0 0 48 48', glass('#c47a3a', '<path d="M14 9h20l-.5 6.2H14.5z" fill="#f3e1c4"/>')),
  // Sirap ais: rose-red with ice and a straw.
  sirap: SVG('0 0 48 48', glass('#e2416f', `
    <path d="M28 3l-3 22" stroke="#4fc3f7" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="18" y="13" width="7" height="7" rx="1.6" fill="#fff" fill-opacity="0.6" transform="rotate(-12 21.5 16.5)"/>
    <rect x="24.5" y="18" width="6.4" height="6.4" rx="1.6" fill="#fff" fill-opacity="0.55" transform="rotate(14 27.7 21.2)"/>`)),
};

/** A food or drink as SVG markup, with class `gr-art`. */
export function itemSvg(key) {
  const art = ITEM_ART[key];
  if (art.startsWith('<svg')) return art.replace('class=""', 'class="gr-art"');
  return SVG('0 0 48 48', art, 'gr-art');
}

// ---------- the customers ----------

const SKIN = ['#f1c08f', '#d9a074', '#b97a50', '#e8b48a'];
const TUDUNG = ['#e57399', '#5c6bc0', '#26a69a', '#8d6e63'];
const SHIRT = ['#42a5f5', '#ef6c00', '#7e57c2', '#43a047'];
const HAIR = '#2b1d16';

/** Eyes, brows and mouth for a mood: 'ok', 'worried' or 'angry'. */
function face(mood, cy = 30) {
  const eyes = `<circle cx="27.4" cy="${cy}" r="1.7" fill="#1d1410"/><circle cx="36.6" cy="${cy}" r="1.7" fill="#1d1410"/>`;
  if (mood === 'angry') {
    return `${eyes}
      <path d="M24.6 ${cy - 5}l5 2M39.4 ${cy - 5}l-5 2" stroke="#1d1410" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M28 ${cy + 8}q4-3.4 8 0" stroke="#1d1410" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <ellipse cx="25" cy="${cy + 4}" rx="2.4" ry="1.4" fill="#ff5a5a" fill-opacity="0.45"/>
      <ellipse cx="39" cy="${cy + 4}" rx="2.4" ry="1.4" fill="#ff5a5a" fill-opacity="0.45"/>`;
  }
  if (mood === 'worried') {
    return `${eyes}
      <path d="M25 ${cy - 4.4}l4.6-1.2M39 ${cy - 4.4}l-4.6-1.2" stroke="#1d1410" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M28.4 ${cy + 6.6}h7.2" stroke="#1d1410" stroke-width="1.8" stroke-linecap="round"/>`;
  }
  return `${eyes}<path d="M27.6 ${cy + 5}q4.4 4 8.8 0" stroke="#1d1410" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
}

const HEAD = (skin) => `<circle cx="32" cy="30" r="12.5" fill="${skin}"/>`;
const SHORT_HAIR = `<path d="M19.4 29c-.6-10 5.4-15 12.6-15s13.2 5 12.6 15c-2.6-4.6-7.4-6.6-12.6-6.6s-10 2-12.6 6.6z" fill="${HAIR}"/>`;
/** A tudung around the face, falling over the shoulders. */
const TUDUNG_PATH = (c) => `<path d="M16.4 32c0-12 7-19.4 15.6-19.4S47.6 20 47.6 32c0 5.6-1.6 9.6-3.6 12.8L52 56H12l8-11.2c-2-3.2-3.6-7.2-3.6-12.8z" fill="${c}"/>`;
const TUDUNG_FACE = (skin) => `<ellipse cx="32" cy="31" rx="9.6" ry="11" fill="${skin}"/>`;
const BODY = (shirt) => `<path d="M8 72v-6c0-12 10.6-20 24-20s24 8 24 20v6z" fill="${shirt}"/>`;

/** A scammer's dark glasses, over the eyes at height `cy`. */
const SHADES = (cy) => `
  <path d="M22.4 ${cy - 3}h8.6a1 1 0 0 1 1 1v2.2a3.6 3.6 0 0 1-3.6 3.6h-2.4a3.6 3.6 0 0 1-3.6-3.6V${cy - 2}a1 1 0 0 1 1-1zM33 ${cy - 3}h8.6a1 1 0 0 1 1 1v2.2a3.6 3.6 0 0 1-3.6 3.6h-2.4a3.6 3.6 0 0 1-3.6-3.6V${cy - 2}a1 1 0 0 1 1-1z" fill="#121212"/>
  <path d="M31.6 ${cy - 2}h1.8M24 ${cy - 1.6}l2 0" stroke="#121212" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M24.4 ${cy - 1.4}l2.2 2.2M35 ${cy - 1.4}l2.2 2.2" stroke="#fff" stroke-opacity="0.5" stroke-width="1.1" stroke-linecap="round"/>`;
/** Steam puffing from an orang baran's head. */
const STEAM = `
  <g fill="none" stroke="#e53935" stroke-width="2.4" stroke-linecap="round">
    <path d="M14 14q-3-3 0-6t0-6"/><path d="M50 14q3-3 0-6t0-6"/>
  </g>`;

/**
 * A customer, from the shoulders up: a pelajar (tudung or short hair, a coloured shirt), a
 * pensyarah (spectacles; a tie, or a tudung and blazer) or Pak Guard (navy uniform, cap,
 * moustache). `look` (0–3) picks the colours; `mood` is 'ok' | 'worried' | 'angry'. A scammer
 * wears dark glasses; an orang baran is always angry, steaming.
 */
export function customerSvg(kind, look, mood = 'ok', trait = null) {
  if (trait === 'baran') mood = 'angry';
  const skin = SKIN[look % SKIN.length];
  let body;
  if (kind === 'pakguard') {
    body = `${BODY('#26365e')}
      <path d="M26 47l6 7 6-7" fill="none" stroke="#e4e8f2" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="40" y="56" width="7" height="4" rx="1" fill="#f5c542"/>
      ${HEAD(skin)}
      <path d="M18 24c1.6-8.6 7.6-12.4 14-12.4S44.4 15.4 46 24z" fill="#1d2a4a"/>
      <path d="M16.4 23.4h31.2v3.4H16.4z" rx="1.4" fill="#111a30"/>
      <circle cx="32" cy="17.6" r="2.4" fill="#f5c542"/>
      ${face(mood, 31)}
      <path d="M27.4 34.4q4.6-2.4 9.2 0q-4.6 2-9.2 0z" fill="${HAIR}"/>`;
  } else if (kind === 'pensyarah') {
    const specs = `<g fill="none" stroke="#3a2c26" stroke-width="1.5"><circle cx="27.4" cy="30" r="3.6"/><circle cx="36.6" cy="30" r="3.6"/><path d="M31 30h2"/></g>`;
    body = look % 2
      ? `${BODY('#5d4037')}${TUDUNG_PATH('#37474f')}
         <path d="M24 56l8-6 8 6" fill="none" stroke="#efebe9" stroke-width="2.4"/>
         ${TUDUNG_FACE(skin)}${face(mood, 30)}${specs}`
      : `${BODY('#f4f4f2')}
         <path d="M32 47l-3.2 4 3.2 15 3.2-15z" fill="#c62828"/>
         <path d="M24 47l8 4 8-4" fill="none" stroke="#c9c9c4" stroke-width="1.6"/>
         ${HEAD(skin)}
         <path d="M19.4 27c-.2-8 5.4-12.6 12.6-12.6S44.8 19 44.6 27c-1.8-3-5.6-5.6-12.6-5.6S21.2 24 19.4 27z" fill="#5d5450"/>
         ${face(mood, 30)}${specs}`;
  } else {
    body = look < 2
      ? `${BODY(SHIRT[look])}${TUDUNG_PATH(TUDUNG[look])}${TUDUNG_FACE(skin)}${face(mood, 30)}`
      : `${BODY(SHIRT[look])}${HEAD(skin)}${SHORT_HAIR}${face(mood, 30)}`;
  }
  const eyes = kind === 'pakguard' ? 31 : 30;
  if (trait === 'scam') body += SHADES(eyes);
  if (trait === 'baran') body += STEAM;
  return SVG('0 0 64 72', body, 'gr-face');
}
