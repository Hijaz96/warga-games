// Hikayat Warga: the rules of a life. Pure functions over a plain object (saved as JSON), with
// the randomness passed in (`rng`, a function giving [0, 1)), so tests can replay a life.
//
// A year: the player taps Tahun Depan (ageUp). Everyone grows a year older, money comes in and
// goes out, school moves on, the body ages, and maybe something happens that needs a choice
// (s.pending, answered with choose). In between, the player does things (study, apply for a
// job, buy, visit family, activities); most of them once a year (s.done).
//
// Death comes from poor health or old age. The estate then goes to the children, and the player
// may carry on as one of them (continueAs), a generation later.
import {
  STATES, ETHNICITIES, HEREDITARY_TITLES, CLASSES, START_MONEY, PARENT_JOBS, UITM_CAMPUSES, UITM_ETH, PUBLIC_UNIS,
  PRIVATE_UNIS, PRIVATE_EASIER, COURSES, JOBS, VEHICLES, HOMES, PARTNER_JOBS, AMBIENT, AMBIENT_MEMORY, PET_NAMES, GOV_ENTRY_MAX,
  SPM_CORE, SPM_SCIENCE, SPM_ARTS, SPM_GRADES, UNI_CREDITS, PUBLIC_BASE, PUBLIC_PER_AB, PUBLIC_MAX,
  APPEAL_SHARE, DIPLOMA, DEGREE, PRA_MAX_AB, PRA_CHANCE, SCHOLAR_A, SUDDEN_DEATHS, SUDDEN_CHANCE, SUDDEN_FRAIL,
  DISEASES, TREATMENT, OLD_AGE_CAUSES, SPM_ACCOUNTS, HABITS, LOAN_YEARS, LOAN_RATE, STAGE, DEBT,
} from './data.js';
import { EVENTS, eventById } from './events.js';
import { ACTIVITIES, ACTIVITY_KINDS, ACTIVITY_GROUPS } from './aktiviti.js';
import { KESAN, PANJANG_UMUR } from './kesan.js';
import { PELUANG } from './peluang.js';
import { TRACKS, DESTINIES, destinyById, trackById, trackLevel, STEP_AT, MBBS } from './takdir.js';

export { ACTIVITIES, ACTIVITY_KINDS, ACTIVITY_GROUPS, KESAN, PANJANG_UMUR, PELUANG, TRACKS, DESTINIES, destinyById, trackById, trackLevel, STEP_AT };

/**
 * The chance of a yes (PELUANG in peluang.js) for `kind` ('upu', 'swasta', 'kerja', 'jodoh',
 * 'kahwin'), about `x`: { p, why }, `why` the reason a no is put down to ('' if none stands out).
 */
export function chanceOf(kind, s, x) {
  const P = PELUANG[kind];
  // The base is capped first, so a factor that lowers the chance always counts: being far above
  // what a post wants does not hide a reason against.
  let p = Math.min(P.max ?? 1, P.base(s, x));
  let worst = null;
  for (const f of P.factors) {
    if (!f.when(s, x)) continue;
    p *= f.times;
    if (f.times < 1 && (!worst || f.times < worst.times)) worst = f;
  }
  const why = !worst ? '' : typeof worst.why === 'function' ? worst.why(s, x) : worst.why;
  return { p: Math.min(P.max ?? 1, Math.max(P.min ?? 0, p)), why };
}

export const SAVE_VERSION = 1;
export const FIRST_BIRTH_YEAR = 2000;
export const RETIRE_AGE = 60;
export const ADULT = 18;

// ---------- small helpers ----------

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const int = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
/** Ringgit for the page and the diary: "RM 1,500", a loss "−RM 300". */
export const rm = (n) => `${n < 0 ? '−' : ''}RM ${Math.abs(Math.round(n)).toLocaleString('en-MY')}`;

export const ethnicity = (id) => ETHNICITIES.find((e) => e.id === id) ?? ETHNICITIES[0];
export const jobById = (id) => JOBS.find((j) => j.id === id);

/**
 * How the dead are named: Allahyarham (a man) or Allahyarhamah (a woman) for a Melayu, Mendiang
 * for everyone else. A person's own ethnicity (a partner may have another), else the family's.
 */
export const honorific = (p, eth) => ((p.eth ?? eth) === 'melayu' ? (p.gender === 'P' ? 'Allahyarhamah' : 'Allahyarham') : 'Mendiang');
/** The farewell said for someone who has died, by their ethnicity. */
const farewell = (p, eth) => ((p.eth ?? eth) === 'melayu' ? 'Al-Fatihah.' : 'Semoga bersemadi dengan aman.');

/**
 * Brings a saved life up to date. Diaries saved before `farewell` closed every death with
 * Al-Fatihah: in a non-Melayu life those lines now read "Semoga bersemadi dengan aman."
 */
export function tidySaved(s) {
  s.conditions ??= [];
  s.habits = { ...newHabits(), ...s.habits }; // a habit added since the save starts fresh
  s.license ??= s.age >= ADULT;
  s.loan ??= 0;
  s.loanPay ??= 0;
  s.marks ??= [];
  s.ambient ??= [];
  s.queue ??= [];
  s.sure ??= {};
  s.memories ??= {};
  s.tally ??= {};
  s.priceFrom ??= Math.max(ADULT, s.age); // an old save: prices rise from now, with no jump
  s.arrears ??= 0;
  s.redYears ??= 0;
  s.akpk ??= null;
  s.along ??= null;
  s.bankrupt ??= null;
  s.record ??= false;
  s.legacy ??= 0;
  s.path ??= {};
  s.fate ??= {};
  s.fateWait ??= {};
  s.fateTries ??= {};
  s.followers ??= 0;
  s.jail ??= 0;
  s.jailed ??= 0;
  // Scores came in later: a life that had already ended scores nothing; one still being lived
  // counts about two seconds a year already played (the hub caps points by play time).
  if (!s.alive) s.score ??= { parts: [], base: 0, times: 1, total: 0, old: true };
  s.playMs ??= s.age * 2000;
  // An illness in stages saved before they came in: known, and halfway on.
  // Content taken out since the save (an event, an illness, a job): dropped, never a crash.
  const known = (q) => q.kind !== 'event' || Boolean(eventById(q.id));
  if (s.pending && !known(s.pending)) s.pending = null;
  s.queue = s.queue.filter(known);
  s.conditions = s.conditions.filter((c) => diseaseById(c.id));
  if (s.job && !jobById(s.job.id)) s.job = null;
  for (const c of s.conditions) {
    if (diseaseById(c.id)?.stages) { c.stage ??= 2; c.known ??= true; }
  }
  if (s.eth !== 'melayu') {
    for (const l of s.log) l.text = l.text.replace(/ Al-Fatihah\.$/, ' Semoga bersemadi dengan aman.');
  }
  return s;
}
export const vehicleById = (id) => VEHICLES.find((v) => v.id === id);
export const homeById = (id) => HOMES.find((h) => h.id === id);
/** A car's or a house's price today: it rises with the years (priced). */
export const priceOf = (s, item) => priced(s, item.price);

/** The given name: the part before bin/binti/a/l/a/p, or all of it. */
export function givenName(full) {
  return full.split(/\s+(?:bin|binti|a\/l|a\/p)\s+/i)[0].trim();
}

/**
 * A typed name in its parts: "Ahmad Adam bin Abdul Aziz" → { given: 'Ahmad Adam', father:
 * 'Abdul Aziz' }; with no bin/binti/a/l/a/p, father is null. The given part is never empty.
 */
export function splitPatronymic(full) {
  const m = String(full).match(/^(.+?)\s+(?:bin|binti|a\/l|a\/p)\s+(.+)$/i);
  return m ? { given: m[1].trim(), father: m[2].trim() } : { given: String(full).trim(), father: null };
}

/** A full name for a child of a father named `father` in ethnic group `eth`. */
export function childName(eth, given, male, father) {
  const e = ethnicity(eth);
  if (e.patronymic) return `${given} ${e.patronymic[male ? 0 : 1]} ${givenName(father)}`;
  const parts = givenName(father).split(/\s+/);
  return `${given} ${parts.at(-1)}`;
}

/** The title (Wan, Nik) a Malay given name starts with, or ''. */
const titleOf = (given) => HEREDITARY_TITLES.find((x) => given.startsWith(`${x} `)) ?? '';
const untitled = (given) => given.slice(titleOf(given).length).trim();

/**
 * A child's given name. Never one already in the family: the father's, his father's (from bin/a/l)
 * or any name in `taken` (full names: grandparents, brothers and sisters, cousins). A Wan or Nik
 * father passes the title on ("Nik Faris" has a son "Nik Adam Haikal"), and only he does. Only when
 * every name is taken may one repeat.
 */
export function pickGiven(rng, eth, male, father = '', taken = []) {
  const e = ethnicity(eth);
  const list = male ? e.male : e.female;
  const dad = givenName(father ?? '');
  const title = e.patronymic ? titleOf(dad) : '';
  // A titled father's children carry his title; an untitled father's children never take one.
  const names = title ? [...new Set(list.map(untitled))].map((n) => `${title} ${n}`)
    : e.patronymic && dad ? list.filter((n) => !titleOf(n)) : list;
  const grand = e.patronymic ? splitPatronymic(father ?? '').father : null;
  const used = [dad, grand, ...taken].filter(Boolean).flatMap((n) => [n, untitled(givenName(n))]);
  const clash = (n) => used.some((u) => u === n || u.startsWith(`${n} `) || u === untitled(n));
  const free = names.filter((n) => !clash(n));
  return pick(rng, free.length ? free : names);
}

/** A made-up adult of a group: a father's or mother's name, a partner's. */
function adultName(rng, eth, male) {
  const e = ethnicity(eth);
  const given = pick(rng, male ? e.male : e.female);
  // A Wan or Nik had a Wan or Nik father.
  const title = e.patronymic && titleOf(given);
  return e.patronymic
    ? `${given} ${e.patronymic[male ? 0 : 1]} ${title ? `${title} ` : ''}${pick(rng, e.fathers)}`
    : `${given} ${pick(rng, e.surnames)}`;
}

/** How a person looks, decided once: skin tone, hair, a tudung (from 10). */
function newLook(rng, eth, male) {
  return {
    skin: int(rng, 0, 3),
    hair: int(rng, 0, 2),
    tudung: !male && eth === 'melayu' && rng() < 0.75,
  };
}

function addLog(s, text, tone = '') {
  s.log.push({ age: s.age, text, tone });
}

export function stat(s, key, delta) {
  s.stats[key] = clamp(Math.round(s.stats[key] + delta));
}

// ---------- a new life ----------

/**
 * A baby (or, with `inherit`, a grown child carrying on the family). `opts`: { name, gender
 * ('L' | 'P'), eth, state, cls, year, born }; anything left out is rolled. A new baby is born in
 * a year from 2000 to `year` (this year); a child carrying on was born `inherit.age` years
 * before `year` (the year the parent died).
 */
