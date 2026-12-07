// Hikayat Warga: the drawn pictures. A person at any age (baby, child, teen, adult, elder), a
// gravestone, and the small icons of the stats, the tabs and the lists. SVG strings; the page
// puts them in with innerHTML (nothing here comes from the player).

const SVG = (box, body, cls = '') => `<svg viewBox="${box}" class="${cls}" aria-hidden="true">${body}</svg>`;

const SKIN = ['#f1c08f', '#d9a074', '#b97a50', '#e8b48a'];
const HAIR = ['#2b1d16', '#4a2c1d', '#161616'];
const GREY = '#c2bcb5';
const SHIRT = { bayi: ['#9fd3f5', '#f7b6cf'], kanak: ['#ffffff', '#ffffff'], remaja: ['#5c6bc0', '#26a69a'], dewasa: ['#37474f', '#8e3b5f'], tua: ['#6d4c41', '#5e548e'] };
const TUDUNG = { kanak: '#ffffff', remaja: '#3f51b5', dewasa: '#8e3b5f', tua: '#4e3b6e' };
const INK = '#1d1410';

/** The stage of life for an age. */
export function stage(age) {
  if (age < 4) return 'bayi';
  if (age < 13) return 'kanak';
  if (age < 20) return 'remaja';
  if (age < 55) return 'dewasa';
  return 'tua';
}

function face(cy, happy, old) {
  const eyes = `<circle cx="27.4" cy="${cy}" r="1.7" fill="${INK}"/><circle cx="36.6" cy="${cy}" r="1.7" fill="${INK}"/>`;
  const mouth = happy
    ? `<path d="M27.6 ${cy + 5}q4.4 4 8.8 0" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    : `<path d="M28.4 ${cy + 6.4}q3.6-1.6 7.2 0" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  const cheeks = `<ellipse cx="24.6" cy="${cy + 4}" rx="2.2" ry="1.3" fill="#ff7a7a" fill-opacity="0.35"/><ellipse cx="39.4" cy="${cy + 4}" rx="2.2" ry="1.3" fill="#ff7a7a" fill-opacity="0.35"/>`;
  const lines = old ? `<path d="M23 ${cy - 6}q2-1 4 0M37 ${cy - 6}q2-1 4 0M22.6 ${cy + 1.6}l1.8 1M41.4 ${cy + 1.6}l-1.8 1" stroke="${INK}" stroke-opacity="0.35" stroke-width="1.1" fill="none" stroke-linecap="round"/>` : '';
  return eyes + mouth + cheeks + lines;
}

const SPECS = (cy) => `<g fill="none" stroke="#3a2c26" stroke-width="1.5"><circle cx="27.4" cy="${cy}" r="3.8"/><circle cx="36.6" cy="${cy}" r="3.8"/><path d="M31.2 ${cy}h1.6"/></g>`;

/**
 * A person from the shoulders up, 64 × 72. `p`: { gender: 'L' | 'P', age, look: { skin, hair,
 * tudung }, happy (true for a smile) }.
 */
export function personSvg(p, cls = 'person') {
  const st = stage(p.age);
  const male = p.gender === 'L';
  const skin = SKIN[p.look?.skin ?? 0];
  const hair = st === 'tua' ? GREY : HAIR[p.look?.hair ?? 0];
  const shirt = SHIRT[st][male ? 0 : 1];
  const happy = p.happy !== false;
  const tudung = p.look?.tudung && !male && p.age >= 10;
  let art;
  if (st === 'bayi') {
    art = `<path d="M12 72v-4c0-10 9-16 20-16s20 6 20 16v4z" fill="${shirt}"/>
      <circle cx="32" cy="33" r="15" fill="${skin}"/>
      <path d="M30 18.6q2-4 5-1.4q-2 0-2.4 2.6" fill="none" stroke="${hair}" stroke-width="2.2" stroke-linecap="round"/>
      ${face(34, happy, false)}`;
  } else {
    const neck = `<path d="M8 72v-5c0-11.6 10.6-19.4 24-19.4S56 55.4 56 67v5z" fill="${shirt}" stroke="#00000014" stroke-width="1"/>`;
    const collar = st === 'kanak' ? `<path d="M25 49l7 6 7-6" fill="none" stroke="#cfd8dc" stroke-width="2.4" stroke-linejoin="round"/>`
      : st === 'dewasa' && male ? `<path d="M32 49l-3 4 3 14 3-14z" fill="#c62828"/>` : '';
    if (tudung) {
      const c = TUDUNG[st];
      art = `${neck}
        <path d="M16.4 32c0-12 7-19.4 15.6-19.4S47.6 20 47.6 32c0 5.6-1.6 9.6-3.6 12.8L52 58H12l8-13.2c-2-3.2-3.6-7.2-3.6-12.8z" fill="${c}" stroke="#00000018" stroke-width="1"/>
        <ellipse cx="32" cy="31" rx="9.6" ry="11" fill="${skin}"/>
        ${face(30, happy, st === 'tua')}`;
    } else {
      const longHair = !male ? `<path d="M18.4 30c-1.6 10-1 18 2 22h23.2c3-4 3.6-12 2-22z" fill="${hair}"/>` : '';
      const top = male
        ? `<path d="M19.4 29c-.6-10 5.4-15 12.6-15s13.2 5 12.6 15c-2.6-4.6-7.4-6.6-12.6-6.6s-10 2-12.6 6.6z" fill="${hair}"/>`
        : `<path d="M19 30c-.4-10.4 5.6-16 13-16s13.4 5.6 13 16c-3-6-8-8.4-13-8.4S22 24 19 30z" fill="${hair}"/>`;
      const bald = male && st === 'tua' && (p.look?.hair ?? 0) === 1;
      art = `${longHair}${neck}${collar}
        <circle cx="32" cy="30" r="12.5" fill="${skin}"/>
        ${bald ? `<path d="M19.8 30c-.6-3 0-5 1.4-6.6M44.2 30c.6-3 0-5-1.4-6.6" stroke="${hair}" stroke-width="3" fill="none" stroke-linecap="round"/>` : top}
        ${face(30, happy, st === 'tua')}`;
    }
    if (st === 'tua') art += SPECS(30);
  }
  return SVG('0 0 64 72', art, cls);
}

