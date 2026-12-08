// Writes Huffaz Cilik's Quran data for Juz 30 (surahs 78–114) from the Tanzil Project's files,
// so not a letter of the text is typed by hand:
//
//   node tools/huffaz-data.mjs              download from tanzil.net, then write
//   node tools/huffaz-data.mjs --from DIR   use files already downloaded into DIR:
//                                           q-uthmani.txt, q-simple-clean.txt (Tanzil "txt-2",
//                                           sura|aya|text), quran-data.js, and tr-ms.txt
//                                           (the ms.basmeih translation, optional)
//
// Output:
//   huffaz-cilik/js/juz30.js       the Uthmani text (shown) and Simple-Clean text (for matching the
//                                  recitation and typed answers), each surah's Arabic name, with
//                                  Tanzil's copyright notice, which its licence requires
//   huffaz-cilik/js/terjemahan.js  Abdullah Muhammad Basmeih's Malay meaning of each ayah
//
// The basmalah that Tanzil puts at the start of each surah's first ayah (it is not part of that
// ayah's count) is taken off, checked against Al-Fatihah 1:1, and kept once as BASMALAH, which the
// game shows above each surah. Nothing else in the text is changed.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'huffaz-cilik', 'js');
const FIRST = 78;
const LAST = 114;

const SOURCES = {
  'q-uthmani.txt': 'https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true',
  'q-simple-clean.txt': 'https://tanzil.net/pub/download/index.php?quranType=simple-clean&outType=txt-2&agree=true',
  'quran-data.js': 'https://tanzil.net/res/text/metadata/quran-data.js',
  'tr-ms.txt': 'https://tanzil.net/trans/ms.basmeih',
};

async function sources() {
  const at = process.argv.indexOf('--from');
  const files = {};
  for (const [name, url] of Object.entries(SOURCES)) {
    if (at > 0) {
      const path = join(process.argv[at + 1], name);
      files[name] = existsSync(path) ? readFileSync(path, 'utf8') : null;
    } else {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      files[name] = await res.text();
    }
  }
  return files;
}

const sha256 = (text) => createHash('sha256').update(text).digest('hex');

/** Tanzil "txt-2" lines (sura|aya|text) as a Map "s:a" -> text, and the file's # comment block. */
function parse(text) {
  const verses = new Map();
  const notice = [];
  for (const line of text.split(/\r?\n/)) {
    if (/^\d+\|\d+\|/.test(line)) {
      const [s, a, ...rest] = line.split('|');
      verses.set(`${s}:${a}`, rest.join('|'));
    } else if (line.startsWith('#')) notice.push(line);
  }
  return { verses, notice };
}

/** Each surah's [start, ayas, order, rukus, name, tname, ename, type] from quran-data.js. */
function suraTable(js) {
  const block = js.match(/QuranData\.Sura = \[([\s\S]*?)\];/)[1];
  return [...block.matchAll(/\[(\d+), (\d+), (\d+), (\d+), '([^']+)', "([^"]+)", '([^']+)', '(\w+)'\]/g)]
    .map((m) => ({ ayas: Number(m[2]), name: m[5], tname: m[6], type: m[8] }));
}

const literal = (s) => JSON.stringify(s);

/** The letters only: harakat, Quranic marks and tatweel taken off (to compare, never to store). */
const bare = (s) => s.replace(/[ً-ٰٟۖ-ۭـ]/g, '');