/** A small seeded dice from a text (mulberry32 on its hash): the same text, the same rolls. */
function nameRng(text) {
  let a = [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0, 1779033703);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How many older brothers and sisters a first life is born to: a pick from this list. */
const OLDER_SIBLINGS = [0, 0, 1, 1, 1, 2, 2, 3];

export function newLife(rng, opts = {}, inherit = null) {
  const eth = opts.eth ?? pick(rng, ETHNICITIES).id;
  const male = opts.gender ? opts.gender === 'L' : rng() < 0.5;
  const roll = rng();
  const cls = opts.cls ?? (roll < 0.55 ? 'B40' : roll < 0.88 ? 'M40' : 'T20');
  const state = opts.state ?? pick(rng, STATES);
  const e = ethnicity(eth);

  const custom = (opts.name ?? '').replace(/[*<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  // A name typed for a new family (not a child carrying one on): its bin/binti names the father.
  const split = !inherit && custom && e.patronymic ? splitPatronymic(custom) : null;
  const typed = split?.father ? split : null;
  const fatherName = typed ? `${typed.father} ${e.patronymic[0]} ${titleOf(typed.father) ? `${titleOf(typed.father)} ` : ''}${pick(rng, e.fathers)}` : adultName(rng, eth, true);
  const father = inherit?.father ?? { name: fatherName, age: int(rng, 26, 40), alive: true, job: pick(rng, PARENT_JOBS[cls]) };
  const mother = inherit?.mother ?? { name: adultName(rng, eth, false), age: int(rng, 24, 37), alive: true, job: pick(rng, PARENT_JOBS[cls]) };
  // Typed with bin/binti (or a/l, a/p), the name stays the father's child's: the right word for the
  // gender, and the father's given name. Typed without, it is kept as it is.
  const name = typed ? childName(eth, typed.given, male, father.name) : custom || childName(eth, pickGiven(rng, eth, male, father.name), male, father.name);

  const s = {
    v: SAVE_VERSION,
    gen: inherit ? inherit.gen + 1 : 1,
    name,
    gender: male ? 'L' : 'P',
    eth,
    state,
    cls,
    born: inherit ? (opts.year ?? 2026) - inherit.age : opts.born ?? int(rng, FIRST_BIRTH_YEAR, Math.max(FIRST_BIRTH_YEAR, opts.year ?? 2026)),
    age: inherit?.age ?? 0,
    alive: true,
    cause: '',
    ex: null, // the last partner who left, who may come back (events)
    divorces: 0,
    conditions: [], // illnesses: { id, since, treated ('' | 'kerajaan' | 'swasta' this year) }
    look: newLook(rng, eth, male),
    stats: {
      happy: int(rng, 65, 95),
      health: int(rng, 75, 100),
      smarts: inherit ? clamp(Math.round((inherit.smarts + int(rng, 35, 90)) / 2)) : int(rng, 35, 90),
      looks: int(rng, 40, 95),
    },
    karma: 50,
    money: inherit ? inherit.money : 0, // a baby has nothing of its own; the family helps at 18 (comingOfAge)
    debt: 0, // PTPTN
    loan: 0, // a bank or LPPSA loan for a car or a house
    loanPay: 0, // its yearly repayment
    blacklist: false, // CTOS/CCRIS: no loans
    asb: 0,
    kwsp: 0,
    edu: { stage: 'rumah', school: '', course: '', year: 0, years: 0, degree: false, uitm: false, private: false, scholar: false, spm: '', grades: [], spmA: 0, spmAB: 0, spmCredits: 0, spmScore: 0, pra: '', dekan: 0, preschool: '', koko: 0 },
    job: null,
    best: '',
    retired: false,
    owned: { vehicles: [], homes: [] },
    family: [
      { id: 'bapa', role: 'Bapa', name: father.name, gender: 'L', age: father.age, alive: father.alive, bond: int(rng, 70, 95), job: father.job ?? '', look: father.look ?? newLook(rng, eth, true) },
      { id: 'ibu', role: 'Ibu', name: mother.name, gender: 'P', age: mother.age, alive: mother.alive, bond: int(rng, 75, 98), job: mother.job ?? '', look: mother.look ?? newLook(rng, eth, false) },
    ],
    log: [],
    done: [],
    seen: [],
    pending: null,
    nextId: 1,
    habits: newHabits(),
    smoker: false,
    license: inherit ? inherit.age >= 20 : false, // a driving licence (JPJ)
    will: false, // a wasiat/hibah: the estate passes whole
    marks: [], // milestones that happen once (the check-up at 40, a hundred years...)
    ambient: [], // the last quiet years' diary lines (AMBIENT), not written again soon
    tally: {}, // how many years each activity was done (the memorial's Dikenang sebagai)
    priceFrom: Math.max(ADULT, inherit?.age ?? 0), // the age prices rise from (priced)
    // Debt trouble (see DEBT and the Hutang rules in kesan.js).
    arrears: 0, // car or house instalments missed, years in a row
    redYears: 0, // years in a row ending with the bank account below zero
    akpk: null, // { owed, years }: Bank Negara's debt management plan
    along: null, // { owed }: a loan shark's loan
    bankrupt: null, // { since }: declared bankrupt (Jabatan Insolvensi)
    record: false, // a police record (caught gambling or racing): employers check
    // Takdir (takdir.js): the tendencies a life builds (track id → 0 to 100), the step reached on
    // each future (destiny id → 1 to 3), the age until which a future's next step waits, the
    // followers on social media, the years of prison left and served in all.
    path: {},
    fate: {},
    fateWait: {},
    fateTries: {}, // the "not yet"s on a future's next step: after FATE_TRIES it stops coming
    followers: 0,
    jail: 0,
    jailed: 0,
    legacy: 0, // the family's points from the generations before (lifeScore, continueAs)
    score: null, // this life's points, set when it ends (main.js)
    playMs: 0, // time spent playing this life (main.js), the seconds its round reports
  };
  // A parent who was never there (a single parent's child) isn't listed.
  s.family = s.family.filter((p) => p.name);
  for (const sib of inherit?.siblings ?? []) {
    const role = sib.age > s.age ? (sib.gender === 'L' ? 'Abang' : 'Kakak') : 'Adik';
    s.family.push({ id: `p${s.nextId++}`, role, name: sib.name, gender: sib.gender, age: sib.age, alive: true, bond: int(rng, 60, 90), job: '', look: sib.look });
  }
  // A first life is often born to older brothers and sisters (an heir brings the parent's children).
  // Their own dice (from the names), so the life's own rolls stay as they were.
  if (!inherit && father.name) {
    const r = nameRng(`${s.name}|${father.name}|${s.born}`);
    const n = pick(r, OLDER_SIBLINGS);
    for (let i = 0; i < n; i++) {
      const male = r() < 0.5;
      const given = pickGiven(r, eth, male, father.name, s.family.map((p) => p.name).concat(s.name));
      s.family.push({ id: `p${s.nextId++}`, role: male ? 'Abang' : 'Kakak', name: childName(eth, given, male, father.name), gender: male ? 'L' : 'P', age: int(r, 2 + i * 2, 4 + i * 3), alive: true, bond: int(r, 60, 90), job: '', look: newLook(r, eth, male) });
    }
  }
  // The family's pets: the parent's, carried on; or, for a baby, sometimes one already at home.
  for (const pet of inherit?.pets ?? []) s.family.push({ ...pet, id: `p${s.nextId++}` });
  if (!inherit && rng() < PET_AT_BIRTH) addPet(s, rng, pick(rng, petKinds(s)), int(rng, 0, 5));

  if (inherit) {
    addLog(s, `*Generasi ke-${s.gen}.* Anda kini *${s.name}*, ${s.age} tahun, di ${s.state}.`, 'baik');
    addLog(s, `Anda mewarisi harta pusaka bersih *${rm(s.money)}*.`, 'wang');
    settleSchool(s, rng);
  } else {
    addLog(s, `Anda dilahirkan sebagai ${male ? 'bayi lelaki' : 'bayi perempuan'} di *${s.state}*, dalam keluarga *${cls}*.`, 'baik');
    addLog(s, `Bapa anda, ${father.name}, seorang ${father.job}. Ibu anda, ${mother.name}, seorang ${mother.job}.`);
  }
  return s;
}

// ---------- pets ----------

/** The chance a new baby's home already has a pet. */
export const PET_AT_BIRTH = 0.4;
/** Pets live to about 10 to 18. */
const PET_OLD = 10;

/** The pets this family may keep: a cat, or for a non-Melayu family a cat or a dog. */
export const petKinds = (s) => (s.eth === 'melayu' ? ['kucing'] : ['kucing', 'anjing']);
export const isPet = (p) => Boolean(p.species);
export const pets = (s) => s.family.filter(isPet);

/** A new pet in the family, `age` years old. Never a dog in a Melayu home. */
export function addPet(s, rng, species, age = 0) {
  if (!petKinds(s).includes(species)) return null;
  const taken = pets(s).map((p) => p.name);
  const names = PET_NAMES[species].filter((n) => !taken.includes(n));
  const pet = {
    id: `p${s.nextId++}`, species, role: species === 'kucing' ? 'Kucing' : 'Anjing',
    name: pick(rng, names.length ? names : PET_NAMES[species]), gender: rng() < 0.5 ? 'L' : 'P',
    age, alive: true, bond: int(rng, 60, 90), job: '', look: { coat: int(rng, 0, 3) },
  };
  s.family.push(pet);
  return pet;
}

/** A child taking over part-way through school (or done with it): where they are now. */
function settleSchool(s, rng) {
  const a = s.age;
  if (a >= 5 && a <= 6) Object.assign(s.edu, { stage: 'tadika', school: 'Tadika taman' });
  else if (a >= 7 && a <= 12) Object.assign(s.edu, { stage: 'rendah', school: `SK Taman ${s.state}` });
  else if (a >= 13 && a <= 17) Object.assign(s.edu, { stage: 'menengah', school: `SMK ${s.state}` });
  else if (a >= 18) {
    Object.assign(s.edu, sitSpm(s, rng), { stage: 'tamat' });
    const fits = COURSES.filter((x) => !x.stream && x.minSmarts <= s.edu.spmScore && courseOpen(s.edu, x, true));
    const easier = COURSES.filter((x) => !x.stream && x.minSmarts - PRIVATE_EASIER <= s.edu.spmScore && courseOpen(s.edu, x, false));
    const course = fits.length ? pick(rng, fits) : null;
    if (uniOpen(s.edu) && course && rng() < chanceOf('upu', s, course).p) {
      const school = publicUni(s, rng);
      Object.assign(s.edu, { school, course: course.name, degree: true, uitm: school.startsWith('UiTM') });
    } else if (praEligible(s) && rng() < PRA_CHANCE) {
      const id = pick(rng, PRA_COURSES); // picked once: a pick inside find() draws anew for each course
      const c = COURSES.find((x) => x.id === id);
      Object.assign(s.edu, { school: pick(rng, UITM_CAMPUSES), course: c.name, degree: true, uitm: true });
    } else if (uniOpen(s.edu) && easier.length && rng() < 0.4) {
      Object.assign(s.edu, { school: pick(rng, PRIVATE_UNIS), course: pick(rng, easier).name, degree: true, private: true });
    }
  }
}

/** The grade for a mark. */
export const gradeOf = (mark) => SPM_GRADES.find(([, min]) => mark >= min)[0];
const isA = (g) => g.startsWith('A');
const isCredit = (g) => SPM_GRADES.findIndex(([x]) => x === g) <= SPM_GRADES.findIndex(([x]) => x === 'C');

/**
 * Sits SPM: a mark for each of nine subjects from smarts, the day's form and each paper's luck.
 * Gives { spm (the summary, as "4A 3B 2C"), grades [[subject, grade]], spmA (A's), spmAB (A's
 * and B's), spmCredits (C or better), spmScore (the average mark, what courses ask for) }.
 */
export function sitSpm(s, rng) {
  const smarts = s.stats.smarts;
  const religion = s.eth === 'melayu' ? 'Pendidikan Islam' : 'Pendidikan Moral';
  const stream = s.edu.stream || (smarts >= 65 ? 'sains' : 'sastera');
  const subjects = [...SPM_CORE, religion, ...(stream === 'sains' ? SPM_SCIENCE : stream === 'akaun' ? SPM_ACCOUNTS : SPM_ARTS)];
  const day = int(rng, -6, 6);
  const marks = subjects.map(() => clamp(Math.round(smarts * 0.86 + day + (rng() + rng() + rng() - 1.5) * 16)));
  const grades = subjects.map((sub, i) => [sub, gradeOf(marks[i])]);
  const count = (letter) => grades.filter(([, g]) => g[0] === letter).length;
  const spm = grades.every(([, g]) => g === 'A+')
    ? `${grades.length}A+`
    : ['A', 'B', 'C', 'D', 'E', 'G'].filter((k) => count(k)).map((k) => `${count(k)}${k}`).join(' ');
  return {
    spm,
    grades,
    spmA: grades.filter(([, g]) => isA(g)).length,
    spmAB: grades.filter(([, g]) => isA(g) || g[0] === 'B').length,
    spmCredits: grades.filter(([, g]) => isCredit(g)).length,
    spmScore: Math.round(marks.reduce((a, b) => a + b, 0) / marks.length),
  };
}

/** Whether SPM results open a university, public or private: at least UNI_CREDITS credits. */
export const uniOpen = (e) => (e.spmCredits ?? 0) >= UNI_CREDITS;
/** The chance UPU takes an application to a public university: better with more A's and B's. */
export const publicChance = (e) => Math.min(PUBLIC_MAX, PUBLIC_BASE + PUBLIC_PER_AB * (e.spmAB ?? e.spmA ?? 0));
/** Whether results earn a full scholarship: SCHOLAR_A A's. */
const scholarOk = (s) => (s.edu.spmA ?? 0) >= SCHOLAR_A;
/** A subject's grade on the slip, or undefined; whether it is `letter` or better. */
const gradeIn = (e, subject) => e.grades?.find(([sub]) => sub === subject)?.[1];
const atLeast = (g, letter) => Boolean(g) && SPM_GRADES.findIndex(([x]) => x === g) <= SPM_GRADES.findIndex(([x]) => x === letter);
/** Whether results meet entry rules: { credits, creditIn (C or better), passIn (E or better) }. */
const meets = (e, rule) => (e.spmCredits ?? 0) >= rule.credits
  && rule.creditIn.every((sub) => atLeast(gradeIn(e, sub), 'C'))
  && rule.passIn.every((sub) => atLeast(gradeIn(e, sub), 'E'));
/** A diploma's entry rules (DIPLOMA): credits with Bahasa Melayu and Matematik among them, a pass in Sejarah. */
export const diplomaBasics = (e) => meets(e, DIPLOMA);
/** A degree's (DEGREE): credits with Bahasa Melayu among them, a pass in Sejarah. */
export const degreeBasics = (e) => meets(e, DEGREE);
/** A diploma straight from SPM through UPU: the basics, and a top scorer's A's and B's. */
export const diplomaTop = (e) => diplomaBasics(e) && (e.spmAB ?? 0) >= DIPLOMA.topAB;
/** Whether a course is open to these results: a diploma or a degree by its rules (`top`: a
 * diploma through UPU). */
const courseOpen = (e, c, top) => (c.diploma ? (top ? diplomaTop(e) : diplomaBasics(e)) : degreeBasics(e));
/** Whether results could open UiTM's Pra-Diploma: a Bumiputera who meets the diploma's basics
 * with lower grades (PRA_MAX_AB A's and B's at most: 3C, 4D and the like). */
export const praEligible = (s) => uitmEligible(s) && diplomaBasics(s.edu) && (s.edu.spmAB ?? 0) <= PRA_MAX_AB;
/** The diplomas Pra-Diploma leads to. */
const PRA_COURSES = ['dpp', 'dsk'];

// ---------- the year ----------

/** A year's pay rise in a job: none for gig or part-time work. */
export const RAISE = 0.025;
/** The base cost of living a year (priced: it rises with the years): working, without work
 * (nothing at home with a parent under 25), retired, and each child under 18. A student, or one
 * working part-time, lives as one without a full-time job. */
export const LIVING = { working: 12000, alone: 5000, retired: 8000, perChild: 4800, lifestyle: 0.5 };

/** What living costs this life this year, today's prices. */
export function livingCost(s, kids = s.family.filter((p) => p.role.startsWith('Anak') && p.alive && p.age < ADULT).length) {
  if (s.jail || s.age < ADULT) return 0;
  const post = s.job ? jobById(s.job.id) : null;
  const fullTime = post && !post.partTime;
  const student = s.edu.stage === 'universiti';
  const atHome = !s.retired && s.age < 25 && s.family.some((p) => (p.id === 'bapa' || p.id === 'ibu') && p.alive);
  const base = fullTime ? LIVING.working : student || atHome ? 0 : s.retired ? LIVING.retired : LIVING.alone;
  // A bigger pay brings a bigger life (a car, a house nearer town, eating out): half of it, at least.
  const lifestyle = fullTime && !post.crime ? Math.round(s.job.salary * 12 * 0.8 * LIVING.lifestyle) : 0;
  return Math.max(priced(s, base), lifestyle) + priced(s, kids * LIVING.perChild);
}

/** Money in and out over a year, with what is worth a line in the diary. */
function yearMoney(s) {
  s.money -= livingCost(s);
  if (s.job) {
    const gross = s.job.salary * 12;
    const post = jobById(s.job.id);
    if (!post?.crime) s.kwsp += Math.round(gross * 0.24); // the worker's 11% and the employer's 13%
    jobPath(s, post);
    s.money += Math.round(gross * 0.8); // after KWSP and tax
    s.job.years += 1;
    if (!post?.gig && !post?.partTime) s.job.salary = Math.round(s.job.salary * (1 + RAISE));
    if (s.debt > 0 && s.edu.stage !== 'universiti') { // PTPTN is repaid after the studies
      const pay = Math.min(s.debt, 2400);
      s.debt -= pay;
      s.money -= pay;
      if (s.debt === 0) addLog(s, 'Hutang PTPTN anda *selesai dibayar*!', 'wang');
    }
  }
  // A student is paid for as a student, a part-time job or not.
  if (s.edu.stage === 'universiti') {
    if (s.edu.scholar) s.money += 3000;
    else if (s.edu.private && s.cls === 'T20') s.money += 1500; // the family pays the fees
    else {
      s.debt += s.edu.private ? PRIVATE_LOAN : PUBLIC_LOAN;
      s.money += 1500;
    }
  }

  if (s.loan > 0) {
    // An instalment is paid only from money there is; one that isn't is in arrears, and the
    // bank comes for the car and then the house (kesan.js: tarik-kereta, lelong-rumah).
    const pay = Math.min(s.loan, s.loanPay);
    if (s.money >= pay) {
      s.loan -= pay;
      s.money -= pay;
      s.arrears = 0;
      if (s.loan === 0) {
        s.loanPay = 0;
        addLog(s, 'Pinjaman bank anda *selesai dibayar*. Lega!', 'wang');
      }
    } else {
      s.arrears = (s.arrears ?? 0) + 1;
      addLog(s, `Ansuran pinjaman ${rm(pay)} *tertunggak* ${s.arrears === 1 ? 'tahun ini' : `${s.arrears} tahun berturut-turut`}. Bank menghantar notis tuntutan.`, 'sedih');
    }
  }

  let upkeep = 0;
  for (const v of s.owned.vehicles) {
    upkeep += v.upkeep;
    v.value = Math.round(v.value * 0.92);
  }
  for (const h of s.owned.homes) {
    upkeep += h.upkeep;
    h.value = Math.round(h.value * 1.03);
  }
  s.money -= upkeep;

  if (s.asb > 0) {
    const div = Math.round(s.asb * 0.05);
    s.asb += div;
    addLog(s, `Dividen ASB *${rm(div)}* dikreditkan.`, 'wang');
  }
  if (s.money < 0 && s.age >= ADULT) {
    stat(s, 'happy', -6);
    addLog(s, `Akaun bank anda *negatif* (${rm(s.money)}). Hutang keliling pinggang.`, 'sedih');
  }
  s.redYears = s.money < 0 && s.age >= ADULT ? (s.redYears ?? 0) + 1 : 0;
}

/** School by age: tadika, sekolah rendah, menengah, SPM; then a year of university. */
function yearSchool(s, rng) {
  const a = s.age;
  const e = s.edu;
  if (a === 5) {
    if (e.preschool) {
      // Carries on where the toddler started: KEMAS's TASKA (to 4) leads to its TABIKA (4 to 6).
      Object.assign(e, { stage: 'tadika', school: e.preschool === 'TASKA KEMAS' ? 'TABIKA KEMAS' : e.preschool });
      addLog(s, `Anda naik ke kelas tadika di *${e.school}*. Seronok pakai baju seragam baharu!`, 'baik');
    } else {
      Object.assign(e, { stage: 'tadika', school: s.cls === 'T20' ? 'Tadika swasta' : pick(rng, ['TABIKA KEMAS', 'Tadika taman']) });
      addLog(s, `Anda mula ke *${e.school}*. Seronok pakai baju seragam baharu!`, 'baik');
    }
  } else if (a === 7) {
    Object.assign(e, { stage: 'rendah', school: `SK Taman ${s.state}` });
    const pocket = { B40: 2, M40: 5, T20: 10 }[s.cls];
    addLog(s, `Masuk Darjah 1 di *${e.school}*. Duit belanja RM${pocket} sehari.`, 'baik');
  } else if (a === 12) {
    addLog(s, `Tamat Darjah 6 di ${e.school}. Cikgu puji semangat anda.`);
  } else if (a === 13) {
    const smart = s.stats.smarts >= 78 && !e.mrsmNo; // turned down at 12 (tolak-mrsm): no offer now
    Object.assign(e, { stage: 'menengah', school: smart ? `Sekolah berasrama penuh, ${s.state}` : `SMK ${s.state}` });
    addLog(s, smart ? `Tawaran ke *${e.school}*! Mula hidup di asrama.` : `Masuk Tingkatan 1 di *${e.school}*.`, 'baik');
  } else if (a === 17) {
    Object.assign(e, sitSpm(s, rng), { stage: 'spm' });
    const word = e.spmA >= SCHOLAR_A ? 'Cemerlang!' : e.spmAB >= 5 ? 'Boleh tahan.' : uniOpen(e) ? 'Cukup-cukup makan.' : 'Tak apa, rezeki ada di mana-mana.';
    addLog(s, `Keputusan SPM keluar: *${e.spm}*. ${word}`, uniOpen(e) ? 'baik' : '');
    s.pending = spmOffer(s, rng);
  } else if (e.stage === 'universiti' && e.pra) {
    // Pra-Diploma: a foundation year, then the diploma it leads to (or out, with a weak year).
    const next = COURSES.find((c) => c.id === e.pra);
    if (s.stats.smarts < 40 && rng() < 0.3) {
      Object.assign(e, { stage: 'tamat', pra: '', course: '' });
      stat(s, 'happy', -10);
      addLog(s, `Anda gagal Pra-Diploma di ${e.school}. Masa untuk mencari kerja.`, 'sedih');
    } else {
      Object.assign(e, { pra: '', course: next.name, year: 0, years: next.years });
      stat(s, 'happy', 8);
      addLog(s, `Lulus *Pra-Diploma*! Anda sambung *${next.name}* di ${e.school}.`, 'baik');
    }
  } else if (e.stage === 'universiti') {
    e.year += 1;
    if (e.course === MBBS) addPath(s, 'rawat', 6);
    if (s.stats.smarts >= 72 && rng() < 0.6) {
      e.dekan += 1;
      stat(s, 'happy', 6);
      addLog(s, `*Anugerah Dekan* di ${e.school}! Keluarga di kampung bangga.`, 'baik');
    } else {
      addLog(s, `Tahun ${e.year} ${e.course} di ${e.school}. Malam-malam siapkan tugasan.`);
    }
    if (e.year >= e.years) {
      Object.assign(e, { stage: 'tamat', degree: true });
      stat(s, 'happy', 12);
      addLog(s, e.uitm
        ? `*Istiadat Konvokesyen* di Dewan Agung Tuanku Canselor (DATC). Anda tamat *${e.course}*, ${e.school}.`
        : `*Konvokesyen!* Anda tamat *${e.course}* di ${e.school}.`, 'baik');
    }
  }
  // School years sharpen the mind a little on their own.
  if (['rendah', 'menengah'].includes(e.stage)) stat(s, 'smarts', int(rng, 0, 2));
}

/** Whether UiTM takes this person: Bumiputera only. */
export const uitmEligible = (s) => UITM_ETH.includes(s.eth);

/** A public university for this person: a UiTM campus for Bumiputera, another one for the rest. */
function publicUni(s, rng) {
  return pick(rng, uitmEligible(s) ? UITM_CAMPUSES : PUBLIC_UNIS);
}

/**
 * The offers after SPM. University needs UNI_CREDITS credits. With them: a public university (UiTM
 * for Bumiputera, another public university for everyone else) with a course the average mark
 * reaches, which UPU takes only with chanceOf('upu') (low without A's and B's; else `rejected`,
 * and an appeal may still win it), and a private one, open to all, which takes a mark
 * PRIVATE_EASIER points lower and says yes by chanceOf('swasta'). A no gives its reason (`why`,
 * `privateWhy`). A diploma asks for DIPLOMA's basics (and, through UPU, a top scorer's results);
 * a Bumiputera with lower grades who meets the basics may also get UiTM's Pra-Diploma (a year,
 * then a diploma). Any of the three may be null.
 */
/** How often a student who qualifies for a course of the stream's own is offered it. */
export const OWN_STREAM = 0.7;

export function spmOffer(s, rng) {
  const e = s.edu;
  const score = e.spmScore ?? s.stats.smarts;
  const open = uniOpen(e);
  // A course for one stream only (medicine: Sains Tulen) is offered to that stream alone.
  const offered = COURSES.filter((c) => !c.stream || c.stream === e.stream);
  const fits = open ? offered.filter((c) => c.minSmarts <= score && courseOpen(e, c, true)) : [];
  const easier = open ? offered.filter((c) => c.minSmarts - PRIVATE_EASIER <= score && courseOpen(e, c, false)) : [];
  // A course of the stream's own (medicine for Sains Tulen) comes first, most of the time.
  const own = fits.filter((c) => c.stream);
  const course = own.length && rng() < OWN_STREAM ? pick(rng, own) : fits.length ? pick(rng, fits) : null;
  const upu = course ? chanceOf('upu', s, course) : null;
  const priv = easier.length ? pick(rng, easier) : null;
  const swasta = priv ? chanceOf('swasta', s, priv) : null;
  const privOk = swasta && rng() < swasta.p;
  const roll = course ? rng() : 1;
  const rejected = Boolean(course) && roll >= upu.p;
  return {
    kind: 'spm',
    campus: publicUni(s, rng),
    course: course?.id ?? null,
    rejected,
    near: rejected && roll < upu.p + NEAR_MISS, // so close: the reserve list

    why: rejected ? upu.why : '',
    private: privOk ? { campus: pick(rng, PRIVATE_UNIS), course: priv.id } : null,
    privateWhy: priv && !privOk ? swasta.why || 'tempat untuk kursus itu sudah penuh' : '',
    pra: praEligible(s) && rng() < PRA_CHANCE ? { campus: pick(rng, UITM_CAMPUSES), course: pick(rng, PRA_COURSES) } : null,
  };
}

/** A private university's fees for a year: paid by a T20 family, else a PTPTN loan. */
export const PRIVATE_LOAN = 9000;
export const PUBLIC_LOAN = 5000;

/** The body and mind with age, and the family around. */
function yearBody(s, rng) {
  const a = s.age;
  if (a >= 40) stat(s, 'looks', -int(rng, 0, 2));
  // The body's decline with age (an active one gets some back: KESAN, badan-cergas).
  if (a >= 50) stat(s, 'health', -int(rng, 1, 4));
  if (a >= 65) stat(s, 'health', -int(rng, 0, 2)); // gentler: old age is mostly OLD_AGE below
  if (a >= 75) stat(s, 'smarts', -int(rng, 0, 2));
  // A good name fades without good deeds to keep it: karma drifts back towards the middle too.
  s.karma = clamp(s.karma + Math.round((50 - s.karma) * 0.05));
  // Happiness drifts back towards the middle.
  stat(s, 'happy', Math.round((65 - s.stats.happy) * 0.12));
  yearKesan(s, rng);
  yearIllness(s, rng);
}

// ---------- habits: what choices leave behind ----------

/** Every habit in HABITS at its starting level. */
function newHabits() {
  return Object.fromEntries(HABITS.map((x) => [x.id, x.start ?? 0]));
}

/** Moves a hidden habit counter, kept 0 to 100. */
export function habit(s, key, d) {
  s.habits ??= newHabits();
  s.habits[key] = clamp((s.habits[key] ?? 0) + d);
}

const hasCondition = (s, id) => (s.conditions ?? []).some((c) => c.id === id);
function diagnose(s, id, why) {
  if (hasCondition(s, id)) return false;
  s.conditions.push({ id, since: s.age, treated: '' });
  stat(s, 'health', -8);
  addLog(s, `Doktor sahkan anda menghidap *${diseaseById(id).name}*, ${why}.`, 'sedih');
  return true;
}

/**
 * A year of kesan-akibat: every habit drifts (HABITS' `drift`), then each rule in KESAN
 * (kesan.js) that fits this age and life may take effect. Rules are data: see kesan.js.
 */
function yearKesan(s, rng) {
  s.habits = { ...newHabits(), ...s.habits };
  s.conditions ??= [];
  s.marks ??= [];
  for (const x of HABITS) if (x.drift) habit(s, x.id, x.drift(s));
  const h = helpers(s, rng);
  for (const r of KESAN) {
    if (s.age < (r.min ?? 0) || s.age > (r.max ?? Infinity)) continue;
    if (r.once && s.marks.includes(r.id)) continue;
    if (r.when && !r.when(s, h)) continue;
    const p = typeof r.chance === 'function' ? r.chance(s) : r.chance ?? 1;
    if (p < 1 && rng() >= p) continue;
    if (r.once) s.marks.push(r.id);
    r.do(h, s);
  }
}

// ---------- loans and the driving licence ----------

/** Driving lessons and the JPJ test (RM1,800): a pass gives the licence a vehicle needs. */
export const LICENSE_COST = 1800;
export function takeLicense(s, rng, fromEvent = false) {
  if (s.license) return fail('Sudah ada lesen.');
  if (s.age < 17) return fail('Dari umur 17 tahun.');
  if (s.money < LICENSE_COST && s.age >= ADULT) return fail(`Perlu ${rm(LICENSE_COST)}.`);
  if (!fromEvent && !once(s, 'lesen')) return fail('Sudah cuba tahun ini.');
  if (s.age >= ADULT) s.money -= LICENSE_COST;
  if (rng() < 0.6 + s.stats.smarts / 400) {
    s.license = true;
    if (!fromEvent) addLog(s, 'Lulus ujian JPJ: bukit, parkir sisi dan jalan raya. *Lesen memandu* di tangan!', 'baik');
    return ok('Lulus! Lesen memandu.');
  }
  if (!fromEvent) addLog(s, 'Gagal ujian JPJ. Kereta terundur di bukit. Cuba lagi tahun depan.');
  return fail('Gagal ujian JPJ.');
}

/** Buys a car or a house with a loan (10% down): the bank's, or LPPSA for a civil servant. */
export function buyOnLoan(s, kind, id) {
  const item = kind === 'vehicle' ? vehicleById(id) : homeById(id);
  if (!item) return fail('');
  const block = buyBlock(s, kind, id, 'loan');
  if (block) return fail(`${block}.`);
  const price = priceOf(s, item);
  const down = Math.round(price * 0.1);
  const lppsa = kind === 'home' && Boolean(jobById(s.job.id)?.gov);
  // The loan is what the contract adds up to, profit included: it is paid off in LOAN_YEARS.
  const owed = Math.round((price - down) * (lppsa ? LOAN_RATE.lppsa : LOAN_RATE.bank));
  const yearly = Math.round(owed / LOAN_YEARS[kind]);
  s.money -= down;
  s.loan += owed;
  s.loanPay += yearly;
  (kind === 'vehicle' ? s.owned.vehicles : s.owned.homes).push({ id: item.id, name: item.name, value: price, upkeep: item.upkeep, loan: true });
  // Beyond the salary is a debt habit: a car over a year's pay, a house over seven.
  const yearPay = s.job.salary * 12;
  habit(s, 'debt', price > yearPay * (kind === 'vehicle' ? 1 : 7) ? 25 : 8);
  stat(s, 'happy', item.happy);
  if (item.looks) stat(s, 'looks', item.looks);
  addLog(s, `Anda membeli *${item.name}* dengan pinjaman ${lppsa ? 'LPPSA' : 'bank'}: deposit ${rm(down)}, ansuran ${rm(yearly)} setahun selama ${LOAN_YEARS[kind]} tahun.`, 'wang');
  return ok(`Milik anda: ${item.name}!`);
}

// ---------- illness ----------

export const diseaseById = (id) => DISEASES.find((d) => d.id === id);
/** A name inside a sentence: the first letter small, the rest (COPD) as it is. */
const lower = (name) => name[0].toLowerCase() + name.slice(1);

/** The yearly chance of a new illness at this age, higher in poor health. */
export function illChance(age, health = 100) {
  const base = age < 18 ? 0 : age < 30 ? 0.002 : age < 45 ? 0.01 : 0.025 + (age - 45) * 0.0015;
  return health < 40 ? base * 1.5 : base;
}

/** How the habits tilt an illness (its `habitRisk` in DISEASES), 1 if they don't. */
function habitRisk(s, d) {
  return d.habitRisk ? d.habitRisk({ ...newHabits(), ...s.habits }) : 1;
}

/** An illness this person could come down with: weighed by gender, age and ethnicity; or null. */
export function pickDisease(s, rng) {
  const have = new Set((s.conditions ?? []).map((c) => c.id));
  const weight = (d) => d.w[s.gender === 'P' ? 1 : 0] * (d.eth?.[s.eth] ?? 1) * habitRisk(s, d);
  const fits = DISEASES.filter((d) => s.age >= d.from && !have.has(d.id) && weight(d) > 0);
  if (!fits.length) return null;
  let roll = rng() * fits.reduce((sum, d) => sum + weight(d), 0);
  for (const d of fits) {
    roll -= weight(d);
    if (roll < 0) return d;
  }
  return fits.at(-1);
}

/** A year of illness: maybe a new one, each one's toll on health, and a cure for some treated. */
function yearIllness(s, rng) {
  s.conditions ??= [];
  if (rng() < illChance(s.age, s.stats.health)) {
    const d = pickDisease(s, rng);
    if (d?.stages) {
      // TB or a cancer: only a sign at first, and nobody knows yet what it is.
      s.conditions.push({ id: d.id, since: s.age, treated: '', stage: 1, known: false });
      stat(s, 'health', -3);
      addLog(s, `*Tanda awal:* ${lower(d.signs[0])}. Mungkin tiada apa-apa... atau mungkin perlu jumpa doktor.`, 'sedih');
    } else if (d) {
      s.conditions.push({ id: d.id, since: s.age, treated: '' });
      stat(s, 'health', -int(rng, 5, 12));
      addLog(s, `Doktor sahkan anda menghidap *${d.name}*. Jaga makan dan dapatkan rawatan.`, 'sedih');
    }
  }
  for (const c of [...s.conditions]) {
    const d = diseaseById(c.id);
    const t = TREATMENT[c.treated];
    const k = d.stages ? stageIndex(d, c) : 0;
    const drain = d.stages ? Math.ceil(d.drain * STAGE.drain[k]) : d.drain;
    stat(s, 'health', -(t ? Math.ceil(drain / 2) : drain));
    const cure = d.cure * (t?.cure ?? 0) * (d.stages ? STAGE.cure[k] : 1);
    if (t && d.cure && rng() < Math.min(0.95, cure)) {
      s.conditions = s.conditions.filter((x) => x !== c);
      stat(s, 'happy', 12);
      addLog(s, `Doktor sahkan anda *bebas* daripada ${lower(d.name)}. ${s.eth === 'melayu' ? 'Alhamdulillah!' : 'Syukur!'}`, 'baik');
      continue;
    }
    // Left alone, it moves on a stage most years; treated, seldom.
    if (d.stages && c.since < s.age && c.stage < d.stages && rng() < STAGE.advance[c.treated || 'none']) {
      c.stage += 1;
      const late = stageIndex(d, c) >= 3;
      if (c.known) addLog(s, d.id === 'tibi' ? `Tibi anda bertambah teruk: kini *peringkat ${stageLabel(c)}*.` : `${d.name} anda merebak ke *${stageLabel(c)}*.`, 'sedih');
      else addLog(s, late ? `*Tanda amaran makin teruk:* ${lower(d.signs[1])}.` : `Tanda-tanda itu masih ada: ${lower(d.signs[0])}.`, 'sedih');
    }
  }
}

/** A stage on the cancers' scale of four (TB's three spread over it). */
function stageIndex(d, c) {
  return Math.min(4, Math.max(1, Math.round((c.stage ?? 2) * 4 / d.stages)));
}

/** How far an illness in stages has gone, in words: "tahap 2", or TB's "aktif". */
export function stageLabel(c) {
  const d = diseaseById(c.id);
  if (!d?.stages) return '';
  return d.id === 'tibi' ? ['awal', 'aktif', 'teruk'][c.stage - 1] : `tahap ${c.stage}`;
}

/** The sign an unknown illness shows now: the early one, or the late one from stage 3. */
export function signOf(c) {
  const d = diseaseById(c.id);
  return d.signs[stageIndex(d, c) >= 3 ? 1 : 0];
}

/** A doctor names an illness that only showed signs. `where`: how it was found. */
function reveal(s, c, where) {
  const d = diseaseById(c.id);
  c.known = true;
  const early = c.stage === 1;
  const what = d.id === 'tibi' ? `*Tibi* (peringkat ${stageLabel(c)})` : `*${d.name}, ${stageLabel(c)}*`;
  addLog(s, `${where}: doktor sahkan ${what}. ${early ? 'Dikesan awal: peluang untuk sembuh tinggi.' : stageIndex(d, c) >= 3 ? 'Sudah agak lewat; rawatan perlu segera.' : 'Rawat segera sebelum merebak.'}`, 'sedih');
}

/** Every illness still unnamed is named (the clinic, a check-up). */
function revealAll(s, where) {
  for (const c of s.conditions ?? []) if (c.known === false) reveal(s, c, where);
}

/** Jumpa doktor: see a doctor about a sign (RM50, free under 18) and learn what it is. */
export function checkUp(s, id, rng, where = 'klinik') {
  const c = (s.conditions ?? []).find((x) => x.id === id && x.known === false);
  if (!c) return fail('');
  const cost = checkCost(s, where);
  if (s.money < cost) return fail(`Perlu ${rm(cost)}.`);
  if (!once(s, `periksa:${id}`)) return fail('Sudah diperiksa tahun ini.');
  s.money -= cost;
  // A clinic may miss an early sign; a consultant never does.
  if (where !== 'pakar' && rng() >= STAGE.found[stageIndex(diseaseById(id), c)]) {
    addLog(s, `Doktor klinik kata ${lower(signOf(c))} itu *tiada apa-apa yang serius*. Anda pulang dengan ubat biasa.`);
    return fail('Doktor kata tiada yang serius');
  }
  reveal(s, c, where === 'pakar' ? 'Pemeriksaan doktor pakar' : 'Ujian di klinik');
  return ok(`Disahkan: ${diseaseById(id).name}`);
}

/** Whether an illness kills this year; treatment this year lowers the chance. Clears treatment. */
function illnessDeath(s, rng) {
  let cause = '';
  for (const c of s.conditions ?? []) {
    const d = diseaseById(c.id);
    // An illness in stages kills only past its first stage, so its sign always comes first.
    const stage = d.stages ? STAGE.risk[stageIndex(d, c)] : 1;
    const risk = d.risk * stage * (TREATMENT[c.treated]?.risk ?? 1) * (s.stats.health < 30 ? 1.5 : 1);
    if (!cause && rng() < risk) cause = causeOf(c, rng);
    c.treated = '';
  }
  return cause;
}

/** The most dangerous illness's cause of death, or ''. Only a serious one (`minRisk`) counts. */
function worstCause(s, rng, minRisk = 0) {
  // TB or a cancer that only just showed its sign can't be the cause yet.
  const known = (s.conditions ?? []).filter((c) => !diseaseById(c.id).stages || c.since < s.age);
  const worst = [...known].sort((a, b) => diseaseById(b.id).risk - diseaseById(a.id).risk)[0];
  return worst && diseaseById(worst.id).risk >= minRisk ? causeOf(worst, rng) : '';
}

/** A cause of death as written in data.js: one wording, or a list to pick one from. */
const causeWords = (cause, rng) => (Array.isArray(cause) ? pick(rng, cause) : cause);

/** The cause of death an illness gives: one never seen by a doctor was found too late. */
function causeOf(c, rng) {
  const cause = causeWords(diseaseById(c.id).cause, rng);
  return c.known === false ? cause.replace(/\.$/, ', lewat dikesan.') : cause;
}

/** A death in old age, of one of the leading causes for a man or a woman. */
export function oldAgeCause(gender, rng) {
  const g = gender === 'P' ? 1 : 0;
  let roll = rng() * OLD_AGE_CAUSES.reduce((sum, [, w]) => sum + w[g], 0);
  for (const [cause, w] of OLD_AGE_CAUSES) {
    roll -= w[g];
    if (roll < 0) return causeWords(cause, rng);
  }
  return causeWords(OLD_AGE_CAUSES.at(-1)[0], rng);
}

/** Treats an illness this year, at a government hospital or a private one. */
export function treat(s, id, where) {
  const c = (s.conditions ?? []).find((x) => x.id === id);
  const d = diseaseById(id);
  const t = TREATMENT[where];
  if (!c || !t) return fail('');
  if (c.known === false) return fail('Jumpa doktor dahulu.');
  if (c.treated) return fail('Sudah dirawat tahun ini.');
  const cost = treatCost(d, where);
  if (s.money < cost) return fail(`Perlu ${rm(cost)}.`);
  s.money -= cost;
  c.treated = where;
  stat(s, 'health', t.health);
  addLog(s, {
    kerajaan: `Anda dirawat untuk ${lower(d.name)} di hospital kerajaan. Lama menunggu, tapi rawatannya baik.`,
    swasta: `Anda dirawat untuk ${lower(d.name)} di hospital swasta: segera dan selesa, tapi mahal.`,
    pakar: `Anda dirawat oleh *doktor pakar* yang berpengalaman dalam ${lower(d.name)}: rawatan terbaik, bil paling mahal.`,
  }[where]);
  return ok('Rawatan diterima');
}

/** A year's treatment of `d`: a government hospital's fee, or the private price × TREATMENT's `times`. */
export const treatCost = (d, where) => (TREATMENT[where]?.times ? Math.round(d.cost * TREATMENT[where].times) : d.govCost ?? 50);

/** A check-up about a sign, at a clinic (`klinik`) or with a consultant (`pakar`): its price. */
export const checkCost = (s, where = 'klinik') => (s.age < ADULT ? 0 : where === 'pakar' ? STAGE.checkPakar : STAGE.check);

function yearFamily(s, rng) {
  for (const p of s.family) {
    if (!p.alive) continue;
    p.age += 1;
    if (isPet(p)) {
      if (p.age > PET_OLD && rng() < (p.age - PET_OLD + 1) * 0.08) {
        p.alive = false;
        stat(s, 'happy', -8);
        addLog(s, `${p.role} kesayangan anda, ${p.name}, mati kerana tua pada usia ${p.age} tahun.`, 'sedih');
      }
      continue;
    }
    if (p.id === 'pasangan') p.bond = clamp(p.bond - 1);
    // An adult in the family may also be taken suddenly.
    // Anyone in the family may be taken suddenly, a child too (SUDDEN_CHANCE, SUDDEN_DEATHS).
    const sudden = suddenDeath(p.age, s.state, 100, rng);
    if (sudden) {
      p.alive = false;
      stat(s, 'happy', p.role.startsWith('Anak') ? -35 : -25);
      const why = sudden[0].toLowerCase() + sudden.slice(1);
      addLog(s, `Berita mengejut: ${p.role.toLowerCase()} anda, ${honorific(p, s.eth)} ${p.name}, meninggal dunia pada usia ${p.age} tahun. Punca: ${why} ${farewell(p, s.eth)}`, 'sedih');
    } else if (p.age > 70 && rng() < (p.age - 68) * 0.03) {
      p.alive = false;
      stat(s, 'happy', -18);
      const why = oldAgeCause(p.gender, rng);
      const said = why.startsWith('Meninggal') ? '' : ` Punca: ${why[0].toLowerCase()}${why.slice(1)}`;
      addLog(s, `${p.role} anda, ${honorific(p, s.eth)} ${p.name}, meninggal dunia pada usia ${p.age} tahun.${said} ${farewell(p, s.eth)}`, 'sedih');
    } else if (p.role.startsWith('Anak') && p.age === ADULT) {
      addLog(s, `${p.name} kini dewasa, 18 tahun!`, 'baik');
    } else if (p.role.startsWith('Anak')) {
      childLife(s, p, rng);
    }
  }
  // A neglected partner may walk away.
  const mate = partner(s);
  if (mate && mate.bond < LEAVE_BOND && rng() < LEAVE_CHANCE) addLog(s, split(s, 'dia'), 'sedih');
}

/**
 * A grown child's own life goes on: between KIN.wedFrom and KIN.wedTo they may marry (always
 * within the family's own group, like the player), and a married child may have children of
 * their own until KIN.cucuTo: how many is settled at the wedding (`cucuWant`, by KIN.cucuOdds:
 * mostly none or one, at most KIN.cucuMax). The spouse and the grandchildren are kept
 * on the child (`spouse`, `kids`: each { name, gender, born: the child's age then }), so the
 * events that speak of menantu and cucu can tell, and an heir (continueAs) takes them along.
 */
export const KIN = { wedFrom: 24, wedTo: 40, wedChance: 0.13, cucuTo: 42, cucuChance: 0.24, cucuMax: 2, cucuOdds: [0.4, 0.45, 0.15] };
/** How many children a grown child's marriage will have: 0, 1 or 2, by KIN.cucuOdds. */
export function cucuWant(rng) {
  let r = rng();
  const n = KIN.cucuOdds.findIndex((p) => (r -= p) < 0);
  return n < 0 ? KIN.cucuMax : Math.min(n, KIN.cucuMax);
}

function childLife(s, p, rng) {
  if (!p.spouse && p.age >= KIN.wedFrom && p.age <= KIN.wedTo && rng() < KIN.wedChance) {
    const male = p.gender === 'P';
    p.spouse = { name: adultName(rng, s.eth, male), gender: male ? 'L' : 'P', job: pick(rng, PARTNER_JOBS), look: newLook(rng, s.eth, male), since: p.age };
    p.kids = [];
    p.cucuWant = cucuWant(rng);
    stat(s, 'happy', 10);
    const wed = s.eth === 'melayu' ? 'selamat diijabkabulkan dengan' : 'selamat berkahwin dengan';
    addLog(s, `${p.name} ${wed} *${p.spouse.name}*. Anda kini ada ${male ? 'menantu lelaki' : 'menantu perempuan'}!`, 'baik');
  } else if (p.spouse && p.age <= KIN.cucuTo && (p.kids ??= []).length < (p.cucuWant ??= cucuWant(rng)) && rng() < KIN.cucuChance) {
    const male = rng() < 0.5;
    const father = p.gender === 'L' ? p.name : p.spouse.name;
    const given = pickGiven(rng, s.eth, male, father, [s.name, p.spouse.name, ...s.family.map((x) => x.name), ...s.family.flatMap((x) => x.kids ?? []).map((k) => k.name)]);
    const first = p.kids.length === 0 && !s.family.some((x) => x.kids?.length);
    p.kids.push({ name: childName(s.eth, given, male, father), gender: male ? 'L' : 'P', born: p.age });
    stat(s, 'happy', 8);
    addLog(s, `${first ? '*Cucu pertama!*' : '*Cucu baharu!*'} ${p.name} dikurniakan ${male ? 'seorang anak lelaki' : 'seorang anak perempuan'}, ${p.kids.at(-1).name}.`, 'baik');
  }
}

/** The player's grandchildren: [{ name, gender, age, parent }]. */
export const grandchildren = (s) => s.family.filter((p) => p.alive && p.role.startsWith('Anak'))
  .flatMap((p) => (p.kids ?? []).map((k) => ({ name: k.name, gender: k.gender, age: p.age - k.born, parent: p.name })));

/** What the parents' SSPN savings come to at 18, by class. */
export const SSPN_SAVED = { B40: 4000, M40: 12000, T20: 30000 };

/** At 18, the parents (if either is alive) give a start in adult life: more from a richer family. */
function comingOfAge(s) {
  if (s.age !== ADULT) return;
  if (s.sspn) {
    // The parents' education savings (the SSPN event, age 1 to 4), with its dividends.
    const saved = SSPN_SAVED[s.cls];
    s.sspn = false;
    s.money += saved;
    addLog(s, `Simpanan SSPN yang mak ayah buka semasa anda kecil kini *${rm(saved)}*, untuk pengajian anda.`, 'wang');
  }
  if (!s.family.some((p) => (p.id === 'bapa' || p.id === 'ibu') && p.alive)) return;
  const gift = START_MONEY[s.cls];
  s.money += gift;
  addLog(s, `Umur 18! Mak ayah hulur *${rm(gift)}* sebagai permulaan hidup dewasa.`, 'wang');
}

function retire(s) {
  if (s.age !== RETIRE_AGE) return;
  if (s.job) {
    addLog(s, `*Majlis persaraan.* Anda bersara sebagai *${s.job.title}* selepas ${s.job.years} tahun. Rakan sekerja hadiahkan plak kenangan.`, 'baik');
    s.job = null;
  }
  s.retired = true;
  if (s.kwsp > 0) {
    addLog(s, `Anda keluarkan simpanan KWSP *${rm(s.kwsp)}*.`, 'wang');
    s.money += s.kwsp;
    s.kwsp = 0;
  }
}

/** Whether this year ends the life, and how. */
function deathCause(s, rng) {
  const ill = illnessDeath(s, rng);
  if (s.stats.health <= 0) return worstCause(s, rng) || (s.age >= 60 ? oldAgeCause(s.gender, rng) : 'Kesihatan merosot teruk.');
  if (ill) return ill;
  if (s.age >= 110) return 'Meninggal dunia dengan tenang pada usia yang sangat lanjut.';
  // Old age, from 70, changed by how the life was lived (PANJANG_UMUR in kesan.js).
  let old = s.age >= 70 ? OLD_AGE.base * OLD_AGE.grow ** (s.age - 70) : 0;
  if (old) for (const m of PANJANG_UMUR) if (m.when(s)) old = old * (m.times ?? 1) + (m.plus ?? 0);
  const frail = s.stats.health < 25 ? (25 - s.stats.health) * 0.01 : 0;
  // Old age: a serious illness is the cause half the time, else one of the leading causes.
  if (rng() < old + frail) return (rng() < 0.5 && worstCause(s, rng, 0.01)) || oldAgeCause(s.gender, rng);
  return suddenDeath(s.age, s.state, s.stats.health, rng);
}

/** Dying of old age, from 70: base, and growing by `grow` times a year (1.5% at 70, 3.5% at 80,
 * 8% at 90, 20% at 100), before how the life was lived (PANJANG_UMUR). */
export const OLD_AGE = { base: 0.015, grow: 1.09 };

/** The yearly chance of a sudden death at this age and health. */
export function suddenChance(age, health = 100) {
  const base = SUDDEN_CHANCE.find(([upTo]) => age <= upTo)[1];
  return health < 40 ? base * SUDDEN_FRAIL : base;
}

/** Whether someone of this age dies suddenly this year, and of what: a cause, or ''. */
export function suddenDeath(age, state, health, rng) {
  if (rng() >= suddenChance(age, health)) return '';
  const fits = SUDDEN_DEATHS.filter(([, from, to, , where]) => age >= from && age <= to && (!where || where(state)));
  if (!fits.length) return '';
  let roll = rng() * fits.reduce((sum, [, , , w]) => sum + w, 0);
  for (const [cause, , , w] of fits) {
    roll -= w;
    if (roll < 0) return cause;
  }
  return fits.at(-1)[0];
}

/** An event's words for this life: its `text`, or `text(s)` when they depend on who is in it. */
export const eventText = (s, ev) => (typeof ev.text === 'function' ? ev.text(s) : ev.text);
export const eventTitle = (s, ev) => (typeof ev.title === 'function' ? ev.title(s) : ev.title);

/** Whether the parents an event speaks of (`parents`: ibu, bapa, both or any) are alive. */
export function parentsAlive(s, need) {
  if (!need) return true;
  const alive = (id) => s.family.some((p) => p.id === id && p.alive);
  if (need === 'both') return alive('ibu') && alive('bapa');
  if (need === 'any') return alive('ibu') || alive('bapa');
  return alive(need);
}

/** The last age event `e` can come in this life: its `max`, or sooner by its `until(s)` (an echo). */
const lastAge = (s, e) => Math.min(e.max, e.until?.(s) ?? Infinity);
/** Whether event `e` could happen this year: the age, the parents it speaks of, its own test. */
/** In prison, only the prison's own events (`inJail`) come. */
const eventFits = (s, e) => s.age >= e.min && s.age <= lastAge(s, e) && parentsAlive(s, e.parents)
  && (!s.jail || e.inJail) && (!e.when || e.when(s));

/**
 * A random event for this age, not one of the last few. A short window weighs more than a long
 * one (1/√years), so an event of one or two years (UASA, a school choice) is not drowned by the
 * ones that run for decades; a milestone (`sure`) is never drawn here (sureEvent).
 */
function pickEvent(s, rng) {
  // A rare event (`weight` below 1) is in the running only that share of the years.
  const fits = EVENTS.filter((e) => !e.sure && !e.takdir && !s.seen.includes(e.id) && eventFits(s, e) && (e.weight == null || rng() < e.weight));
  if (!fits.length) return null;
  const weights = fits.map((e) => 1 / Math.sqrt(Math.min(e.max, 100) - e.min + 1));
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  return fits.find((e, i) => (r -= weights[i]) < 0) ?? fits.at(-1);
}

/**
 * A milestone (`sure`) comes once in every life it fits: when it first fits, it is given a year
 * in its window (s.sure), at random but clear of the years other milestones are due (their
 * last year), and it comes that year, or the first year after that is free of another question
 * while it still fits. An echo (a `sure` event whose `when` asks for a memory, events.js) is
 * scheduled the same way, in the years its `until` leaves it. Returns the one due now, or null.
 */
function sureEvent(s, rng) {
  s.sure ??= {};
  s.marks ??= [];
  // Done: marked, or (a save from before milestones) seen lately.
  const done = (e) => s.marks.includes(`event:${e.id}`) || s.seen.includes(e.id);
  const open = EVENTS.filter((e) => e.sure && !done(e) && eventFits(s, e));
  for (const e of open) {
    if (s.sure[e.id] != null) continue;
    const taken = new Set([
      ...Object.values(s.sure),
      // The last year of a milestone still to come for this life (one it fits, age aside).
      ...EVENTS.filter((x) => x.sure && x !== e && !done(x) && s.sure[x.id] == null && lastAge(s, x) >= s.age
        && parentsAlive(s, x.parents) && (!x.when || x.when(s))).map((x) => lastAge(s, x)),
    ]);
    const years = [];
    for (let a = s.age; a <= lastAge(s, e); a++) if (!taken.has(a)) years.push(a);
    s.sure[e.id] = years.length ? pick(rng, years) : s.age;
  }
  const due = open.filter((e) => s.sure[e.id] <= s.age).sort((a, b) => lastAge(s, a) - lastAge(s, b));
  return due[0] ?? null;
}

/**
 * The diary line for a quiet year (data.js: AMBIENT). A milestone that fits comes first and is
 * written once; otherwise a line that fits the age and the life, not one of the last few.
 */
export function ambient(s, rng) {
  s.marks ??= [];
  s.ambient ??= [];
  const fits = AMBIENT.filter((a) => s.age >= a.min && s.age <= (a.max ?? Infinity)
    && !(a.once && s.marks.includes(`ambient:${a.id}`)) && (!a.when || a.when(s)));
  const milestones = fits.filter((a) => a.once);
  const fresh = fits.filter((a) => !s.ambient.includes(a.id));
  // When every line that fits was written lately, the one written longest ago.
  const oldest = () => fits.reduce((x, y) => (s.ambient.lastIndexOf(y.id) < s.ambient.lastIndexOf(x.id) ? y : x));
  const a = milestones.length ? pick(rng, milestones) : fresh.length ? pick(rng, fresh) : oldest();
  if (a.once) s.marks.push(`ambient:${a.id}`);
  s.ambient = [...s.ambient, a.id].slice(-AMBIENT_MEMORY);
  return typeof a.text === 'function' ? a.text(s) : a.text;
}

/** A question for the player: asked now, or after the one already waiting (s.queue). */
function ask(s, q) {
  if (!s.pending) s.pending = q;
  else s.queue = [...(s.queue ?? []), q];
}

/** The next question waiting, once the last is answered: an event only while it still fits. */
function askNext(s) {
  while (!s.pending && s.alive && s.queue?.length) {
    const q = s.queue.shift();
    if (q.kind !== 'event' || eventFits(s, eventById(q.id))) s.pending = q;
  }
}

/** One year on. Returns the life (changed in place). */
export function ageUp(s, rng) {
  if (!s.alive || s.pending) return s;
  s.age += 1;
  s.done = [];
  const before = s.log.length;

  yearFamily(s, rng);
  yearMoney(s);
  yearPrices(s);
  yearJail(s);
  yearSchool(s, rng);
  yearBody(s, rng);
  comingOfAge(s);
  retire(s);

  // A rule that cost the life (a gang fight: kesan.js, takdir.js).
  if (settleDoom(s)) return s;
  const cause = deathCause(s, rng);
  if (cause) return die(s, cause);

  if (s.log.length === before) addLog(s, ambient(s, rng));

  // A milestone due this year, and most years a random event too: each waits its turn behind
  // any question already asked (the SPM offer), in s.queue (choose asks the next).
  const sure = sureEvent(s, rng);
  const rolled = s.age >= 1 && rng() < 0.55 ? pickEvent(s, rng) : null;
  const fate = fateEvent(s, rng);
  for (const ev of [sure, rolled, fate].filter(Boolean)) {
    ask(s, { kind: 'event', id: ev.id });
    s.seen = [...s.seen, ev.id].slice(-SEEN_KEPT);
  }
  if (sure) {
    s.marks.push(`event:${sure.id}`);
    delete s.sure[sure.id];
  }
  return s;
}

// ---------- takdir: the futures a life grows into (takdir.js) ----------

/** The reason given while in prison. */
export const JAILED = 'Dalam penjara';
/** Some years, a step of a future that fits is asked (on top of the year's other events). */
export const FATE_CHANCE = 0.5;
/** The years between a step reached and the next. */
const FATE_GAP = 2;
/** How many past events are kept, so none comes back soon after (s.seen). */
const SEEN_KEPT = 25;
/** The tendency an heir starts with on the parent's strongest one. */
export const HEIR_PATH = 15;

/** Moves a tendency, kept 0 to 100. */
function addPath(s, key, d) {
  s.path = { ...s.path, [key]: clamp(Math.round((s.path?.[key] ?? 0) + d)) };
}

/** What a year in a post does to the tendencies: the civil service, a business, research. */
function jobPath(s, post) {
  if (!post) return;
  // A year at work leans a life a little: the steps themselves take choosing (takdir.js).
  if (post.gov) addPath(s, 'tadbir', 1);
  if (post.capital || post.company) addPath(s, 'niaga', 2);
  if (['pensyarah', 'prof', 'dev', 'jurutera'].includes(post.id)) addPath(s, 'cipta', 1);
  if (post.destiny) addPath(s, destinyById(post.destiny).track, 2);
}

/** A post outside the vacancy list (a future's, JOBS `destiny`): taken at once. */
function takePost(s, id) {
  const job = jobById(id);
  if (!job) return;
  s.job = { id, title: job.title, org: job.org, salary: job.salary, years: 0, promoted: false };
  s.retired = false;
  if (!job.crime && !(jobById(s.best)?.salary > job.salary)) s.best = id;
}

/** Step `step` of future `id` reached: its post (if it has one), and a line in the diary. */
function reachFate(s, id, step) {
  const d = destinyById(id);
  if (!d) return;
  s.fate = { ...s.fate, [id]: Math.max(step, s.fate?.[id] ?? 0) };
  s.fateWait = { ...s.fateWait, [id]: s.age + FATE_GAP };
  s.fateTries = { ...s.fateTries, [id]: 0 }; // a new step: its own tries
  addPath(s, d.track, 10);
  if (d.jobs[step - 1]) takePost(s, d.jobs[step - 1]);
  // Written after the event's own line (choose).
  s.fateNote = step === 3
    ? `*Takdir: ${d.steps[2]}.* Anda sampai ke puncak sebagai *${d.name}*.`
    : `*Takdir: ${d.steps[step - 1]}.* Langkah ${step} daripada 3 ke arah *${d.name}*.`;
}

/** Prison: the post goes, a police record, half the cash taken, and the people close hurt. */
function goJail(s, years) {
  s.job = null;
  s.record = true;
  s.jail = (s.jail ?? 0) + years;
  s.jailed = (s.jailed ?? 0) + years;
  if (s.money > 0) s.money = Math.round(s.money / 2);
  stat(s, 'happy', -15);
  s.karma = clamp(s.karma - 10);
  const p = partner(s);
  if (p) p.bond = clamp(p.bond - 25);
}

/** A year in prison, or the day out. */
function yearJail(s) {
  if (!s.jail) return;
  s.jail -= 1;
  stat(s, 'happy', -8);
  stat(s, 'health', -3);
  if (s.jail > 0) {
    addLog(s, `Setahun lagi di sebalik tirai besi. Baki hukuman: *${s.jail} tahun*.`, 'sedih');
    return;
  }
  for (const t of TRACKS) if (t.dark) addPath(s, t.id, -20);
  stat(s, 'happy', 15);
  addLog(s, '*Bebas!* Anda melangkah keluar dari pintu penjara. Udara di luar terasa lain.', 'baik');
}

/** A step of a future that fits this year, now and then (FATE_CHANCE), or null. */
function fateEvent(s, rng) {
  const waiting = new Set([s.pending?.id, ...(s.queue ?? []).map((q) => q.id)]);
  const fits = EVENTS.filter((e) => e.takdir && !waiting.has(e.id) && eventFits(s, e));
  if (!fits.length || rng() >= FATE_CHANCE) return null;
  return pick(rng, fits);
}

/** The highest step reached on a future that is (`crime`) or isn't a dark one: 0 to 3. */
function fateStep(s, crime) {
  return Math.max(0, ...DESTINIES.filter((d) => Boolean(d.crime) === crime).map((d) => s.fate?.[d.id] ?? 0));
}

/** The future this life went furthest on: { d, step } (a career before a crime at the same step), or null. */
export function topFate(s) {
  const reached = DESTINIES.filter((d) => s.fate?.[d.id]).map((d) => ({ d, step: s.fate[d.id] }));
  reached.sort((a, b) => b.step - a.step || Number(Boolean(a.d.crime)) - Number(Boolean(b.d.crime)));
  return reached[0] ?? null;
}

/** The memorial's Takdir line: the step reached, and the years in prison. '' if neither. */
export function fateLine(s) {
  const top = topFate(s);
  const where = top ? `${top.d.steps[top.step - 1]}${top.step === 3 ? ' (puncak)' : ` (langkah ${top.step}/3)`}` : '';
  const jail = s.jailed ? `dipenjara ${s.jailed} tahun` : '';
  return [where, jail].filter(Boolean).join(', ');
}

/** The title the top step of a future brings (Dato', Tan Sri), or ''. */
export function honorTitle(s) {
  const top = DESTINIES.find((d) => d.honor && s.fate?.[d.id] === 3 && !s.jailed);
  return top?.honor ?? '';
}

/** The tendencies that show (from 15), strongest first: [{ track, value, level }]. */
export function shownTracks(s) {
  return TRACKS.map((t) => ({ track: t, value: s.path?.[t.id] ?? 0 })).filter((x) => x.value >= 15)
    .sort((a, b) => b.value - a.value).map((x) => ({ ...x, level: trackLevel(x.value) }));
}

// ---------- choices ----------

/**
 * The helpers (h) every plug-in uses: the events' choices (events.js), the activities
 * (aktiviti.js) and the kesan-akibat rules (kesan.js). A new kind of change goes here once.
 */
export function helpers(s, rng) {
  return {
    stat: (k, d) => stat(s, k, d),
    // A child's spending never takes them below nothing: the family covers it.
    money: (d) => { s.money = s.age < ADULT ? Math.max(Math.min(s.money, 0), s.money + d) : s.money + d; },
    karma: (d) => { s.karma = clamp(s.karma + d); },
    chance: (p) => rng() < p,
    addPet: (species) => addPet(s, rng, species),
    preschool: (name) => Object.assign(s.edu, { stage: 'taska', school: name, preschool: name }),
    // Love: the partner (or null), their bond, meeting, marrying, parting and making up.
    partner: () => partner(s),
    bond: (d) => { const p = partner(s); if (p) p.bond = clamp(p.bond + d); },
    meet: () => meetPartner(s, rng),
    wed: (cost) => wed(s, cost),
    split: (by) => split(s, by),
    reunite: () => reunite(s),
    // Misfortune: a choice that costs the life (the event's words are written first), a house
    // damaged (its value down by `share`), a vehicle damaged the same way (one of kind `id`, if
    // given) or stolen or wrecked (gone); both give the vehicle, or null.
    fatal: (cause) => { s.doom = cause; },
    // Habits and the long run: a hidden counter, smoking, the licence, the Form 4 stream, a loan
    // for a car or a house (gives { ok, msg }), the will.
    habit: (key, d) => habit(s, key, d),
    smoke: (on) => { s.smoker = on; },
    license: () => takeLicense(s, rng, true),
    stream: (id) => { s.edu.stream = id; },
    loanBuy: (kind, id) => buyOnLoan(s, kind, id),
    will: () => { s.will = true; },
    damageVehicle: (share, id) => {
      const list = s.owned.vehicles.filter((v) => !id || v.id === id);
      const v = list.length ? list[Math.floor(rng() * list.length)] : null;
      if (v) v.value = Math.round(v.value * (1 - share));
      return v;
    },
    damageHome: (share) => { const home = s.owned.homes[0]; if (home) home.value = Math.round(home.value * (1 - share)); },
    loseVehicle: () => (s.owned.vehicles.length ? s.owned.vehicles.splice(Math.floor(rng() * s.owned.vehicles.length), 1)[0] : null),
    int: (a, b) => int(rng, a, b),
    // For KESAN and the activities too: the diary, a pick from a list, an adult's bill (the
    // family pays for a child), a pay rise (false without a job), the net worth, and health: an
    // illness found (false if already there), whether one is there, a doctor naming any that
    // only showed signs.
    log: (text, tone) => addLog(s, text, tone),
    rm: (n) => rm(n), // RM1,234
    pick: (list) => pick(rng, list),
    bill: (d) => { if (s.age >= ADULT) s.money -= d; },
    raise: (share) => {
      if (!s.job) return false;
      s.job.salary = Math.round(s.job.salary * (1 + share));
      return true;
    },
    worth: () => netWorth(s),
    diagnose: (id, why) => diagnose(s, id, why),
    has: (id) => hasCondition(s, id),
    checkUp: (where) => revealAll(s, where),
    // Debt trouble: a car or house taken back by the bank (the thing with its `sale`, or null),
    // AKPK ({ ok, msg }), a loan shark's cash, bankruptcy (how many things were sold).
    repossess: (kind, share) => repossess(s, kind, share),
    akpk: () => joinAkpk(s),
    borrowAlong: (amount) => borrowAlong(s, amount),
    bankrupt: () => goBankrupt(s),
    // A police record, which employers check (peluang.js).
    record: () => { s.record = true; },
    // Out of work (laid off, a scam abroad, walking out): the job that was lost, or null.
    loseJob: () => { const j = s.job; s.job = null; return j; },
    // A choice the life remembers (s.memories: key → the age it was made), for an event years
    // later that brings it back (events.js, "echoes"); `chance` that it ever will.
    remember: (key, chance = 1) => { if (rng() < chance) s.memories = { ...s.memories, [key]: s.age }; },
    forget: (key) => { if (s.memories) delete s.memories[key]; },
    // Takdir (takdir.js): a tendency up or down; a step of a future reached (with its post); the
    // next step of a future put off `years`; followers gained or lost; prison for `years` (the
    // post, a police record and half the cash go); a post taken outside the steps (a coach).
    path: (key, d) => addPath(s, key, d),
    fate: (id, step) => reachFate(s, id, step),
    later: (id, years) => {
      s.fateWait = { ...s.fateWait, [id]: s.age + years };
      s.fateTries = { ...s.fateTries, [id]: (s.fateTries?.[id] ?? 0) + 1 };
    },
    follow: (n) => { s.followers = Math.max(0, Math.round((s.followers ?? 0) + n)); },
    jail: (years) => goJail(s, years),
    post: (id) => takePost(s, id),
  };
}

/** What the pending question offers: [{ label, hint? }]. */
export function pendingChoices(s) {
  const p = s.pending;
  if (!p) return [];
  // A choice's label is words, or (s) => words when what it says depends on the life.
  if (p.kind === 'event') return eventById(p.id).choices.map((c) => ({ label: typeof c.label === 'function' ? c.label(s) : c.label }));
  const course = COURSES.find((c) => c.id === p.course);
  const priv = p.private && COURSES.find((c) => c.id === p.private.course);
  const out = [];
  if (course && p.rejected) {
    out.push({ id: 'rayuan', label: `Buat rayuan UPU ke ${p.campus}`, hint: `${course.name}. Tiada salahnya mencuba.` });
  } else if (course) {
    out.push({ id: 'ptptn', label: `Masuk ${p.campus} (pinjaman PTPTN)`, hint: `${course.name}, ${course.years} tahun. Elaun RM1,500 setahun.` });
    out.push({ id: 'biasiswa', label: `Mohon biasiswa ke ${p.campus}`, hint: scholarOk(s) ? 'Layak! Tiada hutang, elaun RM3,000 setahun.' : `Perlu ${SCHOLAR_A}A ke atas. Cuba nasib?` });
  }
  const pra = p.pra && COURSES.find((c) => c.id === p.pra.course);
  if (pra) {
    out.push({ id: 'pradiploma', label: `Masuk Pra-Diploma ${p.pra.campus}`, hint: `Setahun asas, kemudian ${pra.name} (${pra.years} tahun). Pinjaman PTPTN.` });
  }
  if (priv) {
    const fees = s.cls === 'T20' ? 'Yuran dibayar keluarga.' : `Pinjaman PTPTN RM${PRIVATE_LOAN.toLocaleString('en-MY')} setahun.`;
    out.push({ id: 'swasta', label: `Masuk ${p.private.campus}`, hint: `${priv.name}, ${priv.years} tahun. ${fees}` });
  }
  out.push({ id: 'kerja', label: 'Terus bekerja', hint: 'Kumpul duit awal tanpa sambung belajar.' });
  return out;
}

/** Answers the pending question with choice `i`. */
export function choose(s, i, rng) {
  const p = s.pending;
  if (!p) return s;
  s.pending = null;
  if (p.kind === 'event') {
    const ev = eventById(p.id);
    const choice = ev.choices[i] ?? ev.choices[0];
    const title = eventTitle(s, ev); // before the choice changes who is in the life
    const said = choice.do(helpers(s, rng), s);
    addLog(s, `*${title}.* ${said}`, 'peristiwa');
    if (s.fateNote) {
      addLog(s, s.fateNote, 'takdir');
      delete s.fateNote;
    }
    if (settleDoom(s)) return s;
  } else {
    const id = pendingChoices({ ...s, pending: p })[i]?.id ?? 'kerja';
    const priv = id === 'swasta';
    const campus = priv ? p.private?.campus : p.campus;
    const course = COURSES.find((c) => c.id === (priv ? p.private?.course : p.course));
    if (id === 'rayuan') {
      // On the reserve list (a near miss), an appeal has half as much again.
      if (rng() < APPEAL_SHARE * chanceOf('upu', s, course).p * (p.near ? 1.5 : 1)) {
        s.pending = { ...p, rejected: false, appealed: true };
        stat(s, 'happy', 10);
        addLog(s, `*Rayuan UPU berjaya!* ${p.campus} menawarkan tempat semula.`, 'baik');
      } else {
        s.pending = { ...p, rejected: false, appealed: true, course: null };
        stat(s, 'happy', -8);
        addLog(s, `Rayuan UPU ke ${p.campus} *ditolak*. Hancur hati, tapi hidup mesti diteruskan.`, 'sedih');
      }
      return s;
    }
    if (id === 'pradiploma' && p.pra) {
      Object.assign(s.edu, { stage: 'universiti', school: p.pra.campus, course: 'Pra-Diploma', pra: p.pra.course, year: 0, years: 1, uitm: true, private: false, scholar: false });
      addLog(s, `Anda mendaftar *Program Pra-Diploma* di *${p.pra.campus}*. Peluang kedua!`, 'baik');
    } else if (id === 'kerja' || !course) {
      s.edu.stage = 'tamat';
      addLog(s, 'Anda memilih untuk terus mencari rezeki tanpa sambung belajar.');
    } else {
      const scholar = id === 'biasiswa' && scholarOk(s);
      Object.assign(s.edu, { stage: 'universiti', school: campus, course: course.name, year: 0, years: course.years, uitm: campus.startsWith('UiTM'), private: priv, scholar });
      if (id === 'biasiswa' && !scholar) addLog(s, 'Permohonan biasiswa ditolak. Anda masuk dengan pinjaman PTPTN.');
      const how = scholar ? ' dengan *biasiswa penuh*' : priv && s.cls === 'T20' ? ', yuran dibayar keluarga' : '';
      addLog(s, `Anda mendaftar di *${campus}* untuk *${course.name}*${how}.`, 'baik');
    }
  }
  if (s.stats.health <= 0) die(s, 'Kesihatan merosot teruk.');
  askNext(s);
  return s;
}

// ---------- things to do in a year ----------

/** Does `key` once this year: false (and nothing happens) if it was already done. */
function once(s, key) {
  if (s.done.includes(key)) return false;
  s.done.push(key);
  return true;
}

const fail = (msg) => ({ ok: false, msg });
const ok = (msg) => ({ ok: true, msg });

export const studying = (s) => ['rendah', 'menengah', 'universiti'].includes(s.edu.stage);

export function study(s, rng) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  if (!studying(s)) return fail('Anda tidak sedang belajar.');
  if (!once(s, 'study')) return fail('Sudah rajin belajar tahun ini.');
  // The more one knows, the less a year of study adds: a lot from 30, next to nothing near 100.
  stat(s, 'smarts', Math.round(((100 - s.stats.smarts) / 10) * (0.5 + rng() / 2)));
  stat(s, 'happy', -2);
  addPath(s, 'tadbir', 1);
  if (s.edu.stream === 'sains') { addPath(s, 'rawat', 1); addPath(s, 'cipta', 1); }
  if (s.edu.stream === 'sastera') addPath(s, 'tulis', 2);
  addLog(s, 'Anda ulang kaji di perpustakaan sampai lewat malam.');
  return ok('Kepintaran meningkat!');
}

export function club(s, rng) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  if (!studying(s)) return fail('Anda tidak sedang belajar.');
  if (!once(s, 'club')) return fail('Sudah aktif berpersatuan tahun ini.');
  stat(s, 'happy', 6);
  stat(s, 'looks', 2);
  s.karma = clamp(s.karma + 2);
  habit(s, 'fitness', 3); // clubs and uniformed units: mostly sport and drills
  addPath(s, 'pimpin', 1);
  if (s.edu.stage === 'menengah') s.edu.koko = (s.edu.koko ?? 0) + 1; // UPU's co-curriculum merit
  addLog(s, s.edu.stage === 'universiti' ? 'Anda aktif dalam persatuan pelajar. Ramai kenalan baharu!' : 'Anda sertai kelab dan unit beruniform sekolah.');
  return ok('Kebahagiaan meningkat!');
}

/** How close a no may come to a yes and be told as a near miss (an interview, a UPU place). */
export const NEAR_MISS = 0.1;

/** Why the player can't take job `id` now, or '' if they may apply. */
export function jobBlock(s, job) {
  if (job.destiny) return 'Takdir'; // reached only by a step of its future (takdir.js)
  if (s.jail) return JAILED;
  if (s.age < ADULT) return 'Bawah 18 tahun';
  if (s.edu.stage === 'universiti' && !job.partTime) return 'Sedang belajar'; // part-time fits around classes
  if (s.retired && s.age >= 70) return 'Sudah bersara';
  if (job.degree && !s.edu.degree) return 'Perlu ijazah/diploma';
  // The civil service takes no one this close to its retirement at 60, not even a civil servant
  // moving to another post.
  if (job.gov && s.age > GOV_ENTRY_MAX) return 'Had umur lantikan';
  // A post with its own entry age (a teacher): past it no one joins, a civil servant neither.
  if (job.entryMax && s.age > job.entryMax) return 'Had umur lantikan';
  if (job.needs && !(s.job?.id === job.needs && s.job.years >= 5)) return `Perlu 5 tahun sebagai ${jobById(job.needs).title}`;
  return '';
}

export function applyJob(s, id, rng) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  const job = jobById(id);
  if (!job || s.job?.id === id) return fail('');
  const block = jobBlock(s, job);
  if (block) return fail(block);
  if (!once(s, `apply:${id}`)) return fail('Sudah memohon jawatan ini tahun ini.');
  // The interview: a chance from the whole record (peluang.js), never certain either way.
  const { p, why } = chanceOf('kerja', s, job);
  const roll = rng();
  if (roll >= p) {
    // A near miss (within NEAR_MISS of a yes): the first on the reserve list, so close.
    if (!job.capital && roll < p + NEAR_MISS) {
      addLog(s, `Hampir! Anda *calon simpanan pertama* untuk *${job.title}*, tetapi calon pilihan menerima tawaran itu.`);
      return fail('Hampir dapat! Calon simpanan pertama.');
    }
    const reason = why || (s.stats.smarts < job.minSmarts ? 'calon lain lebih berkelayakan' : 'jawatan itu diberikan kepada calon lain');
    addLog(s, job.capital ? `Rancangan *${job.title}* tidak menjadi: ${reason}.` : `Anda gagal dalam temu duga *${job.title}*: ${reason}.`);
    return fail(job.capital ? 'Belum berjaya' : 'Gagal temu duga');
  }
  const bonus = job.org === 'UiTM' && s.edu.uitm ? 300 : 0;
  s.job = { id, title: job.title, org: job.org, salary: job.salary + bonus, years: 0, promoted: false };
  s.retired = false;
  s.best = s.best && jobById(s.best)?.salary > job.salary ? s.best : id;
  addLog(s, `*Tahniah!* Anda diterima bekerja sebagai *${job.title}* (${job.org}), gaji *${rm(s.job.salary)}* sebulan.`, 'baik');
  return ok(`Diterima: ${job.title}!`);
}