/** A gravestone, for the end of a life. */
export function graveSvg(cls = 'person') {
  return SVG('0 0 64 72', `
    <path d="M6 70h52" stroke="#6d8b4a" stroke-width="4" stroke-linecap="round"/>
    <path d="M16 68V30a16 16 0 0 1 32 0v38z" fill="#b0aab8" stroke="#7f7889" stroke-width="2"/>
    <path d="M25 47l14 5.5M39 47l-14 5.5" stroke="#7f7889" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M25 47l14 5.5M39 47l-14 5.5" stroke="#ece8f0" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M24.5 33.5a7.5 7.5 0 0 1 15 0c0 2.4-1 4-2.4 5v3.2a1.6 1.6 0 0 1-1.6 1.6h-7a1.6 1.6 0 0 1-1.6-1.6v-3.2c-1.4-1-2.4-2.6-2.4-5z" fill="#ece8f0" stroke="#7f7889" stroke-width="1.4" stroke-linejoin="round"/>
    <ellipse cx="29.2" cy="34" rx="2.1" ry="2.4" fill="#5b5368"/>
    <ellipse cx="34.8" cy="34" rx="2.1" ry="2.4" fill="#5b5368"/>
    <path d="M32 36.6l-1.1 2h2.2z" fill="#5b5368"/>
    <path d="M30 40.2v2.4M32 40.2v2.4M34 40.2v2.4" stroke="#7f7889" stroke-width="1"/>
    <path d="M12 68c3-6 6-6 8 0M44 68c2-5 5-5 8 0" fill="#6d8b4a"/>`, cls);
}

// ---------- pets ----------

const CAT_COATS = ['#f0a04b', '#f4efe6', '#3a3330', '#a3a3a3'];
const DOG_COATS = ['#c68642', '#f2e6d0', '#3b2a20', '#d9a05b'];

/** A cat or a dog, head and shoulders, 64 × 72 like a person. `p`: { species, look: { coat } }. */
export function petSvg(p, cls = 'person') {
  const eyes = `<circle cx="25.5" cy="38" r="2.6" fill="${INK}"/><circle cx="38.5" cy="38" r="2.6" fill="${INK}"/><circle cx="26.3" cy="37.2" r=".9" fill="#fff"/><circle cx="39.3" cy="37.2" r=".9" fill="#fff"/>`;
  if (p.species === 'anjing') {
    const c = DOG_COATS[p.look?.coat ?? 0];
    const ear = c === DOG_COATS[1] ? '#c9a77c' : '#00000040';
    return SVG('0 0 64 72', `
      <path d="M14 72c0-12 8-18 18-18s18 6 18 18z" fill="${c}"/>
      <ellipse cx="32" cy="38" rx="15" ry="16" fill="${c}"/>
      <path d="M17.6 26c-6 2-8.6 10-7 20 .6 3.4 4.4 3.6 6 .8l3.4-8z" fill="${c}"/>
      <path d="M17.6 26c-6 2-8.6 10-7 20 .6 3.4 4.4 3.6 6 .8l3.4-8z" fill="${ear}"/>
      <path d="M46.4 26c6 2 8.6 10 7 20-.6 3.4-4.4 3.6-6 .8l-3.4-8z" fill="${c}"/>
      <path d="M46.4 26c6 2 8.6 10 7 20-.6 3.4-4.4 3.6-6 .8l-3.4-8z" fill="${ear}"/>
      <ellipse cx="32" cy="46.5" rx="8.6" ry="6.6" fill="#f6ead8"/>
      ${eyes}
      <ellipse cx="32" cy="43.4" rx="3.2" ry="2.3" fill="${INK}"/>
      <path d="M32 45.6v2.4M28.6 48.6q3.4 2.4 6.8 0" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <path d="M30.6 50.4q1.4 3.6 2.8 0" fill="#ef6f8a"/>`, cls);
  }
  const c = CAT_COATS[p.look?.coat ?? 0];
  const stripes = p.look?.coat === 0 ? `<path d="M28 25.4l1.4 4M32 24.6v4.4M36 25.4l-1.4 4" stroke="#c9772b" stroke-width="1.8" stroke-linecap="round"/>` : '';
  const inner = c === CAT_COATS[2] ? '#6b5d58' : '#f3b3b8';
  return SVG('0 0 64 72', `
    <path d="M15 72c0-11 7.6-17 17-17s17 6 17 17z" fill="${c}"/>
    <path d="M17 32l-1-14 11 7zM47 32l1-14-11 7z" fill="${c}"/>
    <path d="M18.6 28.6l-.6-7 5.4 3.6zM45.4 28.6l.6-7-5.4 3.6z" fill="${inner}"/>
    <ellipse cx="32" cy="39" rx="16" ry="14.6" fill="${c}" stroke="#00000014" stroke-width="1"/>
    ${stripes}
    ${eyes.replace(/r="2.6"/g, 'r="2.4"')}
    <path d="M30.4 43h3.2L32 45z" fill="#ef6f8a"/>
    <path d="M32 45q-1.6 2.4-3.6 1.6M32 45q1.6 2.4 3.6 1.6" stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <path d="M14 41.6l9.4 1M14.6 46l9-1M50 41.6l-9.4 1M49.4 46l-9-1" stroke="${INK}" stroke-opacity="0.45" stroke-width="1" stroke-linecap="round"/>`, cls);
}