function main(files) {
  const u = parse(files['q-uthmani.txt']);
  const c = parse(files['q-simple-clean.txt']);
  const meta = suraTable(files['quran-data.js']);
  if (meta.length !== 114) throw new Error(`quran-data.js: ${meta.length} surahs`);
  const basmalah = { u: u.verses.get('1:1'), c: c.verses.get('1:1') };

  const surahs = [];
  for (let s = FIRST; s <= LAST; s++) {
    const m = meta[s - 1];
    const ayat = [];
    for (let a = 1; a <= m.ayas; a++) {
      let tu = u.verses.get(`${s}:${a}`);
      let tc = c.verses.get(`${s}:${a}`);
      if (tu == null || tc == null) throw new Error(`missing ${s}:${a}`);
      if (a === 1) {
        // The basmalah is four words; in a few surahs (95, 97) Tanzil marks its first letter with a
        // shaddah, so it is matched without the marks.
        const head = (t) => bare(t.split(' ').slice(0, 4).join(' '));
        if (head(tu) !== bare(basmalah.u) || head(tc) !== bare(basmalah.c)) throw new Error(`${s}:1 does not start with the basmalah`);
        tu = tu.split(' ').slice(4).join(' ');
        tc = tc.split(' ').slice(4).join(' ');
      }
      ayat.push([tu, tc]);
    }
    surahs.push({ no: s, ar: m.name, type: m.type === 'Medinan' ? 'Madaniyah' : 'Makkiyah', ayat });
  }

  const notice = u.notice.map((l) => `// ${l.replace(/^#\s?/, '')}`.trimEnd()).join('\n');
  const head = [
    '// Juz 30 of the Quran (surahs 78–114) for Huffaz Cilik. Written by tools/huffaz-data.mjs from the',
    '// Tanzil Project\'s files (tanzil.net): do not edit by hand. Each ayah is [Uthmani, Simple-Clean]:',
    '// the Uthmani text is shown; the Simple-Clean text (standard spelling, no marks) is what a',
    '// recitation or a typed answer is matched against. The basmalah Tanzil puts at the start of each',
    '// surah\'s first ayah is kept once, in BASMALAH, and shown above the surah.',
    '//',
    '// Source files (SHA-256):',
    `//   quran-uthmani      ${sha256(files['q-uthmani.txt'])}`,
    `//   quran-simple-clean ${sha256(files['q-simple-clean.txt'])}`,
    '//',
    '// Tanzil\'s notice for the Uthmani text (the Simple-Clean file carries the same terms):',
    notice,
  ].join('\n');
  const body = [
    `export const BASMALAH = [${literal(basmalah.u)}, ${literal(basmalah.c)}];`,
    '',
    '/** { no, ar (Arabic name), type (Makkiyah/Madaniyah), ayat: [[uthmani, clean], …] }, An-Naba\' to An-Nas. */',
    'export const SURAHS = [',
    ...surahs.map((x) => [
      `  { no: ${x.no}, ar: ${literal(x.ar)}, type: ${literal(x.type)}, ayat: [`,
      ...x.ayat.map(([a, b]) => `    [${literal(a)}, ${literal(b)}],`),
      '  ] },',
    ].join('\n')),
    '];',
    '',
  ].join('\n');
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'juz30.js'), `${head}\n\n${body}`);
  console.log(`juz30.js: ${surahs.length} surahs, ${surahs.reduce((n, x) => n + x.ayat.length, 0)} ayat`);

  if (!files['tr-ms.txt']) {
    console.log('tr-ms.txt not given: terjemahan.js left as it is');
    return;
  }
  const t = parse(files['tr-ms.txt']);
  const meaning = {};
  for (const x of surahs) {
    meaning[x.no] = x.ayat.map((_, i) => {
      const text = t.verses.get(`${x.no}:${i + 1}`);
      if (text == null) throw new Error(`translation missing ${x.no}:${i + 1}`);
      return text.trim();
    });
  }
  const tNotice = t.notice.map((l) => `// ${l.replace(/^#\s?/, '')}`.trimEnd()).join('\n');
  const tOut = [
    '// The meaning of Juz 30 in Malay: Abdullah Muhammad Basmeih, Tafsir Pimpinan Ar-Rahman, as',
    '// published by the Tanzil Project (tanzil.net, ms.basmeih). Written by tools/huffaz-data.mjs: do',
    '// not edit by hand. Tanzil allows its translations for non-commercial use only: Arked Warga is',
    '// non-commercial and open source. Without this file the game leaves out the questions on meaning.',
    `// Source file SHA-256: ${sha256(files['tr-ms.txt'])}`,
    tNotice ? `//\n${tNotice}` : '',
    '',
    '/** Surah number -> the meaning of each ayah, in order. */',
    'export const MAKSUD = {',
    ...Object.entries(meaning).map(([no, list]) => `  ${no}: [\n${list.map((s) => `    ${literal(s)},`).join('\n')}\n  ],`),
    '};',
    '',
  ].filter((l) => l !== '').join('\n');
  writeFileSync(join(OUT, 'terjemahan.js'), `${tOut}\n`);
  console.log('terjemahan.js written');
}

main(await sources());