export function workHard(s, rng) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  if (!s.job) return fail('Anda belum bekerja.');
  if (!once(s, 'work')) return fail('Sudah bekerja keras tahun ini.');
  stat(s, 'happy', -3);
  stat(s, 'smarts', 1);
  const need = jobById(s.job.id).minSmarts + 8;
  if (!s.job.promoted && !jobById(s.job.id).partTime && !jobById(s.job.id).destiny && s.job.years >= 3 && s.stats.smarts >= need && rng() < 0.4) {
    s.job.promoted = true;
    s.job.title = `${s.job.title} Kanan`;
    s.job.salary = Math.round(s.job.salary * 1.2);
    addLog(s, `Anda dinaikkan pangkat ke *${s.job.title}*! Gaji kini *${rm(s.job.salary)}*.`, 'baik');
    return ok('Naik pangkat!');
  }
  if (rng() < 0.35) {
    const bonus = Math.round(s.job.salary * 0.5);
    s.money += bonus;
    addLog(s, `Prestasi cemerlang membawa bonus *${rm(bonus)}*.`, 'wang');
    return ok(`Bonus ${rm(bonus)}!`);
  }
  addLog(s, 'Anda bertungkus-lumus siapkan kerja. Bos berpuas hati.');
  return ok('Prestasi meningkat!');
}