// ---------- small icons (24 × 24, in the text's colour unless they carry their own) ----------

const ICONS = {
  happy: `<circle cx="12" cy="12" r="9.5" fill="#ffcf3f"/><circle cx="8.8" cy="10" r="1.3" fill="${INK}"/><circle cx="15.2" cy="10" r="1.3" fill="${INK}"/><path d="M7.8 13.6q4.2 4.4 8.4 0" stroke="${INK}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`,
  health: '<path d="M12 20.5S3.5 15.3 3.5 9.2A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.5 2.6c0 6.1-8.5 11.3-8.5 11.3z" fill="#ef3e5c"/><path d="M6.5 9.4a2.4 2.4 0 0 1 2.4-2.2" stroke="#fff" stroke-opacity="0.6" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  smarts: '<path d="M4 6.5 12 3l8 3.5-8 3.5z" fill="#3f6fd8"/><path d="M7 8.2v4.6c0 1.8 2.2 3.2 5 3.2s5-1.4 5-3.2V8.2L12 10.4z" fill="#2c4fa3"/><path d="M19.4 7v6" stroke="#f2b134" stroke-width="1.6" stroke-linecap="round"/><circle cx="19.4" cy="14" r="1.4" fill="#f2b134"/>',
  looks: '<path d="M12 2.8l2.1 6.1 6.1 2.1-6.1 2.1L12 19.2l-2.1-6.1L3.8 11l6.1-2.1z" fill="#b264e0"/><path d="M18.6 15.4l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z" fill="#f2b134"/>',
  hidup: '<path d="M5 4.5h11.5a2 2 0 0 1 2 2v13H7a2 2 0 0 1-2-2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M5 17.5a2 2 0 0 1 2-2h11.5M9 8.5h6M9 11.5h4" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  kerjaya: '<rect x="3.5" y="7.5" width="17" height="12" rx="2.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 7.5V5.6c0-.9.7-1.6 1.6-1.6h2.8c.9 0 1.6.7 1.6 1.6v1.9M3.5 12.5h17" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/>',
  aset: '<path d="M4 11.2 12 4.5l8 6.7V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  keluarga: '<circle cx="8.5" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16.5" cy="9.5" r="2.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 19.5c0-3.4 2.4-5.6 5.5-5.6S14 16.1 14 19.5M14.6 14.6c.6-.3 1.2-.4 1.9-.4 2.5 0 4.5 1.8 4.5 4.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  aktiviti: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.5v4.5l3 2" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  kereta: '<path d="M4 15.5v-3l2-4.5c.3-.7 1-1 1.7-1h8.6c.7 0 1.4.3 1.7 1l2 4.5v3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="7.5" cy="16.5" r="2" fill="currentColor"/><circle cx="16.5" cy="16.5" r="2" fill="currentColor"/><path d="M4 12.5h16" stroke="currentColor" stroke-width="2"/>',
  rumah: '<path d="M4 11.2 12 4.5l8 6.7V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  sekolah: '<path d="M3 9 12 5l9 4-9 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M7 11v4.5c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V11" fill="none" stroke="currentColor" stroke-width="2"/>',
  wang: '<rect x="3" y="6.5" width="18" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="2"/>',
  next: '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
};

export function iconSvg(name, cls = 'ico') {
  return SVG('0 0 24 24', ICONS[name], `${cls} ico-${name}`);
}