export function resign(s) {
  if (!s.job) return fail('');
  addLog(s, `Anda meletak jawatan sebagai *${s.job.title}*.`);
  s.job = null;
  return ok('Anda meletak jawatan.');
}

export function saveAsb(s) {
  if (s.age < ADULT) return fail('Perlu berumur 18 tahun.');
  if (s.money < 1000) return fail('Baki tidak cukup (RM1,000).');
  s.money -= 1000;
  s.asb += 1000;
  habit(s, 'saving', 4);
  addLog(s, 'Anda simpan *RM 1,000* dalam ASB.', 'wang');
  return ok('+RM1,000 ASB');
}

export function takeAsb(s) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  if (s.asb <= 0) return fail('');
  s.money += s.asb;
  habit(s, 'saving', -10);
  addLog(s, `Anda keluarkan semua simpanan ASB, *${rm(s.asb)}*.`, 'wang');
  s.asb = 0;
  return ok('ASB dikeluarkan');
}

// ---------- debt trouble: repossession, AKPK, Ah Long, bankruptcy ----------

/** What is owed without a car or a house behind it: the overdraft and a loan shark. */
export const unsecuredDebt = (s) => Math.max(0, -s.money) + (s.along?.owed ?? 0);

/**
 * The bank takes back a car or a house bought on its loan and sells it (`share` of its value):
 * the sale pays the loan first, the rest comes back. The thing, or null.
 */
function repossess(s, kind, share) {
  const list = kind === 'vehicle' ? s.owned.vehicles : s.owned.homes;
  const i = list.findIndex((x) => x.loan);
  if (i < 0) return null;
  const [thing] = list.splice(i, 1);
  const sale = Math.round(thing.value * share);
  const settle = Math.min(s.loan, sale);
  s.loanPay = s.loan > settle ? Math.round((s.loanPay * (s.loan - settle)) / s.loan) : 0;
  s.loan -= settle;
  s.money += sale - settle;
  if (!s.loan) s.arrears = 0;
  return { ...thing, sale };
}

/** Joins AKPK: the overdraft becomes a plan paid over the years, with no new loans meanwhile. */
function joinAkpk(s) {
  if (s.akpk || s.bankrupt) return fail('');
  const owed = Math.max(0, -s.money);
  s.money = Math.max(0, s.money);
  s.akpk = { owed, years: owed ? DEBT.akpkYears : 3 };
  return ok(owed ? `Pelan AKPK: ${rm(owed)} dalam ${DEBT.akpkYears} tahun` : 'Pelan AKPK bermula');
}

/** Borrows from a loan shark: cash now, twice as much owed within the year. */
function borrowAlong(s, amount) {
  s.money += amount;
  s.along = { owed: (s.along?.owed ?? 0) + Math.round(amount * DEBT.alongRate) };
}

/**
 * Declared bankrupt: the Official Assignee takes what there is (the houses and cars sold at
 * auction, the ASB) for the creditors, the debts behind them are settled, and the overdraft
 * becomes the bankruptcy's. Three years without loans, property or travel abroad, a share of
 * the pay to the Insolvency Department, then the discharge (kesan.js).
 */
function goBankrupt(s) {
  const sold = [...s.owned.vehicles.map((v) => v.value * DEBT.carSale), ...s.owned.homes.map((x) => x.value * DEBT.homeSale)];
  s.owned.vehicles = [];
  s.owned.homes = [];
  s.asb = 0;
  Object.assign(s, { money: 0, loan: 0, loanPay: 0, arrears: 0, akpk: null, blacklist: true, bankrupt: { since: s.age } });
  return sold.length;
}

/** Pays the loan shark back in full, if the money is there. */
export function payAlong(s) {
  if (!s.along) return fail('');
  if (s.money < s.along.owed) return fail(`Perlu ${rm(s.along.owed)}.`);
  s.money -= s.along.owed;
  addLog(s, `Anda langsaikan hutang Ah Long, *${rm(s.along.owed)}*. Tiada lagi ugutan.`, 'wang');
  s.along = null;
  stat(s, 'happy', 10);
  return ok('Hutang Ah Long langsai');
}

export function payDebt(s) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  if (s.debt <= 0) return fail('');
  const pay = Math.min(1000, s.debt);
  if (s.money < pay) return fail('Baki tidak cukup.');
  s.money -= pay;
  s.debt -= pay;
  s.karma = clamp(s.karma + 2);
  habit(s, 'debt', -3);
  addLog(s, `Anda bayar balik PTPTN *${rm(pay)}*. Baki hutang ${rm(s.debt)}.`, 'wang');
  return ok(s.debt ? 'Bayaran diterima' : 'Hutang PTPTN selesai!');
}

/** Why nothing can be done now: the life is over, a question waits, or prison. '' if free. */
export const busyBlock = (s) => (!s.alive ? 'Hidup ini sudah berakhir' : s.pending ? 'Jawab soalan dahulu' : s.jail ? JAILED : '');

/**
 * Why a car or a house can't be bought now, or '': `how` is 'cash' or 'loan' (10% down, the
 * bank's or LPPSA). The one rule for the engine and the shop's buttons.
 */
export function buyBlock(s, kind, id, how = 'cash') {
  const item = kind === 'vehicle' ? vehicleById(id) : homeById(id);
  if (!item) return 'Tidak tersedia';
  const busy = busyBlock(s);
  if (busy) return busy;
  if (s.age < ADULT) return 'Perlu berumur 18 tahun';
  if (kind === 'vehicle' && !s.license) return 'Perlu lesen memandu';
  const price = priceOf(s, item);
  if (how === 'cash') {
    if (kind === 'home' && s.bankrupt) return 'Muflis: tidak boleh membeli hartanah';
    return s.money < price ? 'Wang tidak cukup untuk beli tunai' : '';
  }
  if (!s.job) return 'Bank perlukan slip gaji';
  if (s.bankrupt) return 'Muflis: tidak boleh meminjam';
  if (s.akpk) return 'Dalam program AKPK: tiada pinjaman baharu';
  if (s.blacklist) return 'Ditolak: nama dalam CTOS/CCRIS';
  const down = Math.round(price * 0.1);
  return s.money < down ? `Perlu deposit ${rm(down)}` : '';
}

export function buy(s, kind, id) {
  const item = kind === 'vehicle' ? vehicleById(id) : homeById(id);
  if (!item) return fail('');
  const block = buyBlock(s, kind, id, 'cash');
  if (block) return fail(`${block}.`);
  const price = priceOf(s, item);
  s.money -= price;
  const list = kind === 'vehicle' ? s.owned.vehicles : s.owned.homes;
  list.push({ id: item.id, name: item.name, value: price, upkeep: item.upkeep });
  stat(s, 'happy', item.happy);
  if (item.looks) stat(s, 'looks', item.looks);
  addLog(s, `Anda membeli *${item.name}* secara tunai, *${rm(price)}*.`, 'baik');
  return ok(`Milik anda: ${item.name}!`);
}

/** What selling an owned thing brings in. */
export const saleValue = (thing) => thing.value;

export function sell(s, kind, i) {
  const list = kind === 'vehicle' ? s.owned.vehicles : s.owned.homes;
  const thing = list[i];
  if (!thing) return fail('');
  const busy = busyBlock(s);
  if (busy) return fail(`${busy}.`);
  list.splice(i, 1);
  s.money += thing.value;
  // A thing bought on a loan pays the bank first, out of the price it sold for.
  const settle = thing.loan && s.loan > 0 ? Math.min(s.loan, thing.value) : 0;
  if (settle) {
    s.loanPay = s.loan > settle ? Math.round((s.loanPay * (s.loan - settle)) / s.loan) : 0;
    s.loan -= settle;
    s.money -= settle;
  }
  addLog(s, `Anda menjual ${thing.name} pada harga *${rm(thing.value)}*.${settle ? ` ${rm(settle)} melunaskan pinjaman ${s.loan ? 'sebahagiannya' : 'sepenuhnya'}.` : ''}`, 'wang');
  return ok(settle ? `Dijual ${rm(thing.value)}; ${rm(settle)} ke bank` : `Dijual ${rm(thing.value)}`);
}

// ---------- family ----------

export const partner = (s) => s.family.find((p) => p.id === 'pasangan' && p.alive) ?? null;
export const children = (s) => s.family.filter((p) => p.role.startsWith('Anak'));

/** A divorce's court and lawyer's fees. */
export const DIVORCE_COST = 3000;
/** A partner whose bond is below LEAVE_BOND leaves with LEAVE_CHANCE a year. */
export const LEAVE_BOND = 20;
const LEAVE_CHANCE = 0.35;

/** Someone new to love, always of the player's own ethnicity. Gives the partner. */
export function meetPartner(s, rng) {
  // A partner who died keeps their place in the family, under an id of their own.
  for (const x of s.family) if (x.id === 'pasangan') x.id = `p${s.nextId++}`;
  const eth = s.eth;
  const male = s.gender === 'P';
  s.family.push({
    id: 'pasangan', role: 'Kekasih', name: adultName(rng, eth, male), gender: male ? 'L' : 'P', eth,
    age: Math.max(ADULT, s.age + int(rng, -3, 4)), alive: true, bond: int(rng, 70, 90),
    job: pick(rng, PARTNER_JOBS), married: false, since: s.age, look: newLook(rng, eth, male),
  });
  stat(s, 'happy', 10);
  return partner(s);
}

export function findPartner(s, rng) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  if (s.jail) return fail(`${JAILED}.`);
  if (s.age < ADULT) return fail('Perlu berumur 18 tahun.');
  if (partner(s)) return fail('');
  if (!once(s, 'jodoh')) return fail('Sudah mencari jodoh tahun ini.');
  // Who says yes depends on what they see (peluang.js): looks, work, money, health, name.
  const { p: chance, why } = chanceOf('jodoh', s);
  if (rng() >= chance) {
    stat(s, 'happy', -3);
    addLog(s, `Anda cuba berkenalan, tapi tiada yang sudi tahun ini${why ? `: ${why}` : '.'}`);
    return fail('Belum ada jodoh');
  }
  const p = meetPartner(s, rng);
  addLog(s, `Anda berkenalan dengan *${p.name}*, seorang ${p.job}, dan mula bercinta!`, 'baik');
  return ok('Berjumpa jodoh!');
}

/** Whether a marriage goes by Islamic law: when either of the two is Melayu. */
const muslimMarriage = (s, p) => s.eth === 'melayu' || (p.eth ?? s.eth) === 'melayu';

/** Marries the partner at a wedding that costs `cost`. Gives the words for the diary. */
function wed(s, cost) {
  const p = partner(s);
  s.money -= cost;
  Object.assign(p, { married: true, role: s.gender === 'L' ? 'Isteri' : 'Suami', bond: 100 });
  stat(s, 'happy', 20);
  return muslimMarriage(s, p)
    ? `*Selamat pengantin baharu!* Anda dan ${p.name} diijabkabulkan.`
    : `*Selamat pengantin baharu!* Perkahwinan anda dan ${p.name} didaftarkan di Jabatan Pendaftaran Negara.`;
}

/**
 * Proposes (meminang), then weds at RM8,000. The partner and the family answer by chance
 * (peluang.js: the bond, how long together, work, money, name); a no hurts, and the next try is
 * next year.
 */
/** A simple wedding when a proposal is accepted (the Keluarga tab's button). */
export const WEDDING_COST = 8000;
export function marry(s, rng) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  const p = partner(s);
  if (!p || p.married) return fail('');
  if (s.jail) return fail(`${JAILED}.`);
  if (s.money < WEDDING_COST) return fail(`Perlu ${rm(WEDDING_COST)} untuk majlis kahwin.`);
  // A man meminang (proposes, his family to hers); a woman ajak kahwin (asks him to marry her).
  const man = s.gender === 'L';
  if (!once(s, 'pinang')) return fail(man ? 'Sudah meminang tahun ini.' : 'Sudah mengajak kahwin tahun ini.');
  const { p: chance, why } = chanceOf('kahwin', s, p);
  if (rng() >= chance) {
    p.bond = clamp(p.bond - 10);
    stat(s, 'happy', -8);
    addLog(s, `${man ? 'Pinangan anda kepada' : 'Ajakan anda untuk berkahwin dengan'} ${p.name} *ditolak*${why ? `: ${why}` : '. Belum sampai jodoh.'}`, 'sedih');
    return fail(man ? 'Pinangan ditolak' : 'Ajakan ditolak');
  }
  addLog(s, `${wed(s, WEDDING_COST)} Majlisnya meriah.`, 'baik');
  return ok('Selamat pengantin baharu!');
}

/**
 * Ends it with the partner, `by` the player ('anda') or the partner ('dia'). They become the ex,
 * who may come back one day. A divorce costs DIVORCE_COST in the Mahkamah Syariah (a Muslim
 * marriage) or the civil court. Gives the words for the diary.
 */
function split(s, by) {
  const p = partner(s);
  s.family = s.family.filter((x) => x !== p);
  s.ex = { name: p.name, gender: p.gender, eth: p.eth, job: p.job, look: p.look, gap: p.age - s.age, married: p.married };
  stat(s, 'happy', p.married ? -20 : -12);
  if (!p.married) return by === 'dia' ? `${p.name} *memutuskan hubungan* dengan anda.` : `Anda *putus* dengan ${p.name}.`;
  s.money -= DIVORCE_COST;
  s.divorces = (s.divorces ?? 0) + 1;
  const court = muslimMarriage(s, p) ? 'Mahkamah Syariah' : 'mahkamah sivil';
  const fees = `Kos guaman *RM${DIVORCE_COST.toLocaleString('en-MY')}*.`;
  return by === 'dia'
    ? `${p.name} memfailkan perceraian di ${court}. Anda *bercerai*. ${fees}`
    : `Anda dan ${p.name} *bercerai* di ${court}. ${fees}`;
}

/** The ex comes back as a partner, the love a little bruised. */
function reunite(s) {
  const x = s.ex;
  s.ex = null;
  for (const o of s.family) if (o.id === 'pasangan') o.id = `p${s.nextId++}`;
  s.family.push({
    id: 'pasangan', role: 'Kekasih', name: x.name, gender: x.gender, eth: x.eth, age: Math.max(ADULT, s.age + x.gap),
    alive: true, bond: 60, job: x.job, married: false, since: s.age, look: x.look,
  });
  stat(s, 'happy', 8);
  return partner(s);
}

export function breakUp(s) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  const p = partner(s);
  if (!p) return fail('');
  addLog(s, split(s, 'anda'), 'sedih');
  return ok(p.married ? 'Bercerai' : 'Putus cinta');
}

/**
 * Children. About one couple in seven (INFERTILE) can never conceive on their own; the rest
 * conceive in a year of trying with a chance that falls with the mother's age (`conceiveChance`).
 * After DIAGNOSE_TRIES years without a child, the doctor finds out why: then IVF (IVF_COST, a
 * smaller chance, worse with age) or adopting through the Jabatan Kebajikan Masyarakat.
 */
export const INFERTILE = 0.15;
export const DIAGNOSE_TRIES = 3;
export const IVF_COST = 20000; // the base: ivfCost(s) is today's price
export const ivfCost = (s) => priced(s, IVF_COST);
export const ADOPT_COST = 2000;
/** A birth is paid when the baby comes (trying is free): a private hospital for a family with
 * the cash to spare (three times its price), a government one otherwise, even in debt. */
export const BIRTH = { kerajaan: 500, swasta: 6000 };

/**
 * Prices go up as the years pass: by PRICE_RISE.by every PRICE_RISE.every years, from 18 (or from
 * the age an heir is taken up, as the pay starts afresh too), for the activities and a birth. A
 * salary keeps up through its own yearly raise. `priced` gives today's price, to RM10.
 */
export const PRICE_RISE = { every: 5, by: 0.1 };
export const priceSteps = (s) => Math.floor(Math.max(0, s.age - (s.priceFrom ?? ADULT)) / PRICE_RISE.every);
export const priced = (s, base) => Math.round((base * (1 + PRICE_RISE.by) ** priceSteps(s)) / 10) * 10;

/** The diary says so in the year prices go up. */
function yearPrices(s) {
  const n = s.age - (s.priceFrom ?? ADULT);
  if (n <= 0 || n % PRICE_RISE.every) return;
  const pct = Math.round(((1 + PRICE_RISE.by) ** priceSteps(s) - 1) * 100);
  addLog(s, `Kos sara hidup meningkat. Harga aktiviti, kenderaan, rumah, kos bersalin dan IVF naik *${Math.round(PRICE_RISE.by * 100)}%*, kini ${pct}% lebih tinggi berbanding ketika anda mula berdikari.`);
}
export const birthAt = (s) => (s.money >= priced(s, BIRTH.swasta) * 3 ? 'swasta' : 'kerajaan');
function payBirth(s) {
  const where = birthAt(s);
  const bill = priced(s, BIRTH[where]);
  s.money -= bill;
  return ` Kos bersalin di hospital ${where} *${rm(bill)}*.`;
}

/** The chance a fertile couple conceives in a year of trying, by the mother's age. */
export const conceiveChance = (mother) => (mother < 30 ? 0.7 : mother < 35 ? 0.6 : mother < 40 ? 0.45 : mother <= 45 ? 0.25 : 0);
/** IVF's chance by the mother's age. */
export const ivfChance = (mother) => (mother < 35 ? 0.4 : mother < 40 ? 0.25 : mother <= 45 ? 0.1 : 0);
const motherAge = (s, p) => (s.gender === 'P' ? s.age : p.age);
/** A child under a year old in the family: no new child (born, IVF or adopted) until it turns one. */
export const hasInfant = (s) => children(s).some((c) => c.alive && c.age < 1);
export const INFANT_WAIT = 'Bayi masih kecil. Tunggu sehingga dia berusia setahun.';

/** A new child in the family: born (age 0) or adopted (a small child, named for the new father). */
function addChild(s, rng, p, age = 0, adopted = false) {
  const male = rng() < 0.5;
  // An adopted Muslim child takes "bin/binti Abdullah"; otherwise the father's name or surname.
  const father = adopted && s.eth === 'melayu' ? 'Abdullah' : s.gender === 'L' ? s.name : p.name;
  // Not a name already in the family: parents, grandparents, brothers and sisters, nephews and nieces.
  const taken = [s.name, p?.name, ...s.family.map((x) => x.name), ...s.family.flatMap((x) => x.kids ?? []).map((k) => k.name)];
  const given = pickGiven(rng, s.eth, male, father, taken);
  const child = {
    id: `p${s.nextId++}`, role: male ? 'Anak lelaki' : 'Anak perempuan', name: childName(s.eth, given, male, father),
    gender: male ? 'L' : 'P', age, alive: true, bond: age ? 80 : 100, job: '', look: newLook(rng, s.eth, male),
  };
  s.family.push(child);
  return child;
}

/** A year without a child: after DIAGNOSE_TRIES of them, the doctor says why. */
function noChildYet(s, p) {
  p.tries = (p.tries ?? 0) + 1;
  if (p.tries >= DIAGNOSE_TRIES && !p.diagnosed) {
    p.diagnosed = true;
    stat(s, 'happy', -10);
    addLog(s, p.fertile === false
      ? 'Doktor sahkan anda dan pasangan *sukar mendapat zuriat secara semula jadi*. Masih ada jalan: IVF atau anak angkat.'
      : 'Doktor kata tiada masalah kesihatan, cuma belum ada rezeki. Ada juga pasangan yang cuba IVF atau mengambil anak angkat.', 'sedih');
  }
}

export function haveBaby(s, rng) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  const p = partner(s);
  if (!p?.married) return fail('');
  if (s.jail) return fail(`${JAILED}.`);
  const mother = motherAge(s, p);
  if (mother > 45) return fail('Faktor usia menyukarkan kehamilan.');
  if (!once(s, 'anak')) return fail('Sudah merancang tahun ini.');
  if (hasInfant(s)) return fail(INFANT_WAIT);
  p.fertile ??=rng() >= INFERTILE; // found out only by trying
  if (!p.fertile || rng() >= conceiveChance(mother)) {
    addLog(s, 'Anda dan pasangan berharap dapat cahaya mata. Belum ada rezeki tahun ini.');
    noChildYet(s, p);
    return fail('Belum ada rezeki tahun ini.');
  }
  const child = addChild(s, rng, p);
  p.tries = 0;
  stat(s, 'happy', 18);
  const bill = payBirth(s);
  addLog(s, `*Tahniah!* Anda dikurniakan ${child.gender === 'L' ? 'anak lelaki' : 'anak perempuan'}, *${child.name}*.${bill}`, 'baik');
  return ok(`Cahaya mata: ${child.name}!`);
}

/** IVF: costly, once a year (in place of trying), with a chance that falls with age. */
export function tryIvf(s, rng) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  const p = partner(s);
  if (!p?.married || !p.diagnosed) return fail('');
  const mother = motherAge(s, p);
  if (mother > 45) return fail('Faktor usia menyukarkan kehamilan.');
  const fee = ivfCost(s);
  if (s.money < fee) return fail(`Perlu ${rm(fee)}.`);
  if (!once(s, 'anak')) return fail('Sudah merancang tahun ini.');
  if (hasInfant(s)) return fail(INFANT_WAIT);
  s.money -= fee;
  if (rng() >= ivfChance(mother)) {
    stat(s, 'happy', -8);
    addLog(s, `Rawatan IVF *${rm(fee)}* belum berjaya kali ini. Doktor kata boleh cuba lagi.`, 'sedih');
    return fail('IVF belum berjaya.');
  }
  const child = addChild(s, rng, p);
  stat(s, 'happy', 22);
  const bill = payBirth(s);
  addLog(s, `*Rawatan IVF berjaya!* Selepas penantian panjang, anda dikurniakan ${child.gender === 'L' ? 'anak lelaki' : 'anak perempuan'}, *${child.name}*.${bill}`, 'baik');
  return ok('IVF berjaya!');
}

/** Adopting a small child through the Jabatan Kebajikan Masyarakat, once a year. */
export function adopt(s, rng) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  const p = partner(s);
  if (!p?.married || !p.diagnosed) return fail('');
  if (s.age > 60) return fail('Had umur untuk mengambil anak angkat.');
  if (s.money < ADOPT_COST) return fail(`Perlu ${rm(ADOPT_COST)}.`);
  if (!once(s, 'angkat')) return fail('Permohonan sedang diproses.');
  if (hasInfant(s)) return fail(INFANT_WAIT);
  s.money -= ADOPT_COST;
  if (rng() < 0.4) {
    addLog(s, 'Anda memohon anak angkat di Jabatan Kebajikan Masyarakat. Permohonan masih dalam senarai menunggu.');
    return fail('Masih menunggu giliran.');
  }
  const child = addChild(s, rng, p, int(rng, 0, 3), true);
  stat(s, 'happy', 18);
  addLog(s, `Melalui Jabatan Kebajikan Masyarakat, anda menyambut *${child.name}* (${child.age ? `${child.age} tahun` : 'bayi'}) sebagai anak angkat. Rumah terasa lengkap.`, 'baik');
  return ok('Anak angkat!');
}

export function spendTime(s, id, rng) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  const p = s.family.find((x) => x.id === id && x.alive);
  if (!p) return fail('');
  if (!once(s, `masa:${id}`)) return fail(`Sudah luang masa dengan ${givenName(p.name)} tahun ini.`);
  p.bond = clamp(p.bond + int(rng, 6, 12));
  stat(s, 'happy', 4);
  addLog(s, timeText(s, p));
  return ok(isPet(p) ? `${p.name} gembira!` : `Hubungan dengan ${givenName(p.name)} lebih erat`);
}

/** What spending time together looks like, for the player's age: a baby is carried and played
 * with, a small child plays; only an older child or an adult takes someone out. */
function timeText(s, p) {
  const name = isPet(p) ? p.name : givenName(p.name);
  const cat = p.species === 'kucing';
  if (s.age < 2) {
    if (isPet(p)) return cat ? `${name} tidur bergulung di sebelah anda.` : `${name} duduk setia di tepi katil bayi anda.`;
    return `${name} dukung anda dan main cak-cak. Anda ketawa mengekek.`;
  }
  if (s.age < 6) {
    if (isPet(p)) return cat ? `Anda kejar ${name} keliling rumah. Dia lari bersembunyi bawah kerusi.` : `Anda main baling bola dengan ${name} di halaman rumah.`;
    if (p.id === 'bapa' || p.id === 'ibu') return `${name} bawa anda ke taman permainan. Anda main buaian sampai petang.`;
    return `Anda bermain pondok-pondok dengan ${name}.`;
  }
  if (isPet(p)) return cat ? `Anda bermain dengan ${name}. Dia berdengkur atas riba anda.` : `Anda bawa ${name} berjalan-jalan di taman. Ekornya tak berhenti bergoyang.`;
  if (s.age < 13 && !p.role.startsWith('Anak')) return `Anda dan ${name} main dam haji dan berbual panjang.`;
  const what = p.role.startsWith('Anak')
    ? (p.age < 13 ? 'ke taman permainan dan belanja aiskrim' : 'makan di luar dan berbual panjang')
    : p.id === 'pasangan' ? 'makan malam berdua di kedai mamak' : 'minum petang dan berbual panjang';
  return `Anda bawa ${name} ${what}.`;
}

export function giveMoney(s, id) {
  if (busyBlock(s)) return fail(`${busyBlock(s)}.`); // dead, a question waiting, or prison
  const p = s.family.find((x) => x.id === id && x.alive);
  if (!p) return fail('');
  if (s.age < ADULT) return fail('Perlu berumur 18 tahun.');
  if (s.money < 200) return fail('Baki tidak cukup (RM200).');
  if (!once(s, `beri:${id}`)) return fail('Sudah beri duit tahun ini.');
  s.money -= 200;
  p.bond = clamp(p.bond + 10);
  s.karma = clamp(s.karma + 5);
  stat(s, 'happy', 6);
  addLog(s, `Anda hulur RM200 kepada ${givenName(p.name)}. Sejuk hati dibuatnya.`, 'wang');
  return ok('Hubungan bertambah erat');
}

// ---------- activities ----------

/** The activities: `cost` RM, from `min` years old, and what each does. */
/** The name and hint an activity shows this life (a Melayu goes to the mosque). */
export const activityText = (s, a) => (s.eth === 'melayu' && a.melayu ? a.melayu : a);
/** The activities this life may see: 4D isn't for a Muslim. */
export const activitiesFor = (s) => ACTIVITIES.filter((a) => !a.hide?.(s));
/** What an activity costs the player: nothing under 18, as the family pays. */
export const activityCost = (s, a) => (s.age < ADULT ? 0 : priced(s, a.cost));
/** What a family can spend on a child's activities in a year, by class (the price, base). */
export const KIDS_BUDGET = { B40: 2500, M40: 6000, T20: 15000 };
/** What is left of it this year. */
export const kidsLeft = (s) => (KIDS_BUDGET[s.cls] ?? KIDS_BUDGET.M40) - (s.kidSpent?.age === s.age ? s.kidSpent.rm : 0);
/** Why an activity is out of reach at this age or without a thing it needs, or ''. */
export function activityBlock(s, a) {
  const busy = busyBlock(s);
  if (busy) return busy;
  if (s.age < a.min) return `Umur ${a.min}+`;
  if (a.max && s.age > a.max) return `Hingga ${a.max} tahun`;
  if (s.age < ADULT && a.cost > kidsLeft(s)) return kidsLeft(s) > 0 ? `Bajet keluarga: baki ${rm(kidsLeft(s))}` : 'Bajet keluarga habis';
  return a.need?.(s) ?? '';
}

export function activity(s, id, rng) {
  const a = activitiesFor(s).find((x) => x.id === id);
  if (!a) return fail('');
  const block = activityBlock(s, a);
  if (block) return fail(`${block}.`);
  const cost = activityCost(s, a);
  if (s.money < cost) return fail(`Perlu ${rm(cost)}.`);
  if (!once(s, `aktiviti:${id}`)) return fail('Sudah dibuat tahun ini.');
  s.money -= cost;
  if (s.age < ADULT && a.cost) s.kidSpent = { age: s.age, rm: (s.kidSpent?.age === s.age ? s.kidSpent.rm : 0) + a.cost };
  s.tally = { ...s.tally, [id]: (s.tally?.[id] ?? 0) + 1 };
  for (const [key, d] of a.path ?? []) addPath(s, key, d); // the tendencies it builds (takdir.js)
  const msg = a.run(helpers(s, rng), s);
  settleDoom(s);
  // No word on what it did: the player reads the diary and the stats.
  return ok(msg ?? `${activityText(s, a).name}: selesai`);
}

// ---------- death and the next generation ----------

/** Everything owned, less the debt. */
export function netWorth(s) {
  return s.money + s.asb + s.kwsp - s.debt - (s.loan ?? 0) - (s.akpk?.owed ?? 0) - (s.along?.owed ?? 0)
    + s.owned.vehicles.reduce((t, v) => t + v.value, 0)
    + s.owned.homes.reduce((t, h) => t + h.value, 0);
}

/**
 * What the heirs share: the net worth less the funeral and the estate's administration: 2% with
 * a wasiat or hibah, 10% without (a frozen estate, years in court or by faraid alone).
 */
export const estate = (s) => Math.max(0, Math.round(netWorth(s) * (s.will ? 0.98 : 0.9)));

/** A life a rule, an event or an activity cost this year (h.fatal) ends now: true if it did. */
function settleDoom(s) {
  if (!s.doom) return false;
  const cause = s.doom;
  delete s.doom;
  die(s, cause);
  return true;
}

export function die(s, cause) {
  s.alive = false;
  s.cause = cause;
  s.pending = null;
  addLog(s, `*${s.name}* meninggal dunia pada usia *${s.age} tahun*. ${cause}`, 'sedih');
  return s;
}

/** The children who can carry the family on. */
export const heirs = (s) => children(s).filter((c) => c.alive);

/**
 * How a life is remembered (the memorial's "Dikenang sebagai"), in one short phrase: a future
 * reached (takdir.js) says it all; else who they were (a job, a pension, studies, a child's
 * years) and the strongest mark of how they lived (LEGACY_TRAITS: what they did year after year
 * in Aktiviti, their habits, family, pets, wealth); else who they were and, for a grown-up, what
 * others felt (karma). The same life always reads the same.
 */
export function legacyWord(s) {
  const top = LEGACY_TRAITS.map((t) => ({ t, n: t.score(s) })).filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)[0]?.t;
  const who = legacyWho(s);
  if (top?.id.startsWith('takdir-')) return capital(top.words(s));
  if (top) return `${who}, ${top.words(s)}`;
  return s.age < 18 ? who : `${who} ${legacyKarma(s.karma)}`;
}

const capital = (w) => w.charAt(0).toUpperCase() + w.slice(1);

function legacyWho(s) {
  const title = s.job?.title ?? jobById(s.best)?.title;
  if (s.age < 13) return 'Anak kecil yang pergi terlalu awal';
  if (s.age < 18) return 'Remaja yang belum sempat dewasa';
  if (studying(s) && s.edu.course) return `Pelajar ${s.edu.course}`;
  if (s.jail) return 'Banduan';
  if (s.jailed && !s.job) return 'Bekas banduan';
  if (s.retired && title) return `Pesara ${title}`;
  if (title) return title;
  if (s.edu.degree && s.edu.course) return `Graduan ${s.edu.course}`;
  return `Anak jati ${s.state}`;
}

function legacyKarma(k) {
  if (k >= 80) return 'yang disenangi semua';
  if (k >= 60) return 'yang dihormati';
  if (k >= 40) return 'yang jujur';
  if (k >= 20) return 'yang ada silapnya';
  return 'yang ramai tak suka';
}

const did = (s, ...ids) => ids.reduce((t, id) => t + (s.tally?.[id] ?? 0), 0);
const SPORT = ['gim', 'futsal', 'berenang', 'badminton', 'zumba', 'silat', 'basikal'];
const CARE = ['klinik', 'tidur', 'urut', 'gigi', 'yoga', 'buah-sayur', 'air-kosong'];
const parentWord = (s) => (s.gender === 'P' ? 'ibu' : 'bapa');

/**
 * The marks a lifestyle leaves: `score(s)` (0 when it doesn't fit; the two highest are told)
 * and `words(s)`. Activities count the years they were done (s.tally); habits their level.
 * A new mark is one more entry.
 */
export const LEGACY_TRAITS = [
  { id: 'sukan', score: (s) => (did(s, ...SPORT) >= 5 ? did(s, ...SPORT) : s.habits.fitness >= 75 ? 6 : 0), words: (s) => (s.age >= 70 ? 'kuat bersukan hingga ke tua' : 'kaki bersukan') },
  { id: 'alam', score: (s) => (did(s, 'mendaki') >= 4 ? did(s, 'mendaki') + 1 : 0), words: () => 'pencinta alam yang rajin mendaki' },
  { id: 'ibadat', score: (s) => (did(s, 'ibadat') >= 5 ? did(s, 'ibadat') + 1 : 0), words: (s) => (s.eth === 'melayu' ? 'kuat beribadat, tak lekang dari masjid' : 'taat beribadah') },
  { id: 'pemurah', score: (s) => (did(s, 'sedekah', 'sukarelawan', 'gotong-royong') >= 4 ? did(s, 'sedekah', 'sukarelawan', 'gotong-royong') + 1 : 0), words: () => 'pemurah, ringan tangan membantu' },
  { id: 'buku', score: (s) => (did(s, 'baca', 'kursus', 'bahasa', 'catur') >= 5 ? did(s, 'baca', 'kursus', 'bahasa', 'catur') : 0), words: () => 'ulat buku yang tak berhenti belajar' },
  { id: 'masak', score: (s) => (did(s, 'masak') >= 5 ? did(s, 'masak') : 0), words: () => 'tukang masak yang dirindui seisi keluarga' },
  { id: 'jalan', score: (s) => (did(s, 'cuti', 'luar-negara') >= 4 ? did(s, 'cuti', 'luar-negara') : 0), words: (s) => (did(s, 'luar-negara') >= 3 ? 'kaki melancong ke serata dunia' : 'kaki jalan-jalan') },
  { id: 'mamak', score: (s) => (did(s, 'mamak') >= 5 ? did(s, 'mamak') : 0), words: () => 'kaki lepak mamak' },
  { id: 'manis', score: (s) => (did(s, 'air-manis', 'bufet') >= 5 ? did(s, 'air-manis', 'bufet') : s.habits.sugar >= 70 ? 5 : 0), words: () => 'hantu manis yang tak pernah tolak pencuci mulut' },
  { id: 'game', score: (s) => (did(s, 'game') >= 5 ? did(s, 'game') : 0), words: () => 'kaki game sampai subuh' },
  { id: 'belanja', score: (s) => (did(s, 'shopping') >= 5 ? did(s, 'shopping') : 0), words: () => 'kaki membeli-belah' },
  { id: 'judi', score: (s) => (did(s, 'judi', 'ekor') >= 3 ? did(s, 'judi', 'ekor') + 3 : 0), words: () => 'kaki judi yang selalu berharap menang besar' },
  { id: 'rempit', score: (s) => (did(s, 'lumba') >= 3 ? did(s, 'lumba') + 3 : 0), words: (s) => (s.gender === 'P' ? 'minah rempit' : 'mat rempit') },
  { id: 'rokok', score: (s) => (s.smoker ? 7 : did(s, 'vape') >= 4 ? did(s, 'vape') : 0), words: (s) => (s.smoker ? 'perokok tegar' : 'tak lekang dari vape') },
  { id: 'jaga-diri', score: (s) => (did(s, ...CARE) >= 8 ? did(s, ...CARE) - 2 : 0), words: () => 'sangat menjaga kesihatan' },
  { id: 'penjimat', score: (s) => (s.habits.saving >= 70 ? Math.round(s.habits.saving / 12) : 0), words: () => 'penjimat yang bijak menyimpan' },
  { id: 'hutang', score: (s) => (s.bankrupt || s.along ? 9 : s.habits.debt >= 70 ? 6 : 0), words: (s) => (s.bankrupt ? 'pernah jatuh muflis' : s.along ? 'dikejar Ah Long' : 'hidup dikejar hutang') },
  { id: 'rekod', score: (s) => (s.record ? 5 : 0), words: () => 'pernah tersandung dengan undang-undang' },
  { id: 'kaya', score: (s) => (estate(s) >= 1000000 ? 8 : 0), words: () => 'jutawan yang bermula dari bawah' },
  { id: 'keluarga', score: (s) => (children(s).length >= 4 ? children(s).length + 2 : 0), words: (s) => `${parentWord(s)} kepada ${children(s).length} orang anak` },
  { id: 'cerai', score: (s) => (s.divorces >= 2 ? 6 : 0), words: (s) => `${s.divorces} kali bercerai` },
  { id: 'setia', score: (s) => { const p = partner(s); return p?.married && p.bond >= 80 ? 4 : 0; }, words: () => 'pasangan yang setia hingga ke akhir hayat' },
  { id: 'haiwan', score: (s) => (pets(s).length >= 2 ? pets(s).length + 2 : 0), words: (s) => (pets(s).every((x) => x.species === 'kucing') ? 'pencinta kucing' : 'pencinta haiwan') },
  { id: 'panjang-umur', score: (s) => (s.age >= 90 ? 5 : 0), words: (s) => `dikurniakan umur panjang, ${s.age} tahun` },
  { id: 'dekan', score: (s) => (s.edu.dekan >= 2 ? s.edu.dekan + 1 : 0), words: () => 'pelajar cemerlang Anugerah Dekan' },
  // A future reached (takdir.js) says the most about a life: ahead of any habit.
  ...DESTINIES.map((d) => ({
    id: `takdir-${d.id}`,
    score: (s) => (s.fate?.[d.id] ? 20 + s.fate[d.id] : 0),
    words: (s) => d.legacy[s.fate[d.id] - 1] + (d.crime && s.jailed ? ' sebelum tertangkap' : ''),
  })),
  { id: 'penjara', score: (s) => (s.jailed ? 8 + s.jailed : 0), words: (s) => `pernah ${s.jailed} tahun di sebalik tirai besi` },
];

/**
 * The children's other parent, for the next generation: the husband or wife now, or else the
 * last one, who may have died (kept in the family, alive: false) or divorced (`s.ex`). Only a
 * life that never married has none (name '': not listed).
 */
function otherParent(s) {
  const now = partner(s);
  if (now?.married) return { name: now.name, age: now.age, alive: true, job: now.job, look: now.look };
  const late = s.family.filter((x) => !x.alive && ['Isteri', 'Suami'].includes(x.role)).at(-1);
  if (late) return { name: late.name, age: late.age, alive: false, job: late.job, look: late.look };
  if (s.ex?.married) return { name: s.ex.name, age: Math.max(ADULT, s.age + (s.ex.gap ?? 0)), alive: true, job: s.ex.job, look: s.ex.look };
  if (now) return { name: now.name, age: now.age, alive: true, job: now.job, look: now.look };
  return { name: '', age: s.age, alive: false, job: '', look: s.look };
}

/** A grown child takes over: the next generation, with a share of the estate. */
export function continueAs(s, id, rng, year) {
  const kids = heirs(s);
  const child = kids.find((c) => c.id === id);
  if (s.alive || !child) return null;
  const me = { name: s.name, age: s.age, alive: false, job: s.job?.title ?? jobById(s.best)?.title ?? '', look: s.look };
  const other = otherParent(s);
  const share = Math.round(estate(s) / kids.length);
  const cls = share > 250000 ? 'T20' : share > 40000 ? 'M40' : s.cls;
  const next = newLife(rng, { name: child.name, gender: child.gender, eth: s.eth, state: s.state, cls, year }, {
    gen: s.gen,
    age: child.age,
    money: share,
    smarts: s.stats.smarts,
    father: s.gender === 'L' ? me : other,
    mother: s.gender === 'P' ? me : other,
    siblings: kids.filter((c) => c !== child),
    pets: pets(s).filter((x) => x.alive).map(({ id, ...pet }) => pet),
  });
  // A married heir keeps their spouse and their children (the grandchildren of the life before).
  if (child.spouse) {
    const w = child.spouse;
    const male = w.gender === 'L';
    next.family.push({
      id: 'pasangan', role: male ? 'Suami' : 'Isteri', name: w.name, gender: w.gender, eth: s.eth,
      age: Math.max(ADULT, child.age + int(rng, -3, 4)), alive: true, bond: int(rng, 75, 92),
      job: w.job, married: true, since: w.since, look: w.look,
    });
    for (const k of child.kids ?? []) {
      next.family.push({
        id: `p${next.nextId++}`, role: k.gender === 'L' ? 'Anak lelaki' : 'Anak perempuan', name: k.name, gender: k.gender,
        age: child.age - k.born, alive: true, bond: int(rng, 80, 98), job: '', look: newLook(rng, s.eth, k.gender === 'L'),
      });
    }
    const n = child.kids?.length ?? 0;
    addLog(next, `Anda berkahwin dengan *${w.name}*${n ? ` dan dikurniakan ${n} orang anak` : ''}.`);
  }
  // The family's way goes on a little (takdir.js): a head start on the parent's strongest
  // tendency (not a dark one); a parent who went to prison leaves a name that people remember.
  const strongest = TRACKS.filter((t) => !t.dark && (s.path?.[t.id] ?? 0) >= 30)
    .sort((a, b) => s.path[b.id] - s.path[a.id])[0];
  if (strongest) next.path = { ...next.path, [strongest.id]: HEIR_PATH };
  if (s.jailed) {
    next.karma = clamp(next.karma - 10);
    addLog(next, `Orang masih ingat ${s.gender === 'P' ? 'ibu' : 'bapa'} anda pernah dipenjara. Nama keluarga perlu anda bersihkan sendiri.`, 'sedih');
  }
  // The family's points so far go on with it (legacy: each generation's life, multiplied).
  next.legacy = (s.legacy ?? 0) + (s.score ?? lifeScore(s)).total;
  return next;
}

/**
 * Points for a life when it ends (the Papan Markah score; supabase/arked.sql in the hub keeps
 * its limits, from SCORE). Each part is capped, so no one thing wins: a long life, learning, a
 * career, an estate, a family, a good name and a happy end. Bankruptcy, a police record and an
 * Ah Long debt cost points. Each generation that carries the family on multiplies its life's
 * points (`genStep` more each, up to `genMax`): the longest legacy scores the most.
 */
export const SCORE = {
  perYear: 12, yearsMax: 1200, // Umur: full at 100
  perA: 20, degree: 300, perDekan: 100, eduMax: 900, // Pendidikan
  salaryDiv: 6, careerMax: 2000, // Kerjaya: the best post's monthly pay / 6
  estateDiv: 4000, estateMax: 3000, // Harta: RM4,000 a point (a typical estate is RM1-6 million)
  married: 200, perChild: 150, childrenMax: 6, // Keluarga
  // Nama baik and Kebahagiaan count only above the middle, so they set lives apart: karma
  // over 50 (20 a point, to 1,000), happiness over 40 (to 500).
  karmaFrom: 50, karmaMax: 1000, happyFrom: 40, happyMax: 500,
  bankrupt: 500, record: 300, along: 300, // Padah
  perFate: 100, fateMax: 300, fateCrime: 200, // Takdir: each step of the highest future (a dark one costs)
  genStep: 0.25, genMax: 3,
};
/** The most a life can score: the hub's max_points for this game must be at least this. */
export const SCORE_MAX = Math.round((SCORE.yearsMax + SCORE.eduMax + SCORE.careerMax + SCORE.estateMax
  + SCORE.married + SCORE.perChild * SCORE.childrenMax + SCORE.karmaMax + SCORE.happyMax + SCORE.fateMax) * SCORE.genMax);

/** Points for a 0-100 value above `from`, rising evenly to `max` at 100. */
const above = (v, from, max) => Math.round((Math.max(0, clamp(v) - from) / (100 - from)) * max);

/** A life's points: { parts: [[name, points]], base, times, total }. */
export function lifeScore(s) {
  const S = SCORE;
  const e = s.edu;
  const wed = s.family.some((p) => p.married) || (s.divorces ?? 0) > 0;
  const pay = jobById(s.best)?.salary ?? 0;
  const padah = (s.bankrupt ? S.bankrupt : 0) + (s.record ? S.record : 0) + (s.along ? S.along : 0) + fateStep(s, true) * S.fateCrime;
  const parts = [
    ['Umur', Math.min(S.yearsMax, s.age * S.perYear)],
    ['Pendidikan', Math.min(S.eduMax, (e.spmA ?? 0) * S.perA + (e.degree ? S.degree : 0) + (e.dekan ?? 0) * S.perDekan)],
    ['Kerjaya', Math.min(S.careerMax, Math.round(pay / S.salaryDiv))],
    ['Harta', Math.min(S.estateMax, Math.round(estate(s) / S.estateDiv))],
    ['Keluarga', (wed ? S.married : 0) + Math.min(S.childrenMax, children(s).length) * S.perChild],
    ['Nama baik', above(s.karma, S.karmaFrom, S.karmaMax)],
    ['Kebahagiaan', above(s.stats.happy, S.happyFrom, S.happyMax)],
    ['Takdir', Math.min(S.fateMax, fateStep(s, false) * S.perFate)],
  ];
  if (padah) parts.push(['Padah', -padah]);
  const base = Math.max(0, parts.reduce((n, [, v]) => n + v, 0));
  const times = Math.min(S.genMax, 1 + S.genStep * (s.gen - 1));
  return { parts, base, times, total: Math.round(base * times) };
}

/** Rolls for the "new life" form's choices. */
export const CHOICES = { STATES, ETHNICITIES, CLASSES };
