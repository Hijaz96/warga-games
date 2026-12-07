// Simulasi Hidup: the rules (js/life.js), replayed with a seeded generator.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../../shared/rng.js';
import {
  newLife, splitPatronymic, ageUp, choose, pendingChoices, study, applyJob, jobBlock, jobById, buy, sell, findPartner,
  marry, haveBaby, spendTime, activity, continueAs, heirs, estate, netWorth, childName, givenName,
  pickGiven, sitSpm, uniOpen, publicChance, praEligible, diplomaBasics, diplomaTop, degreeBasics, suddenDeath, suddenChance, pickDisease, illChance,
  treat, oldAgeCause, meetPartner, breakUp, DIVORCE_COST, LEAVE_BOND, honorific, tidySaved, partner,
  children, saveAsb, payDebt, workHard, spmOffer, uitmEligible, ACTIVITIES, pets, addPet, petKinds,
  SSPN_SAVED, PRIVATE_LOAN, tryIvf, adopt, hasInfant, cucuWant, NEAR_MISS, conceiveChance, INFERTILE, IVF_COST, ivfCost, priceOf, ADOPT_COST, BIRTH, birthAt, PRICE_RISE, priced, priceSteps, activityCost,
  takeLicense, buyOnLoan, LICENSE_COST, activitiesFor, activityBlock, activityText, checkUp, stageLabel,
  signOf, helpers, KESAN, PANJANG_UMUR, legacyWord, LEGACY_TRAITS, ACTIVITY_KINDS, ACTIVITY_GROUPS, payAlong, unsecuredDebt,
  chanceOf, PELUANG, ambient, parentsAlive, eventText, eventTitle, lifeScore, SCORE, SCORE_MAX, treatCost, checkCost,
  TRACKS, DESTINIES, trackById, JAILED, HEIR_PATH, topFate, fateLine, honorTitle, shownTracks,
  busyBlock, buyBlock, livingCost, LIVING, RAISE, KIDS_BUDGET, kidsLeft, OLD_AGE, rm,
} from '../js/life.js';
import { TAKDIR_EVENTS, PRISON, TAKDIR_KESAN, CRIME_JOBS, MBBS, FATE_TRIES } from '../js/takdir.js';
import { EVENTS, eventById, CRISIS } from '../js/events.js';
import {
  JOBS, UITM_CAMPUSES, PUBLIC_UNIS, PRIVATE_UNIS, SUDDEN_DEATHS, DISEASES, OLD_AGE_CAUSES, HOMES, VEHICLES, COURSES,
  LOAN_YEARS, LOAN_RATE, STAGE, HABITS, DEBT, AMBIENT, AMBIENT_MEMORY, TREATMENT, DIPLOMA,
} from '../js/data.js';
import { ETHNICITIES as CHOICES_ETH, GOV_ENTRY_MAX } from '../js/data.js';
import { readFileSync } from 'node:fs';

const rngOf = (seed) => mulberry32(seed);

/** Gives `s` these SPM results at 17 and the offers they bring. */
/** The slip's core grades a diploma asks about: credits in BM and Matematik, a pass in Sejarah. */
const BASICS = [['Bahasa Melayu', 'C'], ['Matematik', 'C'], ['Sejarah', 'E']];

function results(s, rng, spmA, spmScore, spmCredits = 9, spmAB = Math.min(9, spmA + 3), grades = BASICS) {
  s.age = 17;
  Object.assign(s.edu, { stage: 'spm', spm: `${spmA}A`, grades, spmA, spmAB, spmScore, spmCredits, koko: 1 }); // koko: neither a plus nor a minus
  s.pending = { ...spmOffer(s, rng), rejected: false };
  return s;
}

/** Lives a whole life, answering every question with choice 0 (or `answer`). */
function liveOut(s, rng, answer = () => 0, each = () => {}) {
  for (let i = 0; i < 130 && s.alive; i++) {
    if (s.pending) choose(s, answer(s), rng);
    else ageUp(s, rng);
    each(s);
  }
  return s;
}

test('a new life: a baby with two parents, stats in range, money by class', () => {
  const s = newLife(rngOf(1), { gender: 'P', eth: 'melayu', cls: 'B40', state: 'Perak', year: 2026 });
  assert.equal(s.age, 0);
  assert.equal(s.gender, 'P');
  assert.equal(s.money, 0); // a baby owns nothing
  assert.ok(s.born >= 2000 && s.born <= 2026, s.born);
  assert.match(s.name, / binti /);
  assert.deepEqual(s.family.slice(0, 2).map((p) => p.id), ['bapa', 'ibu']);
  // Then older brothers and sisters, sometimes (and a pet, sometimes), named for the father.
  for (const sib of s.family.filter((p) => ['Abang', 'Kakak'].includes(p.role))) {
    assert.ok(sib.age >= 2 && sib.name.endsWith(givenName(s.family[0].name)), sib.name);
  }
  // A Malay daughter is named after her father: "<given> binti <father's given name>".
  assert.ok(s.name.endsWith(givenName(s.family[0].name)));
  for (const v of Object.values(s.stats)) assert.ok(v >= 0 && v <= 100);
  assert.equal(s.log.length, 2);
});

test('a chosen name is kept, without markup', () => {
  const s = newLife(rngOf(2), { name: '  Ali *bold* <b>x</b> ' });
  assert.equal(s.name, 'Ali bold bx/b');
});

test("a typed name's bin/binti names the father (no father of another name)", () => {
  const s = newLife(rngOf(7), { name: 'Ahmad Adam bin Abdul Aziz', gender: 'L', eth: 'melayu', year: 2026 });
  assert.equal(s.name, 'Ahmad Adam bin Abdul Aziz');
  const bapa = s.family.find((p) => p.id === 'bapa');
  assert.match(bapa.name, /^Abdul Aziz bin \S/);
  // binti typed for a boy (or bin for a girl) takes the gender's word.
  assert.equal(newLife(rngOf(8), { name: 'Nur Aisyah bin Razak', gender: 'P', eth: 'melayu' }).name, 'Nur Aisyah binti Razak');
  const india = newLife(rngOf(9), { name: 'Arvind a/l Suresh', gender: 'L', eth: 'india' });
  assert.match(india.family.find((p) => p.id === 'bapa').name, /^Suresh a\/l /);
  // Without bin/binti, kept as typed.
  assert.equal(newLife(rngOf(10), { name: 'Ahmad Adam', gender: 'L', eth: 'melayu' }).name, 'Ahmad Adam');
});

test('splitPatronymic', () => {
  assert.deepEqual(splitPatronymic('Ahmad Adam bin Abdul Aziz'), { given: 'Ahmad Adam', father: 'Abdul Aziz' });
  assert.deepEqual(splitPatronymic('Siti BINTI Ali'), { given: 'Siti', father: 'Ali' });
  assert.deepEqual(splitPatronymic('Arvind a/l Suresh'), { given: 'Arvind', father: 'Suresh' });
  assert.deepEqual(splitPatronymic('Robin Tan'), { given: 'Robin Tan', father: null });
});

test('names: patronymic or surname', () => {
  assert.equal(childName('melayu', 'Nur Aisyah', false, 'Ahmad Danial bin Razak'), 'Nur Aisyah binti Ahmad Danial');
  assert.equal(childName('india', 'Arvind', true, 'Suresh a/l Muthu'), 'Arvind a/l Suresh');
  assert.equal(childName('cina', 'Chloe', false, 'Jason Tan'), 'Chloe Tan');
});

test('school by age: tadika at 5, Darjah 1 at 7, SPM at 17 asks what next', () => {
  const rng = rngOf(3);
  const s = newLife(rng, {});
  const stages = {};
  while (s.age < 17) {
    if (s.pending?.kind === 'event') choose(s, 0, rng);
    ageUp(s, rng);
    stages[s.age] = s.edu.stage;
    if (!s.alive) return; // a rare early death: nothing more to check
  }
  assert.equal(stages[5], 'tadika');
  assert.equal(stages[7], 'rendah');
  assert.equal(stages[13], 'menengah');
  assert.equal(s.pending.kind, 'spm');
  assert.equal(s.edu.grades.length, 9);
  assert.equal(s.edu.spmA, s.edu.grades.filter(([, g]) => g.startsWith('A')).length);
  const opts = pendingChoices(s);
  assert.equal(opts.at(-1).id, 'kerja');
});

test('university: PTPTN adds debt, then a degree; a job pays off the debt', () => {
  const rng = rngOf(4);
  const s = newLife(rng, {});
  s.age = 16;
  s.stats.smarts = 100;
  s.stats.health = 100;
  ageUp(s, rng);
  assert.equal(s.pending.kind, 'spm');
  assert.ok(uniOpen(s.edu), s.edu.spm);
  s.pending.rejected = false;
  choose(s, 0, rng); // PTPTN
  assert.equal(s.edu.stage, 'universiti');
  const years = s.edu.years;
  for (let i = 0; i < years; i++) {
    if (s.pending) choose(s, 0, rng);
    ageUp(s, rng);
  }
  if (s.pending) choose(s, 0, rng);
  assert.equal(s.edu.degree, true);
  assert.equal(s.edu.stage, 'tamat');
  assert.equal(s.debt, 5000 * years);
  s.stats.smarts = 95;
  const r = applyJob(s, 'jurutera', () => 0.5);
  assert.ok(r.ok, r.msg);
  const debt = s.debt;
  s.pending = null;
  ageUp(s, rng);
  assert.equal(s.debt, debt - 2400);
  assert.ok(s.kwsp > 0);
});

test('scholarship only with 7A or more', () => {
  const rng = rngOf(5);
  const s = results(newLife(rng, {}), rng, 5, 72);
  choose(s, pendingChoices(s).findIndex((o) => o.id === 'biasiswa'), rng);
  assert.equal(s.edu.scholar, false);
  assert.ok(s.log.some((l) => l.text.includes('biasiswa ditolak')));

  const top = results(newLife(rng, {}), rng, 8, 85);
  choose(top, pendingChoices(top).findIndex((o) => o.id === 'biasiswa'), rng);
  assert.equal(top.edu.scholar, true);
  assert.equal(top.edu.stage, 'universiti');
});

test('jobs: age, degree, a needed post first; once a year each', () => {
  const s = newLife(rngOf(6), {});
  const dev = jobById('dev');
  assert.equal(jobBlock(s, dev), 'Bawah 18 tahun');
  s.age = 20;
  s.edu.stage = 'tamat';
  assert.equal(jobBlock(s, dev), 'Perlu ijazah/diploma');
  assert.equal(jobBlock(s, jobById('rider')), '');
  s.edu.degree = true;
  assert.match(jobBlock(s, jobById('prof')), /Pensyarah UiTM/);
  s.stats.smarts = 10;
  assert.equal(applyJob(s, 'rider', () => 0.99).ok, false); // failed the interview
  assert.equal(applyJob(s, 'rider', () => 0).msg, 'Sudah memohon jawatan ini tahun ini.');
  for (const j of JOBS) assert.ok(j.salary > 0 && j.minSmarts >= 0);
});

test('a year\'s things are done once a year', () => {
  const rng = rngOf(7);
  const s = newLife(rng, {});
  s.age = 9;
  s.edu.stage = 'rendah';
  assert.ok(study(s, rng).ok);
  assert.equal(study(s, rng).ok, false);
  s.money = 10000;
  assert.ok(activity(s, 'baca', rng).ok);
  assert.equal(activity(s, 'baca', rng).ok, false);
  assert.equal(activity(s, 'luar-negara', rng).ok, false); // too young
  ageUp(s, rng);
  answerAll(s, rng);
  assert.ok(study(s, rng).ok);
  for (const a of ACTIVITIES) assert.ok(a.cost >= 0);
});

test('buying and selling: a car loses value, a house gains', () => {
  const rng = rngOf(8);
  const s = newLife(rng, {});
  s.age = 25;
  s.edu.stage = 'tamat';
  s.money = 200000;
  assert.equal(buy(s, 'vehicle', 'hatch').msg, 'Perlu lesen memandu.');
  s.license = true;
  assert.ok(buy(s, 'vehicle', 'hatch').ok);
  assert.ok(buy(s, 'home', 'flat').ok);
  // At 25 prices have risen once (priced): the car and the house cost today's price.
  const car = priceOf(s, VEHICLES.find((v) => v.id === 'hatch'));
  const flat = priceOf(s, HOMES.find((h) => h.id === 'flat'));
  assert.equal(car, Math.round((52000 * (1 + PRICE_RISE.by)) / 10) * 10);
  assert.equal(s.money, 200000 - car - flat);
  ageUp(s, rng);
  answerAll(s, rng);
  assert.equal(s.owned.vehicles[0].value, Math.round(car * 0.92));
  assert.equal(s.owned.homes[0].value, Math.round(flat * 1.03));
  const before = s.money;
  assert.ok(sell(s, 'vehicle', 0).ok);
  assert.equal(s.money, before + Math.round(car * 0.92));
  assert.equal(buy(s, 'home', 'banglo').ok, false);
});

test('savings and debt: ASB from 18, PTPTN repaid RM1,000 at a time', () => {
  const s = newLife(rngOf(9), {});
  s.money = 5000;
  assert.equal(saveAsb(s).ok, false);
  s.age = 18;
  assert.ok(saveAsb(s).ok);
  assert.equal(s.asb, 1000);
  s.debt = 1500;
  assert.ok(payDebt(s).ok);
  assert.equal(s.debt, 500);
  assert.ok(payDebt(s).ok);
  assert.equal(s.debt, 0);
});

test('family: a partner, marriage, a child named for the father', () => {
  const rng = rngOf(10);
  const s = newLife(rng, { gender: 'L', eth: 'melayu' });
  s.age = 28;
  s.stats.looks = 100;
  let tries = 0;
  while (!partner(s) && tries++ < 20) {
    s.done = [];
    findPartner(s, rng);
  }
  assert.ok(partner(s));
  assert.equal(marry(s, () => 0).ok, false); // RM8,000 needed
  s.money = 9000;
  assert.ok(marry(s, () => 0).ok);
  assert.equal(partner(s).role, 'Isteri');
  tries = 0;
  while (!children(s).length && tries++ < 20) {
    s.done = [];
    haveBaby(s, rng);
  }
  const kid = children(s)[0];
  assert.ok(kid.name.endsWith(givenName(s.name)), kid.name);
  assert.ok(spendTime(s, kid.id, rng).ok);
  assert.equal(spendTime(s, kid.id, rng).ok, false);
});

test('work hard: a promotion needs years and smarts', () => {
  const s = newLife(rngOf(11), {});
  s.age = 30;
  s.edu.stage = 'tamat';
  s.job = { id: 'kerani', title: 'Pembantu Tadbir', org: 'x', salary: 3000, years: 4, promoted: false };
  s.stats.smarts = 90;
  const r = workHard(s, () => 0.1);
  assert.equal(r.msg, 'Naik pangkat!');
  assert.equal(s.job.title, 'Pembantu Tadbir Kanan');
  assert.equal(s.job.salary, 3600);
});

/** Makes `s` a life the event fits, where a partner, a marriage or an ex is what it asks for. */
function fitFor(ev, s, rng) {
  const setups = [
    () => {},
    () => meetPartner(s, rng),
    () => { partner(s).since = s.age - 3; partner(s).bond = 40; },
    () => { s.money = 20000; marry(s, () => 0); partner(s).bond = 40; },
    () => { s.family = s.family.filter((p) => p.id !== 'pasangan'); s.ex = { name: 'Aina', gender: 'P', eth: 'melayu', job: 'guru', gap: 0, married: false }; },
  ];
  for (const setup of setups) {
    setup();
    if (!ev.when || ev.when(s)) return;
  }
}

test('every event has three or four choices that run on any life it fits', () => {
  for (const ev of EVENTS) {
    assert.ok(ev.choices.length >= 3 && ev.choices.length <= 4, ev.id);
    for (let i = 0; i < ev.choices.length; i++) {
      const rng = rngOf(100 + i);
      const s = newLife(rng, {});
      s.age = Math.max(ev.min, ev.min >= 18 ? 25 : ev.min);
      s.money = 20000;
      s.job = { id: 'kerani', title: 'x', org: 'x', salary: 3000, years: 1, promoted: false };
      fitFor(ev, s, rng);
      s.pending = { kind: 'event', id: ev.id };
      choose(s, i, rng);
      assert.equal(s.pending, null);
      assert.ok(s.log.at(-1).text.length > 10, ev.id);
      for (const v of Object.values(s.stats)) assert.ok(v >= 0 && v <= 100, ev.id);
    }
  }
});

test('whole lives end, and stay sane every year', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rng = rngOf(seed);
    const s = newLife(rng, {});
    liveOut(s, rng, (x) => (seed % 3 === 0 ? pendingChoices(x).length - 1 : 0), (x) => {
      for (const v of Object.values(x.stats)) assert.ok(Number.isInteger(v) && v >= 0 && v <= 100);
      assert.ok(Number.isFinite(x.money));
    });
    assert.equal(s.alive, false, `seed ${seed} still alive at ${s.age}`);
    assert.ok(s.age <= 110);
    assert.ok(s.cause);
    assert.doesNotThrow(() => JSON.parse(JSON.stringify(s)));
  }
});

test('the next generation: a child carries on with a share of the estate', () => {
  const rng = rngOf(12);
  const s = newLife(rng, { gender: 'P', eth: 'cina' });
  s.age = 40;
  s.money = 100000;
  s.family.push({ id: 'pasangan', role: 'Suami', name: 'Jason Tan', gender: 'L', age: 42, alive: true, bond: 90, job: 'jurutera', married: true, look: s.look });
  s.family.push({ id: 'p1', role: 'Anak lelaki', name: 'Kevin Tan', gender: 'L', age: 12, alive: true, bond: 90, job: '', look: s.look });
  s.family.push({ id: 'p2', role: 'Anak perempuan', name: 'Chloe Tan', gender: 'P', age: 9, alive: true, bond: 90, job: '', look: s.look });
  assert.equal(continueAs(s, 'p1', rng, 2066), null); // still alive
  s.alive = false;
  assert.equal(heirs(s).length, 2);
  assert.equal(estate(s), Math.round(netWorth(s) * 0.9)); // no wasiat: 10% lost to the estate's administration
  s.will = true;
  assert.equal(estate(s), Math.round(netWorth(s) * 0.98));
  const next = continueAs(s, 'p1', rng, 2066);
  assert.equal(next.gen, 2);
  assert.equal(next.name, 'Kevin Tan');
  assert.equal(next.age, 12);
  assert.equal(next.born, 2054);
  assert.equal(next.money, Math.round(estate(s) / 2));
  assert.equal(next.edu.stage, 'rendah');
  const mum = next.family.find((p) => p.id === 'ibu');
  assert.equal(mum.alive, false);
  assert.equal(next.family.find((p) => p.id === 'bapa').name, 'Jason Tan');
  assert.equal(next.family.find((p) => p.name === 'Chloe Tan').role, 'Adik');
});

test('born in a year from 2000 to this year; an heir from the year the parent died', () => {
  const years = new Set();
  for (let seed = 1; seed <= 200; seed++) years.add(newLife(rngOf(seed), { year: 2026 }).born);
  assert.equal(Math.min(...years), 2000);
  assert.equal(Math.max(...years), 2026);
  assert.equal(newLife(rngOf(1), { year: 2026, born: 2010 }).born, 2010);
});

test('UiTM only for Melayu and Bumiputera Sabah/Sarawak; the rest another public university', () => {
  for (const eth of ['melayu', 'borneo', 'cina', 'india']) {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = rngOf(seed);
      const s = results(newLife(rng, { eth }), rng, 6, 80);
      const offer = s.pending;
      const bumi = eth === 'melayu' || eth === 'borneo';
      assert.equal(uitmEligible(s), bumi);
      assert.ok((bumi ? UITM_CAMPUSES : PUBLIC_UNIS).includes(offer.campus), `${eth}: ${offer.campus}`);
      if (offer.private) assert.ok(PRIVATE_UNIS.includes(offer.private.campus)); // private: open to all
      else assert.ok(offer.privateWhy);
    }
  }
});

test('a non-Bumiputera at a public university is not UiTM alumni; private takes lower results', () => {
  const rng = rngOf(21);
  const s = results(newLife(rng, { eth: 'india', cls: 'M40' }), rng, 5, 75);
  choose(s, 0, rng);
  assert.ok(PUBLIC_UNIS.includes(s.edu.school));
  assert.equal(s.edu.uitm, false);

  // Enough credits, but an average mark below every public course, within the private ones.
  let weak;
  do weak = results(newLife(rng, { eth: 'cina', cls: 'B40' }), rng, 3, 30);
  while (!weak.pending.private); // a private university may say no too
  const opts = pendingChoices(weak);
  assert.deepEqual(opts.map((o) => o.id), ['swasta', 'kerja']);
  choose(weak, 0, rng);
  assert.equal(weak.edu.private, true);
  assert.ok(PRIVATE_UNIS.includes(weak.edu.school));
  weak.pending = null;
  ageUp(weak, rng);
  assert.equal(weak.debt, PRIVATE_LOAN); // a B40 family borrows the fees

  let rich;
  do rich = results(newLife(rng, { eth: 'melayu', cls: 'T20' }), rng, 4, 60);
  while (!rich.pending.private);
  choose(rich, pendingChoices(rich).findIndex((o) => o.id === 'swasta'), rng);
  rich.pending = null;
  ageUp(rich, rng);
  assert.equal(rich.debt, 0); // a T20 family pays
});

test('money: nothing at birth, a family start at 18 by class; the family pays for a child', () => {
  for (const [cls, gift] of [['B40', 200], ['M40', 2500], ['T20', 15000]]) {
    const rng = rngOf(31);
    const s = newLife(rng, { cls });
    assert.equal(s.money, 0);
    s.age = 17;
    s.stats.health = 100;
    ageUp(s, rng);
    assert.equal(s.money, gift, cls);
    assert.ok(s.log.some((l) => l.text.includes('permulaan hidup dewasa')));
  }
  const rng = rngOf(32);
  const kid = newLife(rng, {});
  kid.age = 8;
  assert.ok(activity(kid, 'klinik', rng).ok); // RM50, paid by the family
  assert.equal(kid.money, 0);
  kid.pending = { kind: 'event', id: 'kafe-siber' };
  kid.age = 14;
  choose(kid, 0, rng); // RM5 for the cyber cafe, with nothing of their own
  assert.equal(kid.money, 0);
});

test('pets: some lives start with one; a dog never in a Melayu home', () => {
  const kinds = { melayu: new Set(), cina: new Set() };
  let withPet = 0;
  for (let seed = 1; seed <= 300; seed++) {
    for (const eth of ['melayu', 'cina']) {
      const s = newLife(rngOf(seed), { eth });
      for (const p of pets(s)) kinds[eth].add(p.species);
      if (eth === 'cina' && pets(s).length) withPet++;
    }
  }
  assert.deepEqual([...kinds.melayu], ['kucing']);
  assert.deepEqual([...kinds.cina].sort(), ['anjing', 'kucing']);
  assert.ok(withPet > 60 && withPet < 180, withPet); // about 40%
  const rng = rngOf(41);
  const m = newLife(rng, { eth: 'melayu' });
  assert.deepEqual(petKinds(m), ['kucing']);
  assert.equal(addPet(m, rng, 'anjing'), null);
  assert.ok(!pets(m).some((p) => p.species === 'anjing'));
});

test('pets: adopted through events, played with once a year, and grow old', () => {
  const rng = rngOf(42);
  const s = newLife(rng, { eth: 'india' });
  s.family = s.family.filter((p) => !p.species);
  s.age = 20;
  s.money = 1000;
  s.pending = { kind: 'event', id: 'anak-kucing' };
  choose(s, 0, rng);
  s.pending = { kind: 'event', id: 'anak-anjing' };
  choose(s, 0, rng);
  assert.deepEqual(pets(s).map((p) => p.species), ['kucing', 'anjing']);
  const cat = pets(s)[0];
  assert.ok(spendTime(s, cat.id, rng).ok);
  assert.equal(spendTime(s, cat.id, rng).ok, false);
  for (let i = 0; i < 25 && cat.alive; i++) {
    s.stats.health = 100;
    s.pending = null;
    ageUp(s, rng);
  }
  assert.equal(cat.alive, false);
  assert.ok(cat.age <= 25);
  assert.equal(children(s).length, 0); // pets aren't heirs
});

test('a first life is often born to older brothers and sisters', () => {
  let some = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = newLife(rngOf(seed), {});
    const sibs = s.family.filter((p) => ['Abang', 'Kakak'].includes(p.role));
    if (sibs.length) some++;
    assert.ok(sibs.length <= 3);
    assert.equal(new Set(sibs.map((p) => p.name)).size, sibs.length);
  }
  assert.ok(some > 100 && some < 190, `${some} of 200`);
});

test('the puppy event never comes to a Melayu life', () => {
  const ev = EVENTS.find((e) => e.id === 'anak-anjing');
  assert.equal(ev.when(newLife(rngOf(1), { eth: 'melayu' })), false);
  assert.equal(ev.when(newLife(rngOf(1), { eth: 'borneo' })), true);
});

test('the toddler years have their own events, from age 1', () => {
  const toddler = EVENTS.filter((e) => e.max <= 4);
  assert.ok(toddler.length >= 10);
  for (const id of ['akikah', 'buaian', 'raya-kampung']) {
    const ev = EVENTS.find((e) => e.id === id);
    assert.equal(ev.when(newLife(rngOf(1), { eth: 'melayu' })), true, id);
    assert.equal(ev.when(newLife(rngOf(1), { eth: 'cina' })), false, id);
  }
  assert.equal(EVENTS.find((e) => e.id === 'str').when(newLife(rngOf(1), { cls: 'M40' })), false);
  // Over many lives, a question comes up in the first years.
  let early = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const rng = rngOf(seed);
    const s = newLife(rng, {});
    for (let i = 0; i < 4 && !s.pending; i++) ageUp(s, rng);
    if (s.pending && s.age <= 4) early++;
  }
  assert.ok(early > 60, early);
});

test('SSPN savings opened as a toddler are paid out at 18', () => {
  const rng = rngOf(51);
  const s = newLife(rng, { cls: 'M40' });
  s.age = 2;
  s.pending = { kind: 'event', id: 'sspn' };
  choose(s, 0, rng);
  assert.equal(s.sspn, true);
  s.age = 17;
  s.stats.health = 100;
  ageUp(s, rng);
  assert.equal(s.sspn, false);
  assert.ok(s.log.some((l) => l.text.includes('Simpanan SSPN')));
  assert.ok(s.money >= SSPN_SAVED.M40);
});

test('preschool: TASKA KEMAS, PASTI or a Montessori chain, carried on into tadika at 5', () => {
  const malay = EVENTS.find((e) => e.id === 'taska');
  const other = EVENTS.find((e) => e.id === 'taska-lain');
  assert.deepEqual(malay.choices.map((c) => c.label.split(' ')[0]), ['TASKA', 'PASTI', 'Little', 'Brainy']);
  assert.equal(malay.when(newLife(rngOf(1), { eth: 'india' })), false);
  assert.equal(other.when(newLife(rngOf(1), { eth: 'india' })), true);
  for (const [i, school, tadika] of [[0, 'TASKA KEMAS', 'TABIKA KEMAS'], [1, 'PASTI', 'PASTI'], [2, 'Little Caliph', 'Little Caliph']]) {
    const rng = rngOf(60 + i);
    const s = newLife(rng, { eth: 'melayu' });
    s.age = 3;
    s.pending = { kind: 'event', id: 'taska' };
    choose(s, i, rng);
    assert.equal(s.edu.stage, 'taska');
    assert.equal(s.edu.school, school);
    assert.equal(malay.when(s), false); // chosen once
    s.age = 4;
    s.stats.health = 100;
    ageUp(s, rng);
    assert.equal(s.edu.stage, 'tadika');
    assert.equal(s.edu.school, tadika);
  }
});

test('time together fits the player\'s age: no dog walks or teh tarik for a toddler', () => {
  const rng = rngOf(70);
  const s = newLife(rng, { eth: 'cina' });
  const dog = addPet(s, rng, 'anjing', 3);
  const mum = s.family.find((p) => p.id === 'ibu');
  for (const age of [0, 1, 3, 5]) {
    s.age = age;
    s.done = [];
    spendTime(s, dog.id, rng);
    spendTime(s, mum.id, rng);
    const said = s.log.slice(-2).map((l) => l.text).join(' ');
    assert.ok(!/berjalan-jalan|minum petang|Anda bawa/.test(said), `${age}: ${said}`);
  }
  s.age = 20;
  s.done = [];
  spendTime(s, dog.id, rng);
  assert.match(s.log.at(-1).text, /berjalan-jalan/);
});

test('toddlers and children can be scratched by a cat or bitten by a dog', () => {
  for (const id of ['cakar-kucing', 'gigit-anjing']) {
    const ev = EVENTS.find((e) => e.id === id);
    assert.ok(ev.min <= 2 && ev.max === 12, id);
    for (let i = 0; i < 2; i++) {
      const rng = rngOf(80 + i);
      const s = newLife(rng, {});
      s.age = 4;
      const before = s.stats.health;
      s.pending = { kind: 'event', id };
      choose(s, i, rng);
      assert.ok(s.stats.health < before, `${id} ${i}`);
    }
  }
});

test('SPM: nine subjects graded from smarts; the summary counts them', () => {
  let sharpA = 0;
  let dullA = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const rng = rngOf(seed);
    const s = newLife(rng, { eth: seed % 2 ? 'melayu' : 'cina' });
    s.stats.smarts = seed % 3 ? 90 : 45;
    const r = sitSpm(s, rng);
    assert.equal(r.grades.length, 9);
    const subjects = r.grades.map(([sub]) => sub);
    assert.ok(subjects.includes('Bahasa Melayu') && subjects.includes('Sejarah'));
    if (s.eth === 'melayu') assert.ok(subjects.includes('Pendidikan Islam'));
    if (s.eth === 'cina') assert.ok(subjects.includes('Pendidikan Moral'));
    const total = [...r.spm.matchAll(/(\d+)[A-G]/g)].reduce((a, m) => a + Number(m[1]), 0);
    assert.equal(total, 9, r.spm);
    assert.ok(r.spmCredits >= r.spmA);
    if (seed % 3) sharpA += r.spmA;
    else dullA += r.spmA;
  }
  assert.ok(sharpA / 40 > 5 && dullA / 20 < 1, `${sharpA / 40} ${dullA / 20}`);
});

test('fewer than 3 credits: no university, public or private', () => {
  const rng = rngOf(41);
  for (const eth of ['melayu', 'cina', 'india', 'borneo']) {
    const s = results(newLife(rng, { eth }), rng, 0, 45, 2, 0);
    assert.equal(uniOpen(s.edu), false);
    assert.equal(s.pending.course, null);
    assert.equal(s.pending.private, null);
    assert.equal(s.pending.pra, null);
    assert.deepEqual(pendingChoices(s).map((o) => o.id), ['kerja']);
  }
  // Three credits and no A or B: a private university takes them.
  const s = results(newLife(rng, { eth: 'cina' }), rng, 0, 50, 3, 0);
  assert.equal(uniOpen(s.edu), true);
  assert.ok(PRIVATE_UNIS.includes(s.pending.private.campus));
});

test('a public university is hard without A\'s and B\'s', () => {
  assert.ok(publicChance({ spmAB: 0 }) <= 0.1);
  assert.ok(publicChance({ spmAB: 9 }) >= 0.9);
  const offers = (ab) => {
    let n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const rng = rngOf(seed);
      const s = newLife(rng, { eth: 'india' });
      Object.assign(s.edu, { spmA: 0, spmAB: ab, spmScore: 70, spmCredits: 9, koko: 1, grades: BASICS });
      const p = spmOffer(s, rng);
      if (p.course && !p.rejected) n++;
    }
    return n;
  };
  const none = offers(0);
  const some = offers(4);
  const all = offers(9);
  assert.ok(none < 25 && some > none && all > 170, `${none} ${some} ${all}`);
});

test('a degree: 3 credits with BM among them and a pass in Sejarah; Matematik not needed', () => {
  const degrees = COURSES.filter((c) => !c.diploma).map((c) => c.id);
  const offeredDegree = (grades) => {
    let n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const rng = rngOf(seed);
      const s = results(newLife(rng, { eth: 'cina' }), rng, 6, 80, 9, 9, grades);
      if (degrees.includes(s.pending.course) || (s.pending.private && degrees.includes(s.pending.private.course))) n++;
    }
    return n;
  };
  assert.ok(offeredDegree(BASICS) > 100);
  assert.ok(offeredDegree([['Bahasa Melayu', 'A'], ['Matematik', 'E'], ['Sejarah', 'D']]) > 100); // Matematik not needed
  assert.equal(offeredDegree([['Bahasa Melayu', 'D'], ['Matematik', 'A'], ['Sejarah', 'A']]), 0); // no credit in BM
  assert.equal(offeredDegree([['Bahasa Melayu', 'A'], ['Matematik', 'A'], ['Sejarah', 'G']]), 0); // Sejarah not passed
  assert.ok(degreeBasics({ spmCredits: 3, grades: [['Bahasa Melayu', 'C'], ['Sejarah', 'E']] }));
  assert.ok(!degreeBasics({ spmCredits: 2, grades: BASICS }));
});

test('a diploma: 3 credits with BM and Matematik and a pass in Sejarah; through UPU only for a top scorer', () => {
  const diplomas = COURSES.filter((c) => c.diploma).map((c) => c.id);
  assert.ok(diplomas.length >= 2);
  const offeredDiploma = (ab, grades) => {
    let n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const rng = rngOf(seed);
      const s = results(newLife(rng, { eth: 'cina' }), rng, 0, 52, 9, ab, grades);
      if (diplomas.includes(s.pending.course)) n++;
      if (s.pending.private && diplomas.includes(s.pending.private.course)) assert.ok(diplomaBasics(s.edu));
    }
    return n;
  };
  assert.ok(offeredDiploma(6, BASICS) > 0); // a top scorer
  assert.equal(offeredDiploma(3, BASICS), 0); // not through UPU without the A's and B's
  assert.equal(offeredDiploma(6, [['Bahasa Melayu', 'A'], ['Matematik', 'D'], ['Sejarah', 'A']]), 0); // no credit in Matematik
  assert.equal(offeredDiploma(6, [['Bahasa Melayu', 'A'], ['Matematik', 'A'], ['Sejarah', 'G']]), 0); // Sejarah not passed
  assert.ok(diplomaBasics({ spmCredits: 3, grades: [['Bahasa Melayu', 'C'], ['Matematik', 'C+'], ['Sejarah', 'D']] }));
  assert.ok(!diplomaBasics({ spmCredits: 2, grades: BASICS }));
  assert.ok(diplomaTop({ spmCredits: 9, spmAB: DIPLOMA.topAB, grades: BASICS }));
});

test('Pra-Diploma UiTM: some Bumiputera with lower grades who meet the diploma basics; a year, then a diploma', () => {
  let offered = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const rng = rngOf(seed);
    const s = results(newLife(rng, { eth: seed % 2 ? 'melayu' : 'borneo' }), rng, 0, 60, 3, 1);
    assert.ok(praEligible(s));
    if (s.pending.pra) {
      offered++;
      assert.ok(UITM_CAMPUSES.includes(s.pending.pra.campus));
      const ids = pendingChoices(s).map((o) => o.id);
      assert.ok(ids.includes('pradiploma') && (!s.pending.private || ids.includes('swasta')), ids.join());
    }
    const noBM = [['Bahasa Melayu', 'D'], ['Matematik', 'C'], ['Sejarah', 'D']];
    const noMath = [['Bahasa Melayu', 'C'], ['Matematik', 'E'], ['Sejarah', 'C']];
    const noSejarah = [['Bahasa Melayu', 'B'], ['Matematik', 'C'], ['Sejarah', 'G']];
    for (const [eth, ab, credits, grades] of [['cina', 1, 9, BASICS], ['india', 0, 9, BASICS], ['melayu', 2, 2, BASICS], ['melayu', 4, 9, BASICS],
      ['melayu', 1, 5, noBM], ['melayu', 1, 5, noMath], ['melayu', 1, 5, noSejarah]]) {
      const other = results(newLife(rng, { eth }), rng, 0, 60, credits, ab, grades);
      assert.equal(other.pending.pra, null, `${eth} ${ab} A/B ${credits} kredit ${grades.map((x) => x.join(' ')).join(', ')}`);
    }
  }
  assert.ok(offered > 40 && offered < 80, `${offered} offers`);

  const rng = rngOf(3);
  let s;
  do s = results(newLife(rng, { eth: 'melayu' }), rng, 0, 55, 6, 0);
  while (!s.pending.pra);
  s.stats.smarts = 60;
  s.stats.health = 100;
  choose(s, pendingChoices(s).findIndex((o) => o.id === 'pradiploma'), rng);
  assert.equal(s.edu.stage, 'universiti');
  assert.equal(s.edu.course, 'Pra-Diploma');
  assert.equal(s.edu.uitm, true);
  s.pending = null;
  ageUp(s, rng);
  assert.match(s.edu.course, /^Diploma/);
  assert.equal(s.edu.years, 3);
  for (let i = 0; i < 3; i++) {
    s.pending = null;
    ageUp(s, rng);
  }
  assert.equal(s.edu.degree, true);
  assert.equal(s.edu.stage, 'tamat');
  assert.equal(s.debt, 4 * 5000); // PTPTN for the foundation year and the diploma
});

test('UPU can turn an application down; an appeal may win the place back', () => {
  let rejected = 0;
  let won = 0;
  let lost = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const rng = rngOf(seed);
    const s = results(newLife(rng, { eth: 'cina' }), rng, 3, 75, 9, 5);
    s.pending = spmOffer(s, rng);
    if (!s.pending.rejected) {
      assert.equal(pendingChoices(s)[0].id, 'ptptn');
      continue;
    }
    rejected++;
    const ids = pendingChoices(s).map((o) => o.id);
    const swasta = s.pending.private ? ['swasta'] : [];
    assert.deepEqual(ids, ['rayuan', ...swasta, 'kerja']);
    choose(s, 0, rng);
    assert.equal(s.pending?.kind, 'spm'); // the letter comes back with the appeal's answer
    assert.equal(s.edu.stage, 'spm');
    if (s.pending.course) {
      won++;
      assert.deepEqual(pendingChoices(s).map((o) => o.id), ['ptptn', 'biasiswa', ...swasta, 'kerja']);
      choose(s, 0, rng);
      assert.equal(s.edu.stage, 'universiti');
    } else {
      lost++;
      assert.deepEqual(pendingChoices(s).map((o) => o.id), [...swasta, 'kerja']);
    }
  }
  assert.ok(rejected > 80 && rejected < 160, `${rejected} rejected`);
  assert.ok(won > 0 && lost > won, `${won} won, ${lost} lost`);
});

test('the dead: Allahyarham/Allahyarhamah for a Melayu, Mendiang for the rest', () => {
  assert.equal(honorific({ gender: 'L' }, 'melayu'), 'Allahyarham');
  assert.equal(honorific({ gender: 'P' }, 'melayu'), 'Allahyarhamah');
  for (const eth of ['cina', 'india', 'borneo']) assert.equal(honorific({ gender: 'P' }, eth), 'Mendiang');
  assert.equal(honorific({ gender: 'L', eth: 'cina' }, 'melayu'), 'Mendiang'); // a partner of another ethnicity
  const rng = rngOf(9);
  const s = newLife(rng, { eth: 'india' });
  s.age = 40;
  const dad = s.family.find((p) => p.id === 'bapa');
  dad.alive = true;
  dad.age = 105;
  for (let i = 0; i < 20 && dad.alive; i++) {
    s.pending = null;
    s.stats.health = 100;
    ageUp(s, rng);
  }
  const line = s.log.find((l) => l.text.includes('meninggal dunia') && l.text.includes(dad.name));
  assert.ok(line, 'the father died');
  assert.match(line.text, /Mendiang/);
  assert.doesNotMatch(line.text, /Allahyarham|Al-Fatihah/);
});

test('growing up: conflict, peer pressure and rejection for children and teens', () => {
  const byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
  for (const id of ['rebut-tv', 'gaduh-kawan', 'buli', 'mak-ayah-bertengkar', 'vape', 'lumba-haram', 'kasut-jenama',
    'tiru-jawapan', 'masuk-geng', 'tolak-mrsm', 'tak-terpilih', 'luah-perasaan']) {
    assert.ok(byId[id], id);
    assert.ok(byId[id].min >= 5 && byId[id].max <= 17, id);
  }
  const rng = rngOf(12);
  const girl = newLife(rng, { eth: 'melayu', gender: 'P' });
  const boy = newLife(rng, { eth: 'melayu', gender: 'L' });
  const other = newLife(rng, { eth: 'cina', gender: 'L' });
  assert.equal(byId.berkhatan.when(boy), true);
  assert.equal(byId.berkhatan.when(girl), false);
  assert.equal(byId.berkhatan.when(other), false);
  assert.equal(byId['puasa-penuh'].when(other), false);
  // A teen's year brings these events often enough.
  let teen = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const r = rngOf(seed);
    const s = newLife(r, {});
    s.age = 13;
    s.edu.stage = 'menengah';
    ageUp(s, r);
    if (s.pending?.kind === 'event' && byId[s.pending.id].min >= 10) teen++;
  }
  assert.ok(teen > 15, `${teen} teen events`);
});

test('Al-Fatihah only in a Melayu life, also in a diary saved before the change', () => {
  const old = 'Bapa anda, Ravi, meninggal dunia pada usia 80 tahun. Al-Fatihah.';
  const india = tidySaved({ eth: 'india', log: [{ text: old }] });
  assert.equal(india.log[0].text, 'Bapa anda, Ravi, meninggal dunia pada usia 80 tahun. Semoga bersemadi dengan aman.');
  const melayu = tidySaved({ eth: 'melayu', log: [{ text: old }] });
  assert.equal(melayu.log[0].text, old);
});

test('the teen years bring today\'s issues: scams, AI, screens, SPM stress, the first vote', () => {
  const byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
  for (const id of ['akaun-keldai', 'top-up-game', 'ai-kerja-sekolah', 'deepfake', 'buli-siber', 'kenalan-maya',
    'stres-spm', 'tak-ambil-spm', 'jerebu', 'skrin-lewat', 'judi-online', 'telefon-baharu', 'undi-pertama']) {
    assert.ok(byId[id], id);
    assert.ok(byId[id].min >= 12 && byId[id].max <= 21, id);
  }
  const rng = rngOf(14);
  const s = newLife(rng, {});
  s.age = 16;
  s.edu.stage = 'menengah';
  assert.equal(byId['stres-spm'].when(s), true);
  s.edu.stage = 'tamat';
  assert.equal(byId['stres-spm'].when(s), false); // school-only worries end with school
  // Buy-now-pay-later turns a minor away; an adult pays.
  s.age = 17;
  s.money = 0;
  s.pending = { kind: 'event', id: 'telefon-baharu' };
  choose(s, 0, rng);
  assert.equal(s.money, 0);
  assert.match(s.log.at(-1).text, /bawah 18/);
  s.age = 19;
  s.money = 3000;
  s.pending = { kind: 'event', id: 'telefon-baharu' };
  choose(s, 0, rng);
  assert.equal(s.money, 1200);
});

test('a wallet handed in sometimes brings a reward from its owner', () => {
  let rewarded = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const rng = rngOf(seed);
    const s = newLife(rng, {});
    s.age = 30;
    s.money = 1000;
    s.pending = { kind: 'event', id: 'dompet' };
    choose(s, 0, rng);
    const got = s.money - 1000;
    if (got > 0) {
      rewarded++;
      assert.ok(got >= 50 && got <= 200 && got % 10 === 0, `RM${got}`);
      assert.match(s.log.at(-1).text, new RegExp(`RM${got}`));
    }
  }
  assert.ok(rewarded > 20 && rewarded < 50, `${rewarded} rewards`);
});

test('love: matched, dating, a wedding of three sizes, quarrels, divorce, and an ex who returns', () => {
  const byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
  const rng = rngOf(77);
  const s = newLife(rng, { eth: 'melayu', gender: 'L' });
  s.age = 28;
  assert.equal(byId.dijodohkan.when(s), true);
  assert.equal(byId.langsung.when(s), false);
  const p = meetPartner(s, rng);
  assert.equal(p.role, 'Kekasih');
  assert.equal(byId.dijodohkan.when(s), false);
  assert.equal(byId.langsung.when(s), false); // not yet a year together
  s.age += 1;
  assert.equal(byId.langsung.when(s), true);
  s.money = 30000;
  s.pending = { kind: 'event', id: 'langsung' };
  choose(s, 0, rng); // the big wedding
  assert.equal(s.money, 5000);
  assert.equal(partner(s).married, true);
  assert.equal(partner(s).role, partner(s).gender === 'P' ? 'Isteri' : 'Suami');
  assert.match(s.log.at(-1).text, /Merisik/);
  assert.equal(byId['krisis-rumah-tangga'].when(s), false); // a fresh marriage, bond 100
  partner(s).bond = 30;
  assert.equal(byId['krisis-rumah-tangga'].when(s), true);
  // Asking for a divorce: court fees, and the partner becomes the ex.
  const name = partner(s).name;
  s.pending = { kind: 'event', id: 'krisis-rumah-tangga' };
  choose(s, 2, rng);
  assert.equal(partner(s), null);
  assert.equal(s.money, 5000 - DIVORCE_COST);
  assert.equal(s.divorces, 1);
  assert.equal(s.ex.name, name);
  assert.match(s.log.at(-1).text, /Mahkamah Syariah/);
  // The ex comes back.
  assert.equal(byId['bekas-kembali'].when(s), true);
  s.pending = { kind: 'event', id: 'bekas-kembali' };
  choose(s, 0, rng);
  assert.equal(partner(s).name, name);
  assert.equal(partner(s).married, false);
  assert.equal(s.ex, null);
});

test('a neglected partner may leave on their own; a civil divorce for a non-Muslim marriage', () => {
  let left = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const rng = rngOf(seed);
    const s = newLife(rng, { eth: 'cina' });
    s.age = 30;
    s.money = 10000;
    meetPartner(s, rng);
    partner(s).eth = 'cina';
    marry(s, () => 0);
    partner(s).bond = LEAVE_BOND - 10;
    s.pending = null;
    s.stats.health = 100;
    ageUp(s, rng);
    if (!partner(s)) {
      left++;
      assert.ok(s.log.some((l) => /memfailkan perceraian di mahkamah sivil/.test(l.text)));
      assert.equal(s.divorces, 1);
    }
  }
  assert.ok(left > 5 && left < 25, `${left} left`);
  // The player's own break-up of a courtship costs nothing.
  const rng = rngOf(5);
  const s = newLife(rng, {});
  s.age = 25;
  s.money = 100;
  meetPartner(s, rng);
  breakUp(s);
  assert.equal(s.money, 100);
  assert.ok(s.ex);
});

test('sudden deaths: rare, Malaysian, fitting the age and the state', () => {
  assert.ok(suddenChance(0) > 0 && suddenChance(3) > 0 && suddenChance(15) > suddenChance(10)); // children and teenagers too
  assert.ok(suddenChance(3) < 0.005);
  assert.ok(suddenChance(25) > suddenChance(10));
  // Every age has a cause that fits it, a baby's included.
  for (let age = 0; age <= 95; age++) assert.ok(SUDDEN_DEATHS.some(([, from, to, , where]) => age >= from && age <= to && !where), `no cause at ${age}`);
  assert.equal(suddenChance(40, 20), suddenChance(40) * 2); // poor health doubles it
  const always = () => 0; // a generator that always rolls the lowest
  for (const age of [6, 20, 45, 80]) {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = rngOf(seed);
      const cause = suddenDeath(age, 'Perak', 100, () => (rng() < 0.5 ? 0 : rng()));
      if (!cause) continue;
      const [, from, to, , where] = SUDDEN_DEATHS.find(([c]) => c === cause);
      assert.ok(age >= from && age <= to, `${cause} at ${age}`);
      assert.ok(!where, `${cause} in Perak`);
    }
  }
  assert.ok(suddenDeath(30, 'Selangor', 100, always)); // the lowest roll always dies
  // The crocodile only in Sabah or Sarawak.
  const seen = new Set();
  for (let seed = 1; seed <= 3000; seed++) {
    const rng = rngOf(seed);
    seen.add(suddenDeath(50, 'Sarawak', 100, () => (rng() < 0.5 ? 0 : rng())));
  }
  assert.ok([...seen].some((c) => c.includes('buaya')));
  // In whole lives some end suddenly, and the memorial gives the cause.
  const causes = new Set(SUDDEN_DEATHS.map(([c]) => c));
  let sudden = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const s = liveOut(newLife(rngOf(seed), {}), rngOf(seed + 1000));
    if (causes.has(s.cause)) {
      sudden++;
      assert.ok(s.log.at(-1).text.includes(s.cause));
    }
  }
  assert.ok(sudden > 15 && sudden < 80, `${sudden} sudden`);
});

test('illness by gender and age: no breast cancer in a man, no prostate cancer in a woman', () => {
  assert.equal(illChance(12), 0);
  assert.ok(illChance(60) > illChance(35));
  const count = (gender, eth, age) => {
    const n = {};
    for (let seed = 1; seed <= 2000; seed++) {
      const rng = rngOf(seed);
      const d = pickDisease({ gender, eth, age, conditions: [] }, rng);
      n[d.id] = (n[d.id] ?? 0) + 1;
      assert.ok(age >= d.from, `${d.id} at ${age}`);
    }
    return n;
  };
  const men = count('L', 'melayu', 60);
  const women = count('P', 'melayu', 60);
  assert.equal(men['kanser-payudara'], undefined);
  assert.equal(men['kanser-serviks'], undefined);
  assert.equal(women['kanser-prostat'], undefined);
  assert.ok(women['kanser-payudara'] > 0);
  assert.ok(men.jantung > women.jantung); // heart disease: more in men
  assert.ok(men.copd > women.copd);
  assert.ok(count('L', 'cina', 60)['kanser-nasofarinks'] > (men['kanser-nasofarinks'] ?? 0));
  assert.equal(count('L', 'melayu', 32)['kanser-paru'], undefined); // lung cancer from 45
  // An illness never comes twice.
  const rng = rngOf(3);
  const s = { gender: 'P', eth: 'india', age: 70, conditions: DISEASES.filter((d) => d.id !== 'tibi').map((d) => ({ id: d.id })) };
  assert.equal(pickDisease(s, rng).id, 'tibi');
});

test('treatment: government or private, once a year; TB can be cured', () => {
  const rng = rngOf(8);
  const s = newLife(rng, { gender: 'L' });
  s.age = 40;
  s.money = 5000;
  s.conditions = [{ id: 'tibi', since: 40, treated: '' }];
  assert.equal(treat(s, 'kanser-paru', 'kerajaan').ok, false); // not ill with it
  assert.ok(treat(s, 'tibi', 'kerajaan').ok);
  assert.equal(s.money, 4950);
  assert.equal(treat(s, 'tibi', 'swasta').msg, 'Sudah dirawat tahun ini.');
  let cured = false;
  for (let i = 0; i < 10 && s.alive && !cured; i++) {
    s.pending = null;
    s.money = 5000;
    treat(s, 'tibi', 'swasta');
    ageUp(s, rng);
    cured = !s.conditions.some((c) => c.id === 'tibi');
  }
  assert.ok(cured || !s.alive);
  if (cured) assert.ok(s.log.some((l) => /bebas.*tibi/.test(l.text)));
  // A private hospital costs what a private hospital costs.
  s.conditions = [{ id: 'kanser-payudara', since: 40, treated: '' }];
  s.money = 1000;
  assert.match(treat(s, 'kanser-payudara', 'swasta').msg, /Perlu RM 40,000/);
  assert.ok(treat(s, 'kanser-payudara', 'kerajaan').ok);
  assert.equal(s.money, 500);
});

test('death by illness and by the leading causes for a man and a woman', () => {
  const ill = new Set(DISEASES.flatMap((d) => [d.cause].flat()));
  const old = new Set(OLD_AGE_CAUSES.flatMap(([c]) => [c].flat()));
  let byIllness = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const s = liveOut(newLife(rngOf(seed), {}), rngOf(seed + 500));
    if (ill.has(s.cause)) byIllness++;
    if (s.cause === 'Kanser payudara.' || s.cause === 'Kanser serviks.') assert.equal(s.gender, 'P');
    if (s.cause === 'Kanser prostat.') assert.equal(s.gender, 'L');
  }
  assert.ok(byIllness > 60, `${byIllness} of 300 by illness`);
  for (const g of ['L', 'P']) {
    const rng = rngOf(2);
    for (let i = 0; i < 50; i++) assert.ok(old.has(oldAgeCause(g, rng)));
  }
});

test('a heart death is told in different words, not always "jantung iskemia"', () => {
  const heart = DISEASES.find((d) => d.id === 'jantung').cause;
  assert.ok(Array.isArray(heart) && heart.length > 1);
  for (const c of [...DISEASES.flatMap((d) => [d.cause].flat()), ...OLD_AGE_CAUSES.flatMap(([c]) => [c].flat())]) {
    assert.match(c, /^[A-Z].*\.$/, c);
  }
  // Old age picks among them too.
  const seen = new Set();
  const rng = rngOf(9);
  for (let i = 0; i < 400; i++) seen.add(oldAgeCause('L', rng));
  for (const c of heart) assert.ok(seen.has(c), c);
  // And a death from the illness itself.
  const words = new Set();
  for (let seed = 1; seed <= 300 && words.size < 2; seed++) {
    const s = liveOut(newLife(rngOf(seed), {}), rngOf(seed + 500));
    if (heart.some((h) => s.cause === h || s.cause === h.replace(/\.$/, ', lewat dikesan.'))) words.add(s.cause);
  }
  assert.ok(words.size >= 2, [...words].join(' | '));
});

test('a found kitten or puppy is rare, and only to a home without a pet', () => {
  const byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
  assert.ok(byId['anak-kucing'].weight <= 0.1 && byId['anak-anjing'].weight <= 0.1);
  let found = 0;
  for (let seed = 1; seed <= 300; seed++) {
    liveOut(newLife(rngOf(seed), {}), rngOf(seed + 9000), () => 0, (x) => {
      if (x.pending?.kind === 'event' && x.pending.id.startsWith('anak-')) {
        found++;
        assert.equal(pets(x).filter((p) => p.alive).length, 0);
      }
    });
  }
  assert.ok(found / 300 < 1.2, `${found / 300} a life`); // it was 3.5 a life
  const rng = rngOf(4);
  const s = newLife(rng, { eth: 'cina' });
  s.age = 30;
  s.family = s.family.filter((p) => !p.species);
  assert.equal(byId['anak-kucing'].when(s), true);
  addPet(s, rng, 'kucing');
  assert.equal(byId['anak-kucing'].when(s), false);
  assert.equal(byId['anak-anjing'].when(s), false);
});

/** A married couple of this age, ready to plan a child. */
function couple(seed, opts = {}) {
  const rng = rngOf(seed);
  const s = newLife(rng, { gender: 'P', eth: 'melayu', ...opts });
  s.age = opts.age ?? 28;
  s.money = 100000;
  meetPartner(s, rng);
  marry(s, () => 0);
  return { s, rng };
}

test('planning a child: some couples never conceive; age lowers the chance', () => {
  assert.ok(conceiveChance(25) > conceiveChance(37));
  assert.ok(conceiveChance(42) > 0);
  assert.equal(conceiveChance(46), 0);
  let never = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const { s, rng } = couple(seed);
    for (let y = 0; y < 6; y++) {
      s.done = [];
      if (haveBaby(s, rng).ok) break;
    }
    const p = partner(s);
    if (!children(s).length) {
      never++;
      assert.equal(p.diagnosed, true); // three years without: the doctor says why
    }
    if (p.fertile === false) assert.equal(children(s).length, 0);
  }
  // Infertile couples, and a few fertile ones unlucky six years running.
  assert.ok(never / 400 > INFERTILE - 0.05 && never / 400 < INFERTILE + 0.08, `${never} of 400`);
});

test('prices rise by steps from 18 (or from where an heir starts), and the diary says so', () => {
  const s = newLife(rngOf(3), {});
  const gim = ACTIVITIES.find((a) => a.id === 'gim');
  Object.assign(s, { age: 18, money: 1e6 });
  assert.equal(activityCost(s, gim), gim.cost);
  s.age = 18 + PRICE_RISE.every - 1;
  assert.equal(activityCost(s, gim), gim.cost);
  s.edu.stage = 'tamat';
  ageUp(s, rngOf(4));
  assert.equal(priceSteps(s), 1);
  assert.equal(activityCost(s, gim), Math.round((gim.cost * (1 + PRICE_RISE.by)) / 10) * 10);
  assert.ok(s.log.some((l) => /Kos sara hidup meningkat/.test(l.text)));
  s.age = 70;
  assert.ok(activityCost(s, gim) > gim.cost * 2 && activityCost(s, gim) < gim.cost * 3);
  // Cars, houses and IVF rise the same way.
  const teres = HOMES.find((h) => h.id === 'teres');
  assert.equal(priceOf(s, teres), priced(s, teres.price));
  assert.ok(priceOf(s, teres) > teres.price * 2);
  assert.ok(ivfCost(s) > IVF_COST * 2);
  // An old save starts rising from where it is, with no sudden jump.
  const old = { ...s, priceFrom: undefined };
  delete old.priceFrom;
  tidySaved(old);
  assert.equal(activityCost(old, gim), gim.cost);
});

test('trying for a child is free; the birth is paid, even in debt', () => {
  for (const [cash, where] of [[-3000, 'kerajaan'], [0, 'kerajaan'], [BIRTH.swasta * 5, 'swasta']]) {
    for (let seed = 1; seed <= 40; seed++) {
      const { s, rng } = couple(seed, { age: 26 });
      partner(s).fertile = true;
      s.money = cash;
      const r = haveBaby(s, rng);
      if (!r.ok) {
        assert.equal(s.money, cash); // no baby, no bill
        continue;
      }
      assert.equal(birthAt({ ...s, money: cash }), where);
      assert.equal(s.money, cash - priced(s, BIRTH[where]));
      assert.match(s.log.at(-1).text, new RegExp(`hospital ${where}`));
      break;
    }
  }
});

test('without a child: IVF (costly, may fail) or adoption through JKM', () => {
  let ivfBabies = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const { s, rng } = couple(seed, { age: 30 });
    const p = partner(s);
    p.fertile = false;
    assert.equal(tryIvf(s, rng).ok, false); // not before the diagnosis
    for (let y = 0; y < 3; y++) {
      s.done = [];
      assert.equal(haveBaby(s, rng).ok, false);
    }
    assert.equal(p.diagnosed, true);
    assert.match(s.log.at(-1).text, /sukar mendapat zuriat/);
    s.done = [];
    const money = s.money;
    const born = tryIvf(s, rng).ok;
    if (born) ivfBabies++;
    const fee = ivfCost(s);
    assert.equal(s.money, money - fee - (born ? priced(s, BIRTH[birthAt({ ...s, money: money - fee })]) : 0));
    assert.match(tryIvf(s, rng).msg, /Sudah merancang/); // once a year
  }
  assert.ok(ivfBabies > 50 && ivfBabies < 110, `${ivfBabies} IVF babies of 200`);
  // Adoption: a small child, "binti/bin Abdullah" in a Melayu home.
  let adopted = null;
  for (let seed = 1; !adopted && seed <= 20; seed++) {
    const { s, rng } = couple(seed);
    partner(s).diagnosed = true;
    const r = adopt(s, rng);
    assert.equal(s.money, 100000 - 8000 - ADOPT_COST);
    if (r.ok) adopted = children(s)[0];
  }
  assert.ok(adopted.age <= 3);
  assert.match(adopted.name, /(bin|binti) Abdullah$/);
});

test('no new child (born, IVF or adopted) while a child is under a year old', () => {
  const { s, rng } = couple(1);
  partner(s).diagnosed = true;
  s.family.push({ id: 'pb', role: 'Anak lelaki', name: 'Bayi', gender: 'L', age: 0, alive: true, bond: 100 });
  assert.equal(hasInfant(s), true);
  const money = s.money;
  for (const tryChild of [haveBaby, tryIvf, adopt]) {
    s.done = [];
    assert.match(tryChild(s, rng).msg, /Bayi masih kecil/);
  }
  assert.equal(children(s).length, 1);
  assert.equal(s.money, money); // nothing paid for IVF or adoption
  s.family.at(-1).age = 1; // a year on
  assert.equal(hasInfant(s), false);
  s.done = [];
  assert.doesNotMatch(haveBaby(s, rng).msg, /Bayi masih kecil/);
});

test('a partner sometimes makes a fuss: raya, unanswered messages, the phone, chores, a gift', () => {
  const byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
  const fusses = ['raya-kampung-siapa', 'tak-balas-mesej', 'asyik-telefon', 'kerja-rumah-tangga', 'lepak-kawan',
    'hadiah-mahal', 'lupa-hari-jadi', 'merajuk', 'cemburu-like'];
  const rng = rngOf(21);
  const s = newLife(rng, { gender: 'L' });
  s.age = 30;
  s.money = 20000;
  for (const id of fusses) assert.equal(byId[id].when(s), false, `${id} without a partner`);
  meetPartner(s, rng);
  assert.equal(byId['raya-kampung-siapa'].when(s), false); // married couples only
  assert.equal(byId.merajuk.when(s), false); // sulks when the bond has worn
  partner(s).bond = 60;
  assert.equal(byId.merajuk.when(s), true);
  marry(s, () => 0);
  assert.equal(byId['raya-kampung-siapa'].when(s), true);
  // Soothing helps, brushing it off hurts.
  const bondAfter = (id, i) => {
    const r = rngOf(5);
    const t = newLife(r, {});
    t.age = 30;
    t.money = 5000;
    meetPartner(t, r);
    marry(t, () => 0);
    partner(t).bond = 60;
    t.pending = { kind: 'event', id };
    choose(t, i, r);
    return partner(t).bond;
  };
  assert.ok(bondAfter('merajuk', 0) > 60);
  assert.ok(bondAfter('merajuk', 2) < 60);
  assert.ok(bondAfter('asyik-telefon', 1) < 60);
  assert.ok(bondAfter('kerja-rumah-tangga', 0) > 60);
});

test('misfortune: robbery, a stabbing, a fire, a stolen car; a reckless choice can cost the life', () => {
  const byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
  for (const id of ['hujan-motosikal', 'buli-jalan-raya', 'ragut', 'samun-atm', 'pergaduhan-pasar-malam', 'kebakaran-rumah',
    'pecah-rumah', 'kereta-dicuri', 'keracunan-makanan', 'jatuh-bilik-air']) {
    assert.ok(byId[id], id);
    assert.ok(byId[id].weight < 1, `${id} is rare`);
  }
  // Fighting back at the ATM: some die of it, the event written before the death.
  let died = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const rng = rngOf(seed);
    const s = newLife(rng, {});
    s.age = 35;
    s.money = 5000;
    s.pending = { kind: 'event', id: 'samun-atm' };
    choose(s, 1, rng);
    if (!s.alive) {
      died++;
      assert.equal(s.cause, 'Ditikam ketika disamun di mesin ATM.');
      assert.match(s.log.at(-2).text, /Disamun di mesin ATM/);
      assert.match(s.log.at(-1).text, /meninggal dunia/);
    }
  }
  assert.ok(died > 10 && died < 50, `${died} of 400`);
  // Handing the money over is almost always survived.
  let handedOver = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const rng = rngOf(seed);
    const s = newLife(rng, {});
    s.age = 35;
    s.pending = { kind: 'event', id: 'samun-atm' };
    choose(s, 0, rng);
    if (!s.alive) handedOver++;
  }
  assert.ok(handedOver < died / 3, `${handedOver} handing over vs ${died} fighting back`);
  // A fire damages an owned house; a stolen car claimed on insurance is gone, paid at 70%.
  const rng = rngOf(3);
  const s = newLife(rng, {});
  s.age = 40;
  s.money = 2000000;
  buy(s, 'home', 'teres');
  s.license = true;
  buy(s, 'vehicle', 'kecil');
  const house = s.owned.homes[0].value;
  s.pending = { kind: 'event', id: 'kebakaran-rumah' };
  choose(s, 0, rng);
  assert.equal(s.owned.homes[0].value, Math.round(house * 0.6));
  const car = s.owned.vehicles[0];
  const money = s.money;
  s.pending = { kind: 'event', id: 'kereta-dicuri' };
  choose(s, 1, rng);
  assert.equal(s.owned.vehicles.length, 0);
  assert.equal(s.money, money + Math.round(car.value * 0.7));
});

test('the rain on a motorcycle needs a motorcycle; even the safe choice is not quite safe', () => {
  const byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
  const rng = rngOf(6);
  const s = newLife(rng, {});
  s.age = 25;
  s.money = 100000;
  assert.equal(byId['hujan-motosikal'].when(s), false);
  s.license = true;
  buy(s, 'vehicle', 'kecil');
  assert.equal(byId['hujan-motosikal'].when(s), false); // a car is not a motorcycle
  buy(s, 'vehicle', 'kapcai');
  assert.equal(byId['hujan-motosikal'].when(s), true);
  // The safe way out: rarely fatal, far less than the reckless one.
  const deaths = (id, i, seeds = 3000) => {
    let n = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      const r = rngOf(seed);
      const t = newLife(r, {});
      t.age = 70;
      t.money = 10000;
      t.pending = { kind: 'event', id };
      choose(t, i, r);
      if (!t.alive) n++;
    }
    return n / seeds;
  };
  for (const [id, safe, risky] of [['samun-atm', 0, 1], ['pergaduhan-pasar-malam', 1, 0], ['jatuh-bilik-air', 0, 1], ['denggi', 0, 1]]) {
    const a = deaths(id, safe);
    const b = deaths(id, risky);
    assert.ok(a > 0 && a < 0.04, `${id} safe: ${a}`);
    assert.ok(b > a * 1.5, `${id} risky ${b} vs safe ${a}`);
  }
});

test('weather and the road are a gamble: a tree on the car, on you, or nothing', () => {
  const byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
  const rng = rngOf(8);
  const s = newLife(rng, {});
  s.age = 30;
  s.money = 1000000;
  for (const id of ['ribut-pokok-kereta', 'banjir-kilat-jalan', 'mengantuk-memandu', 'lubang-jalan', 'cerun-retak']) {
    assert.equal(byId[id].when(s), false, `${id} needs something to lose`);
  }
  s.license = true;
  buy(s, 'vehicle', 'kecil');
  assert.equal(byId['lubang-jalan'].when(s), false); // the pothole is a rider's
  buy(s, 'vehicle', 'kapcai');
  buy(s, 'home', 'flat');
  for (const id of ['ribut-pokok-kereta', 'banjir-kilat-jalan', 'mengantuk-memandu', 'lubang-jalan', 'cerun-retak']) {
    assert.equal(byId[id].when(s), true, id);
  }
  // Leaving the car under the tree: wrecked, dented or untouched, by luck alone.
  const seen = { wrecked: 0, dented: 0, fine: 0 };
  for (let seed = 1; seed <= 300; seed++) {
    const r = rngOf(seed);
    const t = newLife(r, {});
    t.age = 30;
    t.money = 100000;
    t.license = true;
    buy(t, 'vehicle', 'hatch');
    t.pending = { kind: 'event', id: 'ribut-pokok-kereta' };
    choose(t, 1, r);
    assert.ok(t.alive); // the car takes it, not you
    const car = t.owned.vehicles[0];
    if (!car) seen.wrecked++;
    else if (car.value < priceOf(t, VEHICLES.find((v) => v.id === 'hatch'))) seen.dented++;
    else seen.fine++;
  }
  assert.ok(seen.wrecked > 15 && seen.dented > 30 && seen.fine > 150, JSON.stringify(seen));
  // Running out to move it: you risk yourself instead, and the car is never hit.
  let hurt = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const r = rngOf(seed);
    const t = newLife(r, {});
    t.age = 30;
    t.money = 100000;
    t.license = true;
    buy(t, 'vehicle', 'hatch');
    const health = t.stats.health;
    t.pending = { kind: 'event', id: 'ribut-pokok-kereta' };
    choose(t, 0, r);
    assert.equal(t.owned.vehicles[0].value, priceOf(t, VEHICLES.find((v) => v.id === 'hatch')));
    if (!t.alive || t.stats.health < health) hurt++;
  }
  assert.ok(hurt > 10 && hurt < 60, `${hurt} hurt`);
});

// ---------- habits, the licence, loans, the stream and the wasiat ----------

/** An adult at `age` in work: a salesperson, or a teacher (a civil servant, LPPSA) with `gov`. */
function worker(seed, age, gov = false) {
  const rng = rngOf(seed);
  const s = newLife(rng, {});
  s.age = age;
  s.money = 100000;
  const job = gov ? 'cikgu' : 'jurujual';
  s.job = { id: job, title: 'x', org: 'x', salary: 5000, years: 3, promoted: false };
  s.edu.stage = 'tamat';
  return { s, rng };
}

/** Ages `s` a year, with no question of the year left over to stop the next. */
/** Answers every question waiting (the first choice), as the player must before acting. */
function answerAll(s, rng) {
  while (s.alive && s.pending) choose(s, 0, rng);
}

function year(s, rng) {
  s.pending = null;
  s.stats.health = 100;
  ageUp(s, rng);
  return s;
}

test('habits fade a little every year: sugar and lungs heal, fitness drops from 30', () => {
  const { s, rng } = worker(1, 34);
  Object.assign(s.habits, { sugar: 30, lung: 20, debt: 30, fitness: 40, saving: 30 });
  year(s, rng);
  assert.equal(s.habits.sugar, 28);
  assert.equal(s.habits.lung, 19);
  assert.equal(s.habits.debt, 26);
  assert.equal(s.habits.fitness, 38);
  assert.equal(s.habits.saving, 29);
  s.smoker = true;
  year(s, rng);
  assert.equal(s.habits.lung, 25); // a smoker's lungs only get worse
});

test('the age-40 check-up tells you what the habits are doing', () => {
  const { s, rng } = worker(2, 39);
  s.habits.sugar = 80;
  year(s, rng);
  assert.ok(s.log.some((l) => /Saringan kesihatan umur 40/.test(l.text) && /pra-diabetes/.test(l.text)));
});

test('years of sweet drinks bring diabetes after 40, and none before', () => {
  const young = worker(3, 30);
  young.s.habits.sugar = 100;
  for (let i = 0; i < 8; i++) { young.s.habits.sugar = 100; year(young.s, young.rng); }
  assert.ok(!young.s.conditions.some((c) => c.id === 'kencing-manis' && c.since < 40));
  let ill = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { s, rng } = worker(seed, 45);
    for (let i = 0; i < 10 && s.alive; i++) { s.habits.sugar = 90; year(s, rng); }
    if (s.conditions.some((c) => c.id === 'kencing-manis')) ill++;
  }
  assert.ok(ill >= 30, `${ill}/40`);
});

test('deep in debt, the name goes on CTOS/CCRIS: no loans, until the debt comes down', () => {
  const { s, rng } = worker(4, 30);
  s.license = true;
  s.habits.debt = 80;
  year(s, rng);
  s.pending = null; // the year's question, if any, is not this test's
  assert.equal(s.blacklist, true);
  assert.match(buyOnLoan(s, 'vehicle', 'kecil').msg, /CTOS/);
  s.habits.debt = 10;
  year(s, rng);
  s.pending = null; // the year's question, if any, is not this test's
  assert.equal(s.blacklist, false);
  assert.equal(buyOnLoan(s, 'vehicle', 'kecil').ok, true);
});

test('saving all life makes a T20 pensioner; a hundred years is a centenary', () => {
  const { s, rng } = worker(5, 59);
  s.cls = 'B40';
  s.asb = 600000;
  s.habits.saving = 90;
  year(s, rng);
  assert.equal(s.cls, 'T20');
  assert.ok(s.log.some((l) => /pesara T20/.test(l.text)));
  const old = worker(6, 99);
  year(old.s, old.rng);
  if (old.s.alive) assert.ok(old.s.log.some((l) => /Seabad/.test(l.text)));
});

test('the JPJ test: from 17, once a year, and a car needs the licence', () => {
  const { s, rng } = worker(7, 16);
  assert.equal(takeLicense(s, rng).ok, false);
  s.age = 25;
  assert.match(buy(s, 'vehicle', 'kecil').msg, /lesen/);
  s.stats.smarts = 100;
  let tries = 0;
  while (!s.license && tries < 20) {
    s.done = [];
    const money = s.money;
    takeLicense(s, rng);
    assert.equal(s.money, money - LICENSE_COST);
    tries++;
  }
  assert.equal(s.license, true);
  assert.equal(takeLicense(s, rng).ok, false);
  s.license = false;
  s.done = [];
  takeLicense(s, rng);
  assert.match(takeLicense(s, rng).msg, /tahun ini/);
});

test('a loan: 10% down, the rest with profit over the years, cheaper on LPPSA for a civil servant', () => {
  const home = HOMES.find((h) => h.id === 'teres');
  const bank = worker(8, 30).s;
  const money = bank.money;
  assert.equal(buyOnLoan(bank, 'home', 'teres').ok, true);
  const price = priceOf(bank, home);
  const down = Math.round(price * 0.1);
  assert.equal(bank.money, money - down);
  assert.equal(bank.loan, Math.round((price - down) * LOAN_RATE.bank));
  assert.equal(bank.loanPay, Math.round(bank.loan / LOAN_YEARS.home));
  assert.equal(bank.owned.homes.length, 1);
  const civil = worker(8, 30, true).s;
  buyOnLoan(civil, 'home', 'teres');
  assert.ok(civil.loan < bank.loan);
  assert.ok(civil.log.at(-1).text.includes('LPPSA'));
  // The net worth counts the loan; selling pays the bank first.
  assert.equal(netWorth(bank), bank.money + bank.asb + bank.kwsp - bank.debt - bank.loan + price);
  const before = bank.money;
  sell(bank, 'home', 0);
  assert.equal(bank.money, before + price - Math.min(price, Math.round((price - down) * LOAN_RATE.bank)));
  assert.equal(bank.loan, Math.max(0, Math.round((price - down) * LOAN_RATE.bank) - price));
});

test('a loan needs a job and a deposit, and the yearly instalments clear it in LOAN_YEARS', () => {
  const { s, rng } = worker(9, 30);
  s.license = true;
  s.job = null;
  assert.match(buyOnLoan(s, 'vehicle', 'kecil').msg, /gaji/);
  s.job = { id: 'jurujual', title: 'x', org: 'x', salary: 5000, years: 3, promoted: false };
  s.money = 0;
  assert.match(buyOnLoan(s, 'vehicle', 'kecil').msg, /deposit/);
  s.money = 100000;
  buyOnLoan(s, 'vehicle', 'kecil');
  let years = 0;
  while (s.loan > 0 && years < 20) { s.money = 100000; year(s, rng); years++; }
  assert.ok(Math.abs(years - LOAN_YEARS.vehicle) <= 1, `${years}`);
  assert.equal(s.loanPay, 0);
});

test('the Form 4 stream sets the SPM subjects', () => {
  const rng = rngOf(10);
  const s = newLife(rng, { eth: 'cina' });
  s.stats.smarts = 90; // would be science without a choice
  s.edu.stream = 'akaun';
  const names = sitSpm(s, rng).grades.map(([sub]) => sub);
  assert.ok(names.includes('Prinsip Perakaunan'));
  assert.ok(!names.includes('Fizik'));
  assert.ok(names.includes('Pendidikan Moral'));
});

test('a wasiat keeps more of the estate for the heirs', () => {
  const { s } = worker(11, 70);
  s.money = 100000;
  const without = estate(s);
  s.will = true;
  assert.ok(estate(s) > without);
});

test('life-stage events wait for their moment', () => {
  const { s } = worker(12, 30);
  const fits = (id) => { const e = eventById(id); return s.age >= e.min && s.age <= e.max && (!e.when || e.when(s)); };
  s.license = true;
  assert.equal(fits('lesen-jpj'), false);
  s.license = false;
  assert.equal(fits('lesen-jpj'), true);
  assert.equal(fits('berhenti-merokok'), false);
  s.smoker = true;
  assert.equal(fits('berhenti-merokok'), true);
  assert.equal(fits('mds'), false);
  s.eth = 'cina';
  s.age = 50;
  assert.equal(fits('umrah-haji'), false);
  s.will = false;
  assert.equal(fits('wasiat'), false); // from 55
  s.age = 60;
  assert.equal(fits('wasiat'), true);
  s.will = true;
  assert.equal(fits('wasiat'), false);
  s.retired = false;
  assert.equal(fits('aktiviti-komuniti'), false);
});

test('the first car and the first house go on a loan from an event', () => {
  const { s, rng } = worker(13, 26);
  s.license = true;
  s.money = 10000;
  s.pending = { kind: 'event', id: 'kereta-pertama' };
  choose(s, 1, rng);
  assert.equal(s.owned.vehicles.length, 1);
  assert.ok(s.loan > 0);
  const { s: t, rng: r } = worker(14, 30, true);
  t.pending = { kind: 'event', id: 'rumah-pertama' };
  choose(t, 0, r);
  assert.equal(t.owned.homes.length, 1);
  assert.ok(t.log.some((l) => l.text.includes('LPPSA')));
});

// ---------- activities: the healthy and the risky ----------

test('every activity runs for a life old enough, keeps stats in range, and is once a year', () => {
  for (const a of ACTIVITIES) {
    for (let seed = 1; seed <= 30; seed++) {
      const { s, rng } = worker(seed, Math.max(a.min, 25));
      s.eth = 'cina';
      s.smoker = true; // so the quit programme shows
      s.owned.vehicles.push({ id: 'kapcai', name: 'Motosikal kapcai', value: 6500, upkeep: 400 });
      const r = activity(s, a.id, rng);
      assert.ok(r.ok, `${a.id}: ${r.msg}`);
      assert.ok(r.msg.length > 2, a.id);
      for (const v of Object.values(s.stats)) assert.ok(v >= 0 && v <= 100, a.id);
      if (s.alive) assert.equal(activity(s, a.id, rng).ok, false, a.id);
      else assert.ok(s.cause, a.id);
    }
  }
});

test('the activities come in two kinds, and every risky one names its risk', () => {
  for (const a of ACTIVITIES) {
    assert.ok(['sihat', 'risiko'].includes(a.kind), a.id);
    if (a.kind === 'risiko') assert.ok(a.risk, a.id);
  }
  assert.ok(ACTIVITIES.filter((a) => a.kind === 'risiko').length >= 8);
});

test('4D is not for a Muslim; illegal racing needs a motorcycle and has an age limit', () => {
  const { s, rng } = worker(20, 30);
  s.eth = 'melayu';
  assert.ok(!activitiesFor(s).some((a) => a.id === 'ekor'));
  assert.equal(activity(s, 'ekor', rng).ok, false);
  assert.equal(activityText(s, ACTIVITIES.find((a) => a.id === 'ibadat')).name, 'Kuliah di masjid');
  s.eth = 'india';
  assert.ok(activitiesFor(s).some((a) => a.id === 'ekor'));
  const race = ACTIVITIES.find((a) => a.id === 'lumba');
  assert.equal(activityBlock(s, race), 'Perlu motosikal');
  s.owned.vehicles.push({ id: 'kapcai', name: 'Motosikal kapcai', value: 6500, upkeep: 400 });
  assert.equal(activityBlock(s, race), '');
  s.age = 45;
  assert.match(activityBlock(s, race), /40/);
});

test('the temptations feed the hidden habits', () => {
  const { s, rng } = worker(21, 25);
  activity(s, 'air-manis', rng);
  assert.equal(s.habits.sugar, 15);
  activity(s, 'shopping', rng);
  assert.equal(s.habits.debt, 10);
  activity(s, 'masak', rng);
  assert.equal(s.habits.sugar, 7);
  let smokers = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const w = worker(seed, 25);
    activity(w.s, 'vape', w.rng);
    assert.ok(w.s.habits.lung >= 12);
    if (w.s.smoker) smokers++;
  }
  assert.ok(smokers > 5 && smokers < 28, `${smokers}`);
  // A way out: the quit programme, only for a smoker, works in about a third of years.
  const quit = ACTIVITIES.find((a) => a.id === 'henti-rokok');
  assert.ok(quit.hide({ smoker: false }) && !quit.hide({ smoker: true }));
  let quitters = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const w = worker(seed, 30);
    w.s.smoker = true;
    activity(w.s, 'henti-rokok', w.rng);
    if (!w.s.smoker) quitters++;
  }
  assert.ok(quitters > 20 && quitters < 50, `${quitters} quit`);
});

test('gambling loses money over time, and illegal racing can kill', () => {
  let net = 0;
  let deaths = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const g = worker(seed, 30);
    const before = g.s.money;
    activity(g.s, 'judi', g.rng);
    net += g.s.money - before;
    const r = worker(seed, 20);
    r.s.owned.vehicles.push({ id: 'kapcai', name: 'Motosikal kapcai', value: 6500, upkeep: 400 });
    activity(r.s, 'lumba', r.rng);
    if (!r.s.alive) deaths++;
  }
  assert.ok(net < 0, `${net}`);
  assert.ok(deaths >= 2 && deaths <= 20, `${deaths}`);
});

// ---------- TB and the cancers: a sign first, then stages ----------

test('TB and every cancer come in stages with an early and a late sign', () => {
  for (const d of DISEASES.filter((x) => x.id === 'tibi' || x.id.startsWith('kanser'))) {
    assert.ok(d.stages >= 3, d.id);
    assert.equal(d.signs.length, 2, d.id);
  }
  assert.equal(STAGE.risk[1], 0); // the first stage never kills
  for (let k = 1; k < 4; k++) {
    assert.ok(STAGE.cure[k] > STAGE.cure[k + 1]);
    assert.ok(STAGE.risk[k] < STAGE.risk[k + 1]);
  }
});

test('a cancer shows only a sign until a doctor names it; then it can be treated', () => {
  const { s, rng } = worker(30, 50);
  s.conditions.push({ id: 'kanser-payudara', since: 50, treated: '', stage: 1, known: false });
  assert.equal(signOf(s.conditions[0]), 'Ada ketulan kecil tanpa rasa sakit di payudara');
  assert.match(treat(s, 'kanser-payudara', 'kerajaan').msg, /doktor/);
  const money = s.money;
  assert.ok(checkUp(s, 'kanser-payudara', () => 0).ok); // the clinic sees it
  assert.equal(s.money, money - STAGE.check);
  assert.equal(s.conditions[0].known, true);
  assert.match(s.log.at(-1).text, /Kanser payudara, tahap 1/);
  assert.match(s.log.at(-1).text, /Dikesan awal/);
  assert.equal(checkUp(s, 'kanser-payudara', () => 0).ok, false);
  assert.ok(treat(s, 'kanser-payudara', 'kerajaan').ok);
  assert.equal(stageLabel({ id: 'tibi', stage: 2 }), 'aktif');
});

test('left alone, a cancer moves on a stage and the sign gets worse', () => {
  const { s, rng } = worker(31, 50);
  s.conditions.push({ id: 'kanser-paru', since: 50, treated: '', stage: 1, known: false });
  for (let i = 0; i < 12 && s.alive && s.conditions.length; i++) year(s, rng);
  const c = s.conditions.find((x) => x.id === 'kanser-paru');
  if (c) assert.ok(c.stage >= 3, `${c.stage}`);
  assert.ok(s.log.some((l) => /Tanda amaran makin teruk/.test(l.text)) || !s.alive);
});

test('the clinic and the check-up at 40 name an illness that only showed signs', () => {
  const { s, rng } = worker(32, 39);
  s.conditions.push({ id: 'tibi', since: 38, treated: '', stage: 1, known: false });
  year(s, rng);
  assert.ok(s.conditions.every((c) => c.known !== false));
  assert.ok(s.log.some((l) => /Saringan umur 40: doktor sahkan \*Tibi\*/.test(l.text)));
  const k = worker(33, 55);
  k.s.conditions.push({ id: 'kanser-prostat', since: 54, treated: '', stage: 2, known: false });
  activity(k.s, 'klinik', k.rng);
  assert.equal(k.s.conditions[0].known, true);
});

test('nobody dies of TB or a cancer without a sign at least a year before', () => {
  let staged = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const rng = rngOf(seed * 31);
    const s = liveOut(newLife(rng, {}), rng);
    if (!/^(Kanser|Tibi)/.test(s.cause)) continue;
    staged++;
    const sign = s.log.find((l) => /Tanda awal/.test(l.text));
    assert.ok(sign, `seed ${seed}: ${s.cause}`);
    assert.ok(sign.age < s.age, `seed ${seed}`);
  }
  assert.ok(staged > 0);
});

test('an old save: TB or a cancer in it is known and at stage 2', () => {
  const { s } = worker(34, 60);
  s.conditions = [{ id: 'kanser-kolorektal', since: 55, treated: '' }, { id: 'darah-tinggi', since: 50, treated: '' }];
  tidySaved(s);
  assert.equal(s.conditions[0].stage, 2);
  assert.equal(s.conditions[0].known, true);
  assert.equal(s.conditions[1].stage, undefined);
});

// ---------- plug-ins: every entry in every list keeps to its shape ----------
// A new event (events.js), activity (aktiviti.js), kesan-akibat rule or old-age change
// (kesan.js), habit or illness (data.js) is checked here without a new test.

const unique = (list, what) => {
  const ids = list.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, `${what}: an id used twice`);
};

test('plug-ins: ids are unique in every list', () => {
  unique(EVENTS, 'EVENTS');
  unique(ACTIVITIES, 'ACTIVITIES');
  unique(ACTIVITY_KINDS, 'ACTIVITY_KINDS');
  unique(KESAN, 'KESAN');
  unique(PANJANG_UMUR, 'PANJANG_UMUR');
  unique(HABITS, 'HABITS');
  unique(DISEASES, 'DISEASES');
});

test('plug-ins: every h.<helper> that events, activities and rules call exists', () => {
  const { s, rng } = worker(40, 30);
  const h = helpers(s, rng);
  for (const file of ['events.js', 'aktiviti.js', 'kesan.js', 'takdir.js']) {
    const src = readFileSync(new URL(`../js/${file}`, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    for (const [, name] of src.matchAll(/\bh\.([a-zA-Z]+)\(/g)) assert.equal(typeof h[name], 'function', `${file}: h.${name}`);
  }
});

/**
 * Lives for the rules to fire on: a healthy saver, one deep in debt, one bankrupt, one whose
 * debts are behind them but still on CTOS. A new rule
 * that fits none of them needs a setup here.
 */
const RULE_SETUPS = [
  (s) => {
    Object.assign(s.habits, { sugar: 90, lung: 90, debt: 90, fitness: 90, saving: 90 });
    s.asb = 600000;
    s.conditions.push({ id: 'kencing-manis', since: s.age - 5, treated: '' });
  },
  (s) => {
    s.license = true;
    s.money = 300000; // the deposits at today's prices, up to 70
    buyOnLoan(s, 'vehicle', 'kecil');
    buyOnLoan(s, 'home', 'teres');
    Object.assign(s, { money: -150000, arrears: 3, redYears: 4, along: { owed: 20000 } });
    s.family.push({ id: 'pasangan', role: 'Kekasih', name: 'Aina', gender: 'P', age: s.age, alive: true, bond: 60, married: false, since: s.age - 2 });
  },
  (s) => {
    Object.assign(s, { bankrupt: { since: s.age - 3 }, blacklist: true, akpk: { owed: 10000, years: 1 } });
    s.habits.debt = 0;
  },
  (s) => {
    s.blacklist = true;
    s.habits.debt = 0;
  },
  // Takdir (takdir.js): a life in each future's post, every tendency strong, a doubtful name.
  ...JOBS.filter((j) => j.destiny).map((j) => (s) => {
    s.job = { id: j.id, title: j.title, org: j.org, salary: j.salary, years: 4, promoted: false };
    s.path = Object.fromEntries(TRACKS.map((x) => [x.id, 80]));
    Object.assign(s, { followers: 100000, karma: 20 });
    s.stats.smarts = 50;
  }),
];

test('plug-ins: every kesan-akibat rule has its shape, and runs on a life it fits', () => {
  for (const r of KESAN) {
    assert.equal(typeof r.do, 'function', r.id);
    if (r.when) assert.equal(typeof r.when, 'function', r.id);
    if (r.min != null && r.max != null) assert.ok(r.min <= r.max, r.id);
    if (r.chance != null) assert.ok(typeof r.chance === 'function' || (r.chance >= 0 && r.chance <= 1), r.id);
    let fired = 0;
    for (const setup of RULE_SETUPS) {
      for (let seed = 1; seed <= 3; seed++) {
        const { s, rng } = worker(seed, Math.max(r.min ?? 45, Math.min(r.max ?? 70, 70)));
        setup(s);
        const h = helpers(s, rng);
        if (r.when && !r.when(s, h)) continue;
        if (typeof r.chance === 'function') assert.ok(Number.isFinite(r.chance(s)), r.id);
        r.do(h, s);
        fired++;
        for (const v of Object.values(s.stats)) assert.ok(Number.isInteger(v) && v >= 0 && v <= 100, r.id);
        assert.ok(Number.isFinite(s.money), r.id);
      }
    }
    assert.ok(fired > 0, `${r.id} fits none of RULE_SETUPS`);
  }
  for (const m of PANJANG_UMUR) {
    assert.equal(typeof m.when, 'function', m.id);
    assert.ok(m.times != null || m.plus != null, m.id);
  }
});

test('plug-ins: every habit drifts by a number and sits on the 0 to 100 scale', () => {
  for (const x of HABITS) {
    assert.ok(x.name, x.id);
    assert.ok(x.warn > 0 && x.warn < 100, x.id);
    assert.ok((x.start ?? 0) >= 0 && (x.start ?? 0) <= 100, x.id);
    assert.equal(typeof x.bad, 'boolean', x.id);
    for (const age of [5, 30, 70]) {
      const { s } = worker(41, age);
      assert.ok(Number.isFinite(x.drift(s)), x.id);
    }
  }
  const s = newLife(rngOf(42), {});
  assert.deepEqual(Object.keys(s.habits).sort(), HABITS.map((x) => x.id).sort());
});

test('plug-ins: every illness keeps its shape; its habit risk is a positive number', () => {
  const none = Object.fromEntries(HABITS.map((x) => [x.id, 0]));
  const all = Object.fromEntries(HABITS.map((x) => [x.id, 100]));
  for (const d of DISEASES) {
    assert.ok(d.name && d.cause && d.w.length === 2, d.id);
    assert.ok(d.risk > 0 && d.risk < 1 && d.cure >= 0 && d.cure < 1, d.id);
    if (d.habitRisk) for (const h of [none, all]) assert.ok(d.habitRisk(h) > 0 && Number.isFinite(d.habitRisk(h)), d.id);
    if (d.stages) assert.ok(d.stages >= 2 && d.stages <= 4 && d.signs?.length === 2, d.id);
  }
});

test('plug-ins: every activity belongs to a group, and every group has one', () => {
  const kinds = ACTIVITY_KINDS.map((k) => k.id);
  for (const a of ACTIVITIES) {
    assert.ok(kinds.includes(a.kind), a.id);
    assert.equal(typeof a.run, 'function', a.id);
    assert.ok(a.name && a.hint && a.gives && a.cost >= 0 && a.min >= 0, a.id);
    assert.match(a.freq ?? '', /^(Setiap |Sebulan |Hujung |Sepanjang |\d× se)/, a.id); // how often in the year, beside the price
  }
  for (const k of ACTIVITY_KINDS) assert.ok(ACTIVITIES.some((a) => a.kind === k.id), k.id);
  // The tab's groups say what an activity is, not what it does, and so do the hints.
  unique(ACTIVITY_GROUPS, 'ACTIVITY_GROUPS');
  const groups = ACTIVITY_GROUPS.map((g) => g.id);
  for (const a of ACTIVITIES) assert.ok(groups.includes(a.group), a.id);
  for (const g of ACTIVITY_GROUPS) assert.ok(ACTIVITIES.some((a) => a.group === g.id), g.id);
  const telling = /sihat|berisiko|risiko|bahaya|haram|selamat|manfaat|padah|tanpa kelulusan|tambah ilmu|jaga badan|jimat/i;
  for (const g of ACTIVITY_GROUPS) assert.doesNotMatch(g.title, telling, g.id);
  for (const a of ACTIVITIES) for (const x of [a, a.melayu].filter(Boolean)) assert.doesNotMatch(x.hint, telling, a.id);
});

// ---------- hutang keliling pinggang ----------

const rule = (id) => KESAN.find((r) => r.id === id);
/** Runs one kesan-akibat rule on `s` if it fits; whether it did. */
function runRule(id, s, rng) {
  const r = rule(id);
  const h = helpers(s, rng);
  if (r.when && !r.when(s, h)) return false;
  r.do(h, s);
  return true;
}

test('an instalment is paid only from money there is; missed ones pile up as arrears', () => {
  const { s, rng } = worker(50, 30);
  s.license = true;
  buyOnLoan(s, 'vehicle', 'kecil');
  const loan = s.loan;
  s.job = null;
  s.money = -1000;
  year(s, rng);
  assert.equal(s.arrears, 1);
  assert.equal(s.loan, loan); // not paid
  assert.ok(s.log.some((l) => /tertunggak/.test(l.text)));
});

test('arrears: the bank takes the car after two years, auctions the house after three', () => {
  const { s, rng } = worker(51, 30);
  s.license = true;
  buyOnLoan(s, 'vehicle', 'kecil');
  buyOnLoan(s, 'home', 'flat');
  s.money = 0;
  s.arrears = DEBT.carArrears;
  const loan = s.loan;
  assert.ok(runRule('tarik-kereta', s, rng));
  assert.equal(s.owned.vehicles.length, 0);
  assert.ok(s.loan < loan); // the auction paid part of it
  assert.equal(runRule('lelong-rumah', s, rng), false); // not yet
  s.arrears = DEBT.homeArrears;
  assert.ok(runRule('lelong-rumah', s, rng));
  assert.equal(s.owned.homes.length, 0);
  assert.ok(s.log.some((l) => /dilelong/.test(l.text)));
  // A car bought for cash is never taken.
  const c = worker(52, 30);
  c.s.license = true;
  buy(c.s, 'vehicle', 'kecil');
  c.s.arrears = 5;
  assert.equal(runRule('tarik-kereta', c.s, c.rng), false);
});

test('an overdraft grows by its interest and feeds the debt habit, into CTOS', () => {
  const { s, rng } = worker(53, 30);
  s.money = -20000;
  s.habits.debt = 0;
  runRule('faedah-tunggakan', s, rng);
  assert.equal(s.money, -22000);
  assert.equal(s.habits.debt, 8);
  s.money = 500;
  assert.equal(runRule('faedah-tunggakan', s, rng), false);
});

test('AKPK: the overdraft becomes a plan, no new loans meanwhile, and a clean record at the end', () => {
  const { s, rng } = worker(54, 35);
  s.license = true;
  s.money = -20000;
  s.blacklist = true;
  s.pending = { kind: 'event', id: 'akpk' };
  choose(s, 0, rng);
  assert.deepEqual(s.akpk, { owed: 20000, years: DEBT.akpkYears });
  assert.equal(s.money, 0);
  assert.equal(netWorth(s), s.asb + s.kwsp - s.debt - 20000);
  s.money = 100000;
  assert.match(buyOnLoan(s, 'vehicle', 'kecil').msg, /AKPK/);
  for (let i = 0; i < DEBT.akpkYears; i++) runRule('akpk-bayar', s, rng);
  assert.equal(s.akpk, null);
  assert.equal(s.money, 80000);
  assert.equal(s.blacklist, false);
  assert.ok(s.log.some((l) => /Tamat program AKPK/.test(l.text)));
});

test('Ah Long: cash now, twice owed, then threats and a growing debt (or a raid), until paid', () => {
  const { s, rng } = worker(55, 30);
  s.money = -3000;
  s.pending = { kind: 'event', id: 'ah-long' };
  choose(s, 0, rng);
  assert.equal(s.money, 2000);
  assert.equal(s.along.owed, 10000);
  let grew = 0;
  let raided = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const w = worker(seed, 30);
    w.s.money = 0;
    w.s.along = { owed: 10000 };
    runRule('ah-long', w.s, w.rng);
    if (w.s.along) {
      assert.equal(w.s.along.owed, 18000);
      grew++;
    } else raided++;
  }
  assert.ok(grew > 20 && raided > 3, `${grew}/${raided}`);
  s.money = 50000;
  assert.ok(payAlong(s).ok);
  assert.equal(s.along, null);
  assert.equal(s.money, 40000);
});

test('bankruptcy over RM100,000: assets sold, no loans, property or travel, discharged after three years', () => {
  const { s, rng } = worker(56, 40);
  s.license = true;
  buy(s, 'vehicle', 'kecil');
  s.asb = 5000;
  s.money = -90000;
  s.along = { owed: 20000 };
  assert.equal(unsecuredDebt(s), 110000);
  let filed = false;
  for (let i = 0; i < 20 && !filed; i++) filed = runRule('muflis', s, rng) && Boolean(s.bankrupt);
  assert.ok(filed);
  assert.equal(s.money, 0);
  assert.equal(s.owned.vehicles.length, 0);
  assert.equal(s.asb, 0);
  assert.equal(s.blacklist, true);
  s.money = 1000000;
  assert.match(buyOnLoan(s, 'home', 'flat').msg, /Muflis/);
  assert.match(buy(s, 'home', 'flat').msg, /Muflis/);
  assert.equal(activityBlock(s, ACTIVITIES.find((a) => a.id === 'luar-negara')), 'Muflis');
  const money = s.money;
  runRule('muflis-tahunan', s, rng);
  assert.equal(s.money, money - Math.round(s.job.salary * 12 * DEBT.bankruptCut));
  s.age += DEBT.bankruptYears;
  runRule('muflis-tahunan', s, rng);
  assert.equal(s.bankrupt, null);
  assert.equal(s.blacklist, false);
  assert.ok(s.log.some((l) => /Pelepasan muflis/.test(l.text)));
});

test('years in the red weigh on health, and Talian Kasih is offered once', () => {
  const { s, rng } = worker(57, 40);
  s.money = -5000;
  s.redYears = 2;
  assert.equal(runRule('tekanan-hutang', s, rng), false);
  s.redYears = 3;
  const health = s.stats.health;
  runRule('tekanan-hutang', s, rng);
  assert.equal(s.stats.health, health - 1);
  const w = worker(59, 40);
  Object.assign(w.s, { job: null, money: -5000, redYears: 3 });
  year(w.s, w.rng);
  year(w.s, w.rng);
  assert.equal(w.s.log.filter((l) => /Talian Kasih 15999/.test(l.text)).length, 1);
});

test('an old save gets the debt fields', () => {
  const { s } = worker(58, 30);
  for (const k of ['arrears', 'redYears', 'akpk', 'along', 'bankrupt']) delete s[k];
  tidySaved(s);
  assert.equal(s.arrears, 0);
  assert.equal(s.redYears, 0);
  assert.equal(s.akpk, null);
  assert.equal(s.along, null);
  assert.equal(s.bankrupt, null);
});

// ---------- peluang: a yes or a no, from the life's own record ----------

/** How many of `n` tries succeed, each on a fresh copy of the life `make(seed)` sets up. */
function rate(n, make, attempt) {
  let yes = 0;
  for (let seed = 1; seed <= n; seed++) {
    const rng = rngOf(seed * 97);
    const s = make(seed);
    if (attempt(s, rng)) yes++;
  }
  return yes;
}

test('looking for love: no kekasih when broke, bankrupt or chased by Ah Long', () => {
  const single = (seed, extra = {}) => {
    const { s } = worker(seed, 28);
    s.family = s.family.filter((p) => p.id !== 'pasangan');
    s.stats.looks = 60;
    return Object.assign(s, extra);
  };
  const tryLove = (s, rng) => findPartner(s, rng).ok;
  const fine = rate(300, (n) => single(n), tryLove);
  const broke = rate(300, (n) => single(n, { money: -20000 }), tryLove);
  const bankrupt = rate(300, (n) => single(n, { money: 0, bankrupt: { since: 27 } }), tryLove);
  assert.ok(broke < fine * 0.65, `${broke} vs ${fine}`);
  assert.ok(bankrupt < fine * 0.55, `${bankrupt} vs ${fine}`);
  const { s, rng } = worker(60, 28);
  s.money = -20000;
  for (let i = 0; i < 10 && !partner(s); i++) { s.done = []; findPartner(s, rng); }
  assert.ok(s.log.some((l) => /poket kosong/.test(l.text)));
});

test('a job interview weighs the whole record, with the reason for a no', () => {
  const clerk = jobById('kerani');
  const { s } = worker(61, 30);
  s.job = null;
  s.stats.smarts = 60;
  const fine = chanceOf('kerja', s, clerk).p;
  s.bankrupt = { since: 29 };
  const bankrupt = chanceOf('kerja', s, clerk);
  assert.ok(bankrupt.p < fine * 0.3);
  assert.match(bankrupt.why, /muflis/);
  s.bankrupt = null;
  s.record = true;
  assert.match(chanceOf('kerja', s, clerk).why, /rekod polis/);
  assert.ok(chanceOf('kerja', s, clerk).p < chanceOf('kerja', s, jobById('rider')).p);
  s.record = false;
  s.stats.health = 20;
  assert.match(chanceOf('kerja', s, clerk).why, /kesihatan/);
  // A business of one's own needs the money to start it.
  s.stats.health = 100;
  s.edu.degree = true;
  s.stats.smarts = 90;
  s.money = 1000;
  assert.match(chanceOf('kerja', s, jobById('startup')).why, /modal/);
  s.money = 50000;
  assert.equal(chanceOf('kerja', s, jobById('startup')).why, '');
  // Never certain: the best still sometimes misses, the weakest sometimes gets in.
  s.stats.smarts = 100;
  assert.ok(chanceOf('kerja', s, jobById('rider')).p < 1);
  s.stats.smarts = 0;
  assert.ok(chanceOf('kerja', s, jobById('dev')).p > 0);
  // The no goes in the diary, with its reason.
  const w = worker(62, 30);
  Object.assign(w.s, { job: null, bankrupt: { since: 29 } });
  w.s.stats.smarts = 60;
  applyJob(w.s, 'kerani', () => 0.99);
  assert.match(w.s.log.at(-1).text, /gagal dalam temu duga \*Pembantu Tadbir\*: status muflis/);
});

test('a proposal: the partner and the family answer; a no hurts, and waits a year', () => {
  const { s, rng } = worker(63, 30);
  s.money = 20000;
  const p = meetPartner(s, rng);
  p.bond = 80;
  p.since = s.age; // only just met
  const soon = chanceOf('kahwin', s, p);
  assert.match(soon.why, /terlalu awal/);
  p.since = s.age - 3;
  const ready = chanceOf('kahwin', s, p);
  assert.ok(ready.p > soon.p);
  s.job = null;
  assert.match(chanceOf('kahwin', s, p).why, /Kerja apa/);
  const bond = p.bond;
  const r = marry(s, () => 0.999);
  assert.equal(r.ok, false);
  assert.equal(p.married, false);
  assert.equal(p.bond, bond - 10);
  assert.equal(s.money, 20000); // nothing spent on a no
  assert.ok(s.log.at(-1).text.includes('ditolak'));
  assert.match(marry(s, () => 0).msg, /tahun ini/);
});

test('UPU: the co-curriculum counts, and a no says why', () => {
  const { s } = worker(64, 17);
  Object.assign(s.edu, { spmAB: 5, spmScore: 75, koko: 0 });
  const none = chanceOf('upu', s, COURSES[0]).p;
  s.edu.koko = 4;
  assert.ok(chanceOf('upu', s, COURSES[0]).p > none);
  let why = '';
  for (let seed = 1; seed <= 50 && !why; seed++) {
    const rng = rngOf(seed);
    const x = results(newLife(rng, { eth: 'cina' }), rng, 1, 70, 9, 2);
    x.edu.koko = 0;
    const offer = spmOffer(x, rng);
    if (offer.rejected) why = offer.why;
  }
  assert.match(why, /kokurikulum/);
});

test('money trouble at home: a partner quarrels and the bond wears down', () => {
  const { s, rng } = worker(65, 30);
  const p = meetPartner(s, rng);
  p.bond = 60;
  s.money = -5000;
  const r = KESAN.find((x) => x.id === 'gaduh-duit');
  assert.ok(r.when(s, helpers(s, rng)));
  r.do(helpers(s, rng), s);
  assert.equal(p.bond, 52);
});

test('plug-ins: every chance in PELUANG has its shape, and a reason for each factor that lowers it', () => {
  const { s } = worker(66, 30);
  const x = { course: COURSES[0], job: jobById('kerani'), partner: { name: 'Aina', bond: 70, since: 25 } };
  const about = { upu: x.course, swasta: x.course, kerja: x.job, jodoh: undefined, kahwin: x.partner };
  for (const [kind, P] of Object.entries(PELUANG)) {
    assert.equal(typeof P.base, 'function', kind);
    assert.ok(Number.isFinite(P.base(s, about[kind])), kind);
    unique(P.factors, `PELUANG.${kind}`);
    for (const f of P.factors) {
      assert.equal(typeof f.when, 'function', `${kind}.${f.id}`);
      assert.ok(f.times > 0, `${kind}.${f.id}`);
      if (f.times < 1) assert.ok(f.why, `${kind}.${f.id} lowers the chance without a reason`);
    }
    const c = chanceOf(kind, s, about[kind]);
    assert.ok(c.p >= (P.min ?? 0) && c.p <= (P.max ?? 1), kind);
  }
});

test('quiet years: a milestone line is written once, in its years', () => {
  const firstWord = AMBIENT.find((a) => a.id === 'perkataan-pertama').text;
  for (let seed = 1; seed <= 200; seed++) {
    const rng = rngOf(seed);
    const s = newLife(rng);
    while (s.alive && s.age < 30) {
      if (s.pending) choose(s, pendingChoices(s)[0].id, rng);
      ageUp(s, rng);
    }
    const at = s.log.filter((l) => l.text === firstWord).map((l) => l.age);
    assert.ok(at.length <= 1, `seed ${seed}: the first word ${at.length} times`);
    assert.ok(at.every((a) => a >= 1 && a <= 2), `seed ${seed}: the first word at ${at}`);
  }
});

test('quiet years: every age has a line, and none comes back within AMBIENT_MEMORY years', () => {
  // Lines with no `when` cover every age, so a quiet year always has words.
  for (let age = 1; age <= 120; age++) {
    assert.ok(AMBIENT.some((a) => !a.when && !a.once && age >= a.min && age <= (a.max ?? Infinity)), `no line at ${age}`);
  }
  assert.equal(new Set(AMBIENT.map((a) => a.id)).size, AMBIENT.length, 'ids are unique');
  const rng = rngOf(7);
  const s = newLife(rng);
  for (const age of [1, 2, 3, 4, 10, 15, 30, 70]) {
    s.age = age;
    const ids = [];
    for (let i = 0; i < 12; i++) {
      ambient(s, rng);
      ids.push(s.ambient.at(-1));
    }
    const fits = AMBIENT.filter((a) => !a.once && age >= a.min && age <= (a.max ?? Infinity) && (!a.when || a.when(s))).length;
    const window = Math.min(AMBIENT_MEMORY, fits);
    for (let i = window; i < ids.length; i++) {
      assert.ok(!ids.slice(i - window + 1, i).includes(ids[i]), `age ${age}: ${ids[i]} again too soon`);
    }
  }
});

test('quiet years: a line about someone is written only while it is true', () => {
  const rng = rngOf(3);
  const s = newLife(rng);
  s.age = 30;
  s.job = null;
  for (const p of s.family) if (p.id === 'ibu') p.alive = false;
  const texts = new Set();
  for (let i = 0; i < 200; i++) texts.add(ambient(s, rng));
  for (const id of ['balik-kampung', 'jem', 'nasi-lemak', 'cucu']) {
    assert.ok(!texts.has(AMBIENT.find((a) => a.id === id).text), `${id} written when it isn't true`);
  }
});

test('the licence event: its label says who pays, and an adult short of money is not "failed"', () => {
  const rng = rngOf(11);
  const s = newLife(rng);
  s.age = 17;
  s.pending = { kind: 'event', id: 'lesen-jpj' };
  assert.match(pendingChoices(s)[0].label, /keluarga bayar/);
  s.age = 20;
  s.money = 100;
  assert.match(pendingChoices(s)[0].label, /RM1,800/);
  choose(s, 0, rng);
  assert.equal(s.license, false);
  assert.equal(s.money, 100);
  assert.match(s.log.at(-1).text, /belum mampu/);
});

test('age at hiring: the civil service takes no one past GOV_ENTRY_MAX (57), an employer seldom from 55', () => {
  assert.equal(GOV_ENTRY_MAX, 57); // two years before the retirement at 60 (SPA)
  const { s } = worker(5, 57, false);
  s.edu.degree = true;
  s.job = null;
  assert.equal(jobBlock(s, jobById('staf-uitm')), '');
  s.age = 58;
  assert.equal(jobBlock(s, jobById('staf-uitm')), 'Had umur lantikan');
  s.job = { ...jobById('kerani'), years: 20 }; // a civil servant moving post: the same limit
  assert.equal(jobBlock(s, jobById('staf-uitm')), 'Had umur lantikan');
  s.job = null;
  assert.equal(jobBlock(s, jobById('jurujual')), ''); // a private employer: no limit, only less keen
  s.age = 56;
  Object.assign(s.stats, { smarts: 60, happy: 60, health: 60, looks: 50 });
  const young = { ...s, age: 30 };
  assert.ok(chanceOf('kerja', s, jobById('jurujual')).p < chanceOf('kerja', young, jobById('jurujual')).p / 3);
  assert.match(chanceOf('kerja', s, jobById('jurujual')).why, /persaraan/);
  // An app or one's own business does not ask the age.
  assert.equal(chanceOf('kerja', s, jobById('rider')).p, chanceOf('kerja', young, jobById('rider')).p);
});

test('part-time work: from 18, open to a university student, small pay, no promotion', () => {
  const part = JOBS.filter((j) => j.partTime);
  assert.ok(part.length >= 3);
  for (const j of part) assert.ok(!j.degree && !j.gov && j.salary < 1500, j.id);
  const { s, rng } = worker(3, 17, false);
  s.job = null;
  assert.equal(jobBlock(s, jobById('pt-kedai')), 'Bawah 18 tahun');
  s.age = 19;
  s.edu.stage = 'universiti';
  assert.equal(jobBlock(s, jobById('jurujual')), 'Sedang belajar');
  assert.equal(jobBlock(s, jobById('pt-kedai')), '');
  s.stats.smarts = 90;
  let hired = false;
  for (let y = 0; y < 30 && !hired; y++) { s.done = []; hired = applyJob(s, 'pt-kedai', rng).ok; }
  assert.ok(hired);
  s.job.years = 10;
  for (let y = 0; y < 30; y++) { s.done = []; workHard(s, rng); }
  assert.equal(s.job.promoted, false);
  assert.doesNotMatch(s.job.title, /Kanan/);
});

test('a teacher is taken only up to entryMax (40), even from another government post; a lecturer has no such limit', () => {
  const { s } = worker(5, 40, false);
  s.edu.degree = true;
  s.job = null;
  assert.equal(jobById('cikgu').entryMax, 40);
  assert.equal(jobBlock(s, jobById('cikgu')), '');
  s.age = 41;
  assert.equal(jobBlock(s, jobById('cikgu')), 'Had umur lantikan');
  s.job = { ...jobById('kerani'), years: 10 };
  assert.equal(jobBlock(s, jobById('cikgu')), 'Had umur lantikan');
  s.job = null;
  assert.equal(jobById('pensyarah').entryMax, undefined);
  s.age = 50;
  assert.equal(jobBlock(s, jobById('pensyarah')), '');
});

test('plug-ins: an event that speaks of the mother or father says so in `parents`', () => {
  // Words, not code: the title, the text, the labels and the strings a choice writes.
  const words = (e) => [e.title, typeof e.text === 'function' ? e.text.toString() : e.text,
    ...e.choices.flatMap((c) => [String(c.label), ...(c.do.toString().match(/(['`"])(?:(?!\1).)*\1/g) ?? [])])].join(' ');
  const MAK = /\b(mak|ibu|emak)\b(?!\s+(cik|mentua|saudara))/i;
  const AYAH = /\b(ayah|bapa|abah)\b(?!\s+(mentua|saudara))/i;
  // Not the player's parents: a mother-in-law's words; the grandparents of the player's child.
  const OTHERS = ['mentua', 'yuran-taska'];
  for (const e of EVENTS) {
    if (OTHERS.includes(e.id)) continue;
    const w = words(e);
    const mak = MAK.test(w);
    const ayah = AYAH.test(w);
    if (e.parents) assert.ok(['ibu', 'bapa', 'both', 'any'].includes(e.parents), `${e.id}: parents '${e.parents}'`);
    if (!mak && !ayah) continue;
    assert.ok(e.parents, `${e.id} speaks of ${mak ? 'mak' : 'ayah'} with no \`parents\``);
    if (e.parents === 'ibu') assert.ok(!ayah || /mak ayah/i.test(w), `${e.id}: speaks of ayah but needs only ibu`);
    if (e.parents === 'bapa') assert.ok(!mak, `${e.id}: speaks of mak but needs only bapa`);
  }
});

test('a life without its mother (a legacy of the late mother) gets no event about her', () => {
  const rng = rngOf(21);
  const s = newLife(rng);
  for (const p of s.family) if (p.id === 'ibu') p.alive = false;
  assert.equal(parentsAlive(s, 'ibu'), false);
  assert.equal(parentsAlive(s, 'any'), true);
  assert.equal(parentsAlive(s, 'both'), false);
  const needMother = new Set(EVENTS.filter((e) => e.parents === 'ibu' || e.parents === 'both').map((e) => e.id));
  for (let seed = 1; seed <= 150; seed++) {
    const r = rngOf(seed);
    const life = newLife(r);
    for (const p of life.family) if (p.id === 'ibu') p.alive = false;
    while (life.alive && life.age < 45) {
      if (life.pending?.kind === 'event') assert.ok(!needMother.has(life.pending.id), `seed ${seed}: ${life.pending.id} at ${life.age}`);
      if (life.pending) choose(life, 0, r);
      ageUp(life, r);
    }
  }
});

test('a life alone (no partner, children or brothers and sisters) hears of none of them in an event', () => {
  const KIN = /\b(anak-anak|cucu|cucu-cucu|pasangan anda|adik-beradik)\b/i;
  for (const age of [8, 15, 30, 50, 65, 80, 90]) {
    for (const e of EVENTS) {
      const r = rngOf(age);
      const s = newLife(r);
      s.family = s.family.filter((p) => p.id === 'ibu' || p.id === 'bapa');
      Object.assign(s, { age, money: 100000 });
      if (age >= 18) s.edu.stage = 'tamat';
      if (age < e.min || age > e.max || !parentsAlive(s, e.parents) || (e.when && !e.when(s))) continue;
      s.pending = { kind: 'event', id: e.id };
      const said = [eventText(s, e), ...pendingChoices(s).map((c) => c.label)];
      for (let i = 0; i < e.choices.length; i++) {
        const x = structuredClone(s);
        x.pending = { kind: 'event', id: e.id };
        choose(x, i, rngOf(i + 1));
        said.push(x.log.at(-1)?.text ?? '');
      }
      for (const w of said) assert.ok(!KIN.test(w), `${e.id} at ${age}: "${w}"`);
    }
  }
});

test('a woman asks him to marry her (ajak kahwin); a man proposes (pinang)', () => {
  for (const [gender, word, again] of [['P', /^Ajakan anda untuk berkahwin dengan/, 'Sudah mengajak kahwin tahun ini.'], ['L', /^Pinangan anda kepada/, 'Sudah meminang tahun ini.']]) {
    const rng = rngOf(9);
    const s = newLife(rng, { gender });
    Object.assign(s, { age: 28, money: 50000 });
    meetPartner(s, rng);
    assert.equal(marry(s, () => 0.999).ok, false);
    assert.match(s.log.at(-1).text, word);
    assert.equal(marry(s, () => 0).msg, again);
  }
});

test('the score: capped parts, the generation multiplies, never above SCORE_MAX', () => {
  const rng = rngOf(31);
  const s = newLife(rng);
  // The best of everything, past every cap.
  Object.assign(s, { age: 150, karma: 100, gen: 20, money: 1e9 });
  Object.assign(s.stats, { happy: 100 });
  Object.assign(s.edu, { spmA: 10, degree: true, dekan: 8 });
  s.best = 'prof';
  for (let i = 0; i < 9; i++) s.family.push({ id: `k${i}`, role: 'Anak lelaki', name: 'x', gender: 'L', age: 1, alive: true, bond: 50, job: '' });
  s.family.push({ id: 'pasangan', role: 'Isteri', name: 'y', gender: 'P', age: 40, alive: true, bond: 90, married: true, job: '' });
  const top = lifeScore(s);
  assert.equal(top.times, SCORE.genMax);
  assert.ok(top.total <= SCORE_MAX, `${top.total} > ${SCORE_MAX}`);
  // The hub caps a round at its max_points (the arcade repo's supabase/arked.sql).
  assert.ok(SCORE_MAX <= 30000);
  // Generation 1 is × 1; Generation 3, × 1.5.
  s.gen = 1;
  assert.equal(lifeScore(s).total, lifeScore(s).base);
  s.gen = 3;
  assert.equal(lifeScore(s).times, 1.5);
  // Bankruptcy, a record and Ah Long cost points; the score is never below 0.
  const before = lifeScore(s).base;
  Object.assign(s, { bankrupt: { since: 40 }, record: true, along: { owed: 1 } });
  assert.equal(lifeScore(s).base, before - SCORE.bankrupt - SCORE.record - SCORE.along);
  const poor = newLife(rngOf(2));
  Object.assign(poor, { age: 0, karma: 0, bankrupt: { since: 1 }, record: true });
  poor.stats.happy = 0;
  assert.equal(lifeScore(poor).total, 0);
});

test('the legacy: an heir carries the family points on', () => {
  const rng = rngOf(12);
  const s = newLife(rng, { gender: 'P', eth: 'cina' });
  Object.assign(s, { age: 70, money: 100000, alive: false, legacy: 1234 });
  s.family.push({ id: 'p1', role: 'Anak lelaki', name: 'Kevin Tan', gender: 'L', age: 40, alive: true, bond: 90, job: '', look: s.look });
  s.score = lifeScore(s);
  const next = continueAs(s, 'p1', rng, 2066);
  assert.equal(next.gen, s.gen + 1);
  assert.equal(next.legacy, 1234 + s.score.total);
  assert.equal(next.score, null);
  assert.equal(next.playMs, 0);
  // Its own life is multiplied: Generasi 2, × 1.25.
  assert.equal(lifeScore(next).times, 1.25);
});

test('an old save: an ended life scores nothing, a living one has its play time so far', () => {
  const rng = rngOf(4);
  const ended = newLife(rng);
  Object.assign(ended, { alive: false, age: 70 });
  delete ended.score;
  delete ended.playMs;
  tidySaved(ended);
  assert.equal(ended.score.total, 0);
  assert.ok(ended.score.old);
  const living = newLife(rng);
  living.age = 30;
  delete living.score;
  delete living.playMs;
  tidySaved(living);
  assert.equal(living.score, undefined);
  assert.equal(living.playMs, 60000);
});

test('an heir of 18 or more takes over without failing, whatever school they settle into', () => {
  // settleSchool once picked the Pra-Diploma course inside find(), anew for each course, and
  // could find none: taking over as a grown child then threw.
  for (let seed = 1; seed <= 300; seed++) {
    const rng = rngOf(seed);
    const s = newLife(rng, { eth: 'melayu' });
    Object.assign(s, { age: 70, alive: false, money: 50000 });
    s.stats.smarts = 30 + (seed % 60);
    s.family.push({ id: 'p1', role: 'Anak lelaki', name: 'Adam', gender: 'L', age: 18 + (seed % 30), alive: true, bond: 90, job: '', look: s.look });
    const next = continueAs(s, 'p1', rng, 2080);
    assert.ok(next, `seed ${seed}`);
    if (next.edu.degree) assert.ok(next.edu.course, `seed ${seed}: a degree with no course`);
  }
});

test('a clinic may miss an early sign; a consultant (doktor pakar) never does, for more', () => {
  const { s } = worker(30, 50);
  s.conditions.push({ id: 'kanser-payudara', since: 50, treated: '', stage: 1, known: false });
  // The clinic: an early sign taken for nothing serious (paid, still hidden, once a year).
  const money = s.money;
  const miss = checkUp(s, 'kanser-payudara', () => 0.99);
  assert.equal(miss.ok, false);
  assert.equal(s.money, money - STAGE.check);
  assert.equal(s.conditions[0].known, false);
  assert.match(s.log.at(-1).text, /tiada apa-apa yang serius/);
  assert.equal(checkUp(s, 'kanser-payudara', () => 0, 'pakar').msg, 'Sudah diperiksa tahun ini.');
  // Next year, the consultant: found whatever the roll.
  s.done = [];
  assert.ok(checkUp(s, 'kanser-payudara', () => 0.99, 'pakar').ok);
  assert.equal(s.money, money - STAGE.check - STAGE.checkPakar);
  assert.match(s.log.at(-1).text, /doktor pakar/);
  // Under 18 the family pays for either.
  assert.equal(checkCost({ age: 12 }, 'pakar'), 0);
});

test('treatment by a consultant costs most and works best', () => {
  const d = DISEASES.find((x) => x.id === 'tibi');
  assert.equal(treatCost(d, 'swasta'), d.cost);
  assert.equal(treatCost(d, 'pakar'), Math.round(d.cost * TREATMENT.pakar.times));
  assert.equal(treatCost(d, 'kerajaan'), 50);
  assert.ok(TREATMENT.pakar.cure > TREATMENT.swasta.cure && TREATMENT.pakar.risk < TREATMENT.swasta.risk);
  assert.ok(STAGE.advance.pakar < STAGE.advance.swasta);
  const { s } = worker(31, 40);
  s.conditions.push({ id: 'tibi', since: 40, treated: '', stage: 1, known: true });
  const money = s.money;
  assert.ok(treat(s, 'tibi', 'pakar').ok);
  assert.equal(s.money, money - treatCost(d, 'pakar'));
  assert.equal(s.conditions[0].treated, 'pakar');
  assert.match(s.log.at(-1).text, /doktor pakar/);
});

test('crises: every stage of life has its own, and each is in the event pool', () => {
  const stages = [[1, 4], [5, 12], [13, 19], [20, 29], [30, 44], [45, 59], [60, 95]];
  for (const [a, b] of stages) {
    const here = CRISIS.filter((e) => e.min <= b && e.max >= a);
    assert.ok(here.length >= 3, `${a}-${b}: ${here.map((e) => e.id)}`);
  }
  for (const e of CRISIS) assert.ok(EVENTS.includes(e), e.id);
});

test('crises: a layoff takes a private job and pays three months; a civil servant is not laid off', () => {
  const ev = eventById('diberhentikan');
  const s = newLife(rngOf(3), {});
  Object.assign(s, { age: 40, money: 0 });
  s.edu.stage = 'tamat';
  s.job = { id: 'kerani', title: 'Pembantu Tadbir', org: 'x', salary: 2300, years: 5, promoted: false };
  assert.equal(ev.when(s), false);
  const priv = JOBS.find((j) => !j.gov && !j.gig && !j.capital);
  s.job = { id: priv.id, title: priv.title, org: priv.org, salary: 4000, years: 5, promoted: false };
  assert.equal(ev.when(s), true);
  s.pending = { kind: 'event', id: ev.id };
  choose(s, 0, rngOf(1));
  assert.equal(s.job, null);
  assert.equal(s.money, 12000);
  assert.match(s.log.at(-1).text, /PERKESO/);
});

test('crises: the land left undivided comes only once both parents are gone, to a life with siblings', () => {
  const ev = eventById('pusaka-tergantung');
  const s = newLife(rngOf(4), {});
  s.age = 50;
  if (!s.family.some((p) => ['Abang', 'Kakak', 'Adik'].includes(p.role))) s.family.push({ id: 'x', role: 'Adik', name: 'Ali', gender: 'L', age: 45, alive: true, bond: 80 });
  assert.equal(ev.when(s), false);
  for (const p of s.family) if (p.id === 'ibu' || p.id === 'bapa') p.alive = false;
  assert.equal(ev.when(s), true);
  s.family = s.family.filter((p) => !['Abang', 'Kakak', 'Adik'].includes(p.role));
  assert.equal(ev.when(s), false);
});

test('crises: a festival alone is the festival of the life\'s own people', () => {
  const ev = eventById('raya-sunyi');
  const said = { melayu: /^Pagi raya/, cina: /^Malam Tahun Baharu Cina/, india: /^Pagi Deepavali/, borneo: /^Pagi Gawai/ };
  const family = [{ id: 'p1', role: 'Anak perempuan', name: 'Mei Ling Tan', gender: 'P', age: 40, alive: true, spouse: { name: 'Jason Lim', gender: 'L' }, kids: [] }];
  for (const [eth, re] of Object.entries(said)) assert.match(ev.text({ eth, family }), re);
});

test('grown children marry within the family\'s own people and have children; the events of in-laws and grandchildren wait for them', () => {
  for (const { id: eth } of CHOICES_ETH) {
    const rng = rngOf(eth.length * 7);
    const s = newLife(rng, { gender: 'L', eth });
    s.age = 50;
    s.family.push({ id: 'pasangan', role: 'Isteri', name: 'Isteri', gender: 'P', eth, age: 48, alive: true, bond: 90, job: '', married: true, since: 25, look: s.look });
    s.family.push({ id: 'p1', role: 'Anak perempuan', name: 'Anak Satu', gender: 'P', age: 22, alive: true, bond: 90, job: '', look: s.look });
    s.family.push({ id: 'p2', role: 'Anak lelaki', name: 'Anak Dua', gender: 'L', age: 20, alive: true, bond: 90, job: '', look: s.look });
    const raya = eventById('raya-sunyi');
    const cucu = eventById('jaga-cucu');
    const cucuLine = AMBIENT.find((a) => a.id === 'cucu');
    assert.equal(raya.when(s), false, 'no in-laws while every child is single');
    assert.equal(cucu.when(s), false);
    assert.equal(cucuLine.when(s), false);
    for (let i = 0; i < 25; i++) {
      for (const p of s.family) if (!p.species) p.alive = true; // nobody dies in this test
      s.pending = null;
      ageUp(s, rng);
      s.alive = true;
      s.stats.health = 100;
    }
    const kids = children(s);
    const wed = kids.filter((k) => k.spouse);
    assert.ok(wed.length >= 1, `${eth}: a child married by 45`);
    for (const k of wed) {
      assert.notEqual(k.spouse.gender, k.gender);
      assert.ok(k.spouse.since >= 24 && k.spouse.since <= 40, k.spouse.since);
      // The spouse is of the same people: their name comes from that group's list.
      const e = CHOICES_ETH.find((x) => x.id === eth);
      assert.ok((k.spouse.gender === 'L' ? e.male : e.female).some((n) => k.spouse.name.startsWith(`${n} `)), k.spouse.name);
      assert.ok(k.kids.length <= 2 && k.kids.length <= k.cucuWant);
      for (const g of k.kids) assert.ok(g.born >= k.spouse.since && g.born <= 42);
    }
    assert.equal(raya.when(s), true);
    assert.match(raya.text(s), /beraya di rumah mentua/);
    const many = s.family.some((p) => p.kids?.length);
    assert.equal(cucu.when(s), many);
    assert.equal(cucuLine.when(s), many);
    assert.ok(s.log.some((l) => /menantu (lelaki|perempuan)/.test(l.text)));
  }
});

/** A childhood to `to`, every question answered with the first choice: the events asked, by age. */
function childhood(seed, to = 18) {
  const rng = rngOf(seed);
  const s = newLife(rng, {});
  const asked = [];
  while (s.alive && s.age < to) {
    s.stats.health = 100; // nobody dies young in these tests
    ageUp(s, rng);
    for (let k = 0; s.pending && k < 6; k++) {
      if (s.pending.kind === 'event') asked.push([s.age, s.pending.id]);
      choose(s, 0, rng);
    }
    assert.equal(s.pending, null, `seed ${seed}: a question left unanswered at ${s.age}`);
  }
  return { s, asked };
}

test('school milestones (sure) come once in every life they fit, inside their window', () => {
  const sure = EVENTS.filter((e) => e.sure && !e.echoes); // the echoes are scheduled the same way
  assert.deepEqual(sure.map((e) => e.id).sort(), ['aliran-tingkatan-4', 'berkhatan', 'stres-spm', 'uasa', 'unit-beruniform']);
  const at = { uasa: new Set() };
  for (let seed = 1; seed <= 150; seed++) {
    const { s, asked } = childhood(seed);
    for (const e of sure) {
      const times = asked.filter(([, id]) => id === e.id);
      assert.ok(times.length <= 1, `${seed}: ${e.id} twice`);
      for (const [age] of times) assert.ok(age >= e.min && age <= e.max, `${seed}: ${e.id} at ${age}`);
      // Owed to every life it fits that lived through its window (a sudden death may come first).
      const fits = e.id !== 'berkhatan' || (s.eth === 'melayu' && s.gender === 'L');
      const lived = s.alive || s.age > e.max;
      if (fits && lived && e.id !== 'stres-spm') assert.equal(times.length, 1, `${seed}: ${e.id} missing`);
    }
    for (const [age, id] of asked) if (id === 'uasa') at.uasa.add(age);
  }
  assert.deepEqual([...at.uasa].sort(), [11, 12]); // either year of the window, not always the first
});

test('the SPM year still has events (after the offer), and no school event is out of reach', () => {
  let at17 = 0;
  const ever = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const { asked } = childhood(seed);
    if (asked.some(([age]) => age === 17)) at17++;
    for (const [, id] of asked) ever.add(id);
  }
  assert.ok(at17 > 400 * 0.3, `${at17} of 400 had an event at 17`);
  for (const id of ['kelas-malam-spm', 'tak-ambil-spm', 'tolak-mrsm', 'lumba-haram']) assert.ok(ever.has(id), id);
});

// ---------- echoes and near misses ----------

test('echoes: every memory a choice keeps has an echo, and every echo a memory to answer', () => {
  const kept = new Set();
  for (const e of EVENTS) for (const c of e.choices) for (const m of c.do.toString().matchAll(/h\.remember\('([a-z-]+)'/g)) kept.add(m[1]);
  const echoes = EVENTS.filter((e) => e.echoes);
  assert.ok(echoes.length >= 8);
  for (const e of echoes) {
    assert.ok(kept.has(e.echoes), `${e.id}: nothing remembers '${e.echoes}'`);
    assert.ok(e.sure && typeof e.until === 'function', e.id);
  }
  for (const key of kept) assert.ok(echoes.some((e) => e.echoes === key), `'${key}' is remembered but never comes back`);
});

test('echoes: a remembered choice comes back once, some years later; none without the memory', () => {
  const echo = eventById('kawan-bayar');
  let came = 0;
  for (let seed = 1; seed <= 40; seed++) {
    for (const remembers of [true, false]) {
      const rng = rngOf(seed);
      const s = newLife(rng, {});
      Object.assign(s, { age: 25, money: 50000 });
      s.edu.stage = 'tamat';
      if (remembers) s.memories = { 'pinjam-kawan': 25 };
      const at = [];
      while (s.alive && s.age < 40) {
        s.stats.health = 100;
        ageUp(s, rng);
        for (let k = 0; s.pending && k < 6; k++) {
          if (s.pending.id === echo.id) at.push(s.age);
          choose(s, s.pending.id === 'kawan-pinjam' ? 2 : 0, rng); // never lend here: no new memory
        }
      }
      if (!remembers) assert.deepEqual(at, [], `seed ${seed}: an echo with nothing to echo`);
      else if (s.alive) {
        assert.equal(at.length, 1, `seed ${seed}: ${at}`);
        assert.ok(at[0] >= 27 && at[0] <= 35, `seed ${seed}: at ${at[0]}`); // gap 2, span 8
        came++;
      }
    }
  }
  assert.ok(came > 30);
});

test('h.remember keeps a choice by its chance; the memory goes with the life, not its heir', () => {
  const rng = rngOf(4);
  const s = newLife(rng, {});
  s.age = 30;
  const h = helpers(s, () => 0);
  h.remember('tolong-orang', 0.5);
  assert.equal(s.memories['tolong-orang'], 30);
  helpers(s, () => 0.9).remember('pinjam-kawan', 0.5); // the chance said no
  assert.equal(s.memories['pinjam-kawan'], undefined);
  h.forget('tolong-orang');
  assert.equal(s.memories['tolong-orang'], undefined);
});

test('near misses: an interview lost by a hair is the reserve list; 4D turned round', () => {
  const { s } = worker(8, 30, false);
  s.job = null;
  const job = jobById('jurujual');
  const { p } = chanceOf('kerja', s, job);
  const near = applyJob(s, 'jurujual', () => Math.min(0.999, p + NEAR_MISS / 2));
  assert.equal(near.ok, false);
  assert.match(near.msg, /Hampir/);
  assert.match(s.log.at(-1).text, /calon simpanan pertama/);
  s.done = [];
  const far = applyJob(s, 'jurujual', () => Math.min(0.999, p + NEAR_MISS + 0.05));
  if (p + NEAR_MISS + 0.05 < 1) assert.match(far.msg, /Gagal temu duga/);
  // 4D: now and then the number that came up is one's own, turned round, and never the same.
  let turned = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const w = worker(seed, 30);
    w.s.eth = 'cina';
    activity(w.s, 'ekor', w.rng);
    const m = w.s.log.at(-1).text.match(/naik \*(\d{4})\*, dan anda beli \*(\d{4})\*/);
    if (!m) continue;
    turned++;
    assert.notEqual(m[1], m[2]);
    assert.equal(m[1], [...m[2]].reverse().join(''));
  }
  assert.ok(turned > 20 && turned < 120, `${turned} near misses of 300`);
});

test('a grown child has at most two children of their own, mostly one or none', () => {
  const rng = mulberry32(7);
  const counts = [0, 0, 0];
  for (let i = 0; i < 2000; i++) counts[cucuWant(rng)]++;
  assert.equal(counts.reduce((a, b) => a + b), 2000); // never 3 or more
  assert.ok(counts[0] + counts[1] > 2000 * 0.8, String(counts)); // usually none or one
  assert.ok(counts[2] > 0 && counts[2] < counts[1] && counts[2] < counts[0], String(counts));
});

test('a child or a teenager in the family may die young, and the parent grieves', () => {
  let died = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const rng = rngOf(seed);
    const s = newLife(rng, { gender: 'P', eth: 'melayu' });
    s.age = 30;
    s.family = [{ id: 'p1', role: 'Anak lelaki', name: 'Adam bin Hakim', gender: 'L', age: 0, alive: true, bond: 100, job: '', look: s.look }];
    for (let i = 0; i < 17 && s.family[0].alive; i++) {
      s.alive = true;
      s.stats.health = 100;
      s.pending = null;
      ageUp(s, rng);
    }
    const kid = s.family[0];
    if (kid.alive) continue;
    died++;
    assert.ok(kid.age >= 1 && kid.age <= 17, kid.age);
    const line = s.log.find((l) => l.text.includes('Adam bin Hakim') && l.tone === 'sedih');
    assert.match(line.text, /Berita mengejut: anak lelaki anda, Allahyarham Adam bin Hakim, meninggal dunia pada usia \d+ tahun/);
    const [, from, to] = SUDDEN_DEATHS.find(([c]) => line.text.includes(c[0].toLowerCase() + c.slice(1, -1)));
    assert.ok(kid.age >= from && kid.age <= to);
  }
  assert.ok(died >= 3 && died <= 40, `${died} of 400 died before 18`);
});

test('the next generation keeps both parents: a late or divorced father is still the father', () => {
  const late = () => {
    const rng = rngOf(41);
    const s = newLife(rng, { gender: 'P', eth: 'melayu' });
    s.age = 82;
    s.family.push({ id: 'p3', role: 'Suami', name: 'Ahmad bin Ali', gender: 'L', age: 76, alive: false, bond: 90, job: 'Guru', married: true, since: 25, look: s.look });
    s.family.push({ id: 'p4', role: 'Anak perempuan', name: 'Aisyah binti Ahmad', gender: 'P', age: 50, alive: true, bond: 90, job: '', look: s.look });
    s.alive = false;
    return s;
  };
  const next = continueAs(late(), 'p4', rngOf(42), 2090);
  const dad = next.family.find((p) => p.id === 'bapa');
  assert.equal(dad.name, 'Ahmad bin Ali');
  assert.equal(dad.alive, false);
  assert.equal(next.family.find((p) => p.id === 'ibu').alive, false);
  // Divorced: the ex is the father, alive.
  const s = late();
  s.family = s.family.filter((p) => p.role !== 'Suami');
  s.ex = { name: 'Ahmad bin Ali', gender: 'L', eth: 'melayu', job: 'Guru', look: s.look, gap: 2, married: true };
  const after = continueAs(s, 'p4', rngOf(43), 2090);
  assert.equal(after.family.find((p) => p.id === 'bapa').name, 'Ahmad bin Ali');
  assert.equal(after.family.find((p) => p.id === 'bapa').alive, true);
});

test('an heir who married takes their spouse and their children on to the next generation', () => {
  const rng = rngOf(31);
  const s = newLife(rng, { gender: 'L', eth: 'melayu' });
  s.age = 80;
  s.money = 200000;
  s.family.push({
    id: 'p1', role: 'Anak perempuan', name: 'Aisyah binti Ahmad', gender: 'P', age: 45, alive: true, bond: 90, job: '', look: s.look,
    spouse: { name: 'Hafiz bin Rosli', gender: 'L', job: 'Guru', look: s.look, since: 28 },
    kids: [{ name: 'Danish bin Hafiz', gender: 'L', born: 30 }, { name: 'Sofea binti Hafiz', gender: 'P', born: 34 }],
  });
  s.family.push({ id: 'p2', role: 'Anak lelaki', name: 'Amir bin Ahmad', gender: 'L', age: 40, alive: true, bond: 90, job: '', look: s.look });
  s.alive = false;
  const next = continueAs(s, 'p1', rng, 2090);
  const mate = partner(next);
  assert.equal(mate.name, 'Hafiz bin Rosli');
  assert.equal(mate.role, 'Suami');
  assert.equal(mate.married, true);
  assert.equal(mate.since, 28);
  const kids = children(next);
  assert.deepEqual(kids.map((k) => [k.name, k.role, k.age]), [['Danish bin Hafiz', 'Anak lelaki', 15], ['Sofea binti Hafiz', 'Anak perempuan', 11]]);
  assert.equal(new Set(next.family.map((p) => p.id)).size, next.family.length, 'ids are unique');
  assert.ok(next.log.some((l) => /berkahwin dengan \*Hafiz bin Rosli\* dan dikurniakan 2 orang anak/.test(l.text)));
  // A single heir comes on alone, as before.
  const s2 = { ...s, family: s.family.map((p) => ({ ...p })) };
  const single = continueAs(s2, 'p2', rngOf(32), 2090);
  assert.equal(partner(single), null);
  assert.equal(children(single).length, 0);
});

test('a partner is always of the player\'s own ethnicity, for every ethnicity', () => {
  for (const { id } of CHOICES_ETH) {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = rngOf(seed);
      const s = newLife(rng, { eth: id });
      s.age = 25;
      const p = meetPartner(s, rng);
      assert.equal(p.eth, id, `${id} seed ${seed}`);
      breakUp(s);
    }
  }
});

test('every event offers three or four choices, and each one moves how the life feels or fares', () => {
  const STATS = ['happy', 'health', 'smarts', 'looks'];
  const flat = [];
  for (const ev of EVENTS) {
    assert.ok(ev.choices.length >= 3 && ev.choices.length <= 4, `${ev.id}: ${ev.choices.length} choices`);
    for (let i = 0; i < ev.choices.length; i++) {
      for (let seed = 1; seed <= 4; seed++) {
        const rng = rngOf(seed * 31 + i);
        const s = newLife(rng, {});
        s.age = Math.max(ev.min, ev.min >= 18 ? 25 : ev.min);
        s.money = 20000;
        s.job = { id: 'kerani', title: 'x', org: 'x', salary: 3000, years: 1, promoted: false };
        fitFor(ev, s, rng);
        for (const k of STATS) s.stats[k] = 50;
        s.pending = { kind: 'event', id: ev.id };
        choose(s, i, rng);
        if (STATS.every((k) => s.stats[k] === 50) && s.alive) { flat.push(`${ev.id}#${i}`); break; }
      }
    }
  }
  assert.deepEqual(flat, [], `choices that change no stat: ${flat.join(', ')}`);
});

test('a proposal at 19 to 29: a man asks a woman, a woman asks a man, and yes is a wedding', () => {
  // Dating: the partner proposes.
  for (const gender of ['P', 'L']) {
    const rng = rngOf(gender === 'P' ? 5 : 6);
    const s = newLife(rng, { gender, eth: 'melayu' });
    Object.assign(s, { age: 24, money: 10000 });
    const p = meetPartner(s, rng);
    const ev = eventById('dilamar');
    assert.ok(ev.when(s) && s.age >= ev.min && s.age <= ev.max);
    assert.equal(p.gender, gender === 'P' ? 'L' : 'P');
    assert.equal(eventTitle(s, ev), gender === 'P' ? 'Dia melamar anda' : 'Dia yang melamar dulu');
    assert.match(eventText(s, ev), gender === 'P' ? /isteri/ : /suami/);
    s.pending = { kind: 'event', id: ev.id };
    choose(s, 0, rng);
    assert.equal(partner(s).married, true);
    assert.equal(s.money, 6000);
    assert.match(s.log.at(-1).text, /^\*Dia (melamar anda|yang melamar dulu)\.\*/);
  }
  // Single: someone comes to propose; for a Melayu woman, a family comes to meminang.
  const rng = rngOf(8);
  const s = newLife(rng, { gender: 'P', eth: 'melayu' });
  Object.assign(s, { age: 22, money: 10000 });
  const ev = eventById('dipinang');
  assert.ok(ev.when(s));
  assert.equal(eventTitle(s, ev), 'Rombongan meminang');
  assert.match(eventText(s, ev), /sirih junjung/);
  assert.equal(eventTitle({ ...s, gender: 'L' }, ev), 'Seorang gadis melamar anda');
  s.pending = { kind: 'event', id: ev.id };
  choose(s, 0, rng);
  assert.equal(partner(s).married, true);
  assert.equal(partner(s).gender, 'L');
  assert.equal(partner(s).eth, 'melayu');
});

test('Dikenang sebagai: one short phrase from how the life was lived, not a fixed line', () => {
  const base = () => {
    const s = newLife(rngOf(12), { gender: 'L', eth: 'melayu' });
    Object.assign(s, { age: 72, alive: false, karma: 85, retired: true });
    s.job = { id: 'guru', title: 'Guru', org: 'x', salary: 4000, years: 30, promoted: false };
    return s;
  };
  // Who they were and the strongest mark only: the gym beats the masjid, the slot machine the mamak.
  const fit = base();
  fit.tally = { gim: 20, futsal: 6, ibadat: 15 };
  assert.equal(legacyWord(fit), 'Pesara Guru, kuat bersukan hingga ke tua');
  const idle = base();
  Object.assign(idle, { karma: 30, retired: false });
  idle.tally = { mamak: 25, judi: 30 };
  assert.equal(legacyWord(idle), 'Guru, kaki judi yang selalu berharap menang besar');
  // No mark: who they were, and what others felt.
  const plain = base();
  assert.equal(legacyWord(plain), 'Pesara Guru yang disenangi semua');
  plain.karma = 10;
  assert.equal(legacyWord(plain), 'Pesara Guru yang ramai tak suka');
  // A future reached says it all.
  plain.fate = { atlet: 3 };
  assert.equal(legacyWord(plain), 'Wira sukan yang membawa pulang pingat');
  assert.equal(legacyWord(fit), legacyWord(fit)); // the same life always reads the same
  for (const t of LEGACY_TRAITS) assert.ok(!/ dan /.test(t.words(fit)) && !/ dan /.test(t.words(idle)), t.id);
  // A child: who they were, no more; an old save starts its tally empty.
  const child = newLife(rngOf(3), {});
  child.age = 9;
  assert.equal(legacyWord(child), 'Anak kecil yang pergi terlalu awal');
  delete child.tally;
  tidySaved(child);
  assert.deepEqual(child.tally, {});
});

test('an activity done is counted for the life (s.tally)', () => {
  const s = newLife(rngOf(14), {});
  Object.assign(s, { age: 30, money: 5000 });
  s.edu.stage = 'tamat';
  assert.ok(activity(s, 'gim', rngOf(1)).ok);
  assert.equal(s.tally.gim, 1);
  assert.equal(activity(s, 'gim', rngOf(1)).ok, false); // once a year
  assert.equal(s.tally.gim, 1);
});

// ---------- takdir: the futures a life grows into (takdir.js) ----------

test('takdir: every future has its tendency, three steps, the posts it names and three milestone events', () => {
  unique(TRACKS, 'TRACKS');
  unique(DESTINIES, 'DESTINIES');
  for (const d of DESTINIES) {
    assert.ok(trackById(d.track), d.id);
    assert.equal(d.steps.length, 3, d.id);
    assert.equal(d.legacy.length, 3, d.id);
    for (const w of d.legacy) assert.ok(!/ dan /.test(w), `${d.id}: ${w}`);
    for (const id of d.jobs.filter(Boolean)) assert.equal(jobById(id)?.destiny, d.id, `${d.id}: ${id}`);
    for (let n = 1; n <= 3; n++) {
      const ev = eventById(`${d.id}-${n}`);
      assert.ok(ev && ev.takdir === d.id && ev.step === n, `${d.id}-${n}`);
    }
    // Only a dark future has a crime post, and every crime post belongs to one.
    for (const id of d.jobs.filter(Boolean)) assert.equal(Boolean(jobById(id).crime), Boolean(d.crime), id);
  }
  assert.deepEqual(JOBS.filter((j) => j.crime).map((j) => j.id).sort(), [...CRIME_JOBS].sort());
  for (const j of JOBS.filter((x) => x.destiny)) assert.ok(DESTINIES.some((d) => d.id === j.destiny), j.id);
  assert.equal(TAKDIR_EVENTS.length, DESTINIES.length * 3);
});

test('takdir: a future\'s post is never on the vacancy list, and no one applies for it', () => {
  const { s, rng } = worker(5, 30);
  s.edu.degree = true;
  for (const j of JOBS.filter((x) => x.destiny)) {
    assert.equal(jobBlock(s, j), 'Takdir', j.id);
    assert.equal(applyJob(s, j.id, rng).ok, false, j.id);
  }
});

test('takdir: a tendency stays 0 to 100; activities build it; an old save gets the takdir fields', () => {
  const { s, rng } = worker(6, 30);
  const h = helpers(s, rng);
  h.path('seni', 150);
  assert.equal(s.path.seni, 100);
  h.path('seni', -300);
  assert.equal(s.path.seni, 0);
  assert.ok(activity(s, 'muzik', rng).ok);
  assert.ok(s.path.seni > 0);
  const old = newLife(rngOf(7), {});
  for (const k of ['path', 'fate', 'fateWait', 'followers', 'jail', 'jailed']) delete old[k];
  tidySaved(old);
  assert.deepEqual([old.path, old.fate, old.fateWait, old.followers, old.jail, old.jailed], [{}, {}, {}, 0, 0, 0]);
  // Only the tendencies from 15 show, strongest first, with their level in words.
  s.path = { niaga: 72, seni: 20, licik: 5 };
  assert.deepEqual(shownTracks(s).map((x) => [x.track.id, x.level]), [['niaga', 'Menonjol'], ['seni', 'Berputik']]);
});

test('takdir: a step comes only with the tendency, after the step before, never while waiting or in prison', () => {
  const { s } = worker(8, 30);
  const ev = eventById('usahawan-2');
  s.path = { niaga: 60 };
  assert.equal(ev.when(s), false); // step 1 first
  s.fate = { usahawan: 1 };
  assert.equal(ev.when(s), true);
  s.path.niaga = 40;
  assert.equal(ev.when(s), false); // too weak a tendency (STEP_AT[2] = 50)
  s.path.niaga = 60;
  s.fateWait = { usahawan: s.age + 1 };
  assert.equal(ev.when(s), false); // put off
  s.fateWait = {};
  s.jail = 2;
  assert.equal(ev.when(s), false);
  s.jail = 0;
  s.fate.usahawan = 2;
  assert.equal(ev.when(s), false); // done
  // The random draw never offers a step: life.js asks them on their own (fateEvent).
  assert.ok(TAKDIR_EVENTS.every((e) => !e.sure && e.takdir));
});

/** Takes `d` up its three steps with the first choice each time; whether it got to the top. */
function climb(d, seed) {
  const rng = rngOf(seed);
  const s = newLife(rng, { eth: 'melayu', gender: 'L' });
  Object.assign(s, { karma: 90, money: 500000, followers: 2000000 });
  Object.assign(s.stats, { health: 95, smarts: 95, looks: 95, happy: 80 });
  Object.assign(s.edu, { stage: 'tamat', degree: true, course: MBBS });
  s.path = { [d.track]: 100 };
  s.job = { id: 'ptd', title: 'x', org: 'x', salary: 5500, years: 10, promoted: false };
  for (let n = 1; n <= 3; n++) {
    const ev = eventById(`${d.id}-${n}`);
    for (let tries = 0; tries < 30 && (s.fate[d.id] ?? 0) < n; tries++) {
      s.age = Math.min(ev.max, Math.max(ev.min, 25 + n * 5));
      s.fateWait = {};
      s.path[d.track] = 100;
      if (!ev.when(s)) return false;
      s.pending = { kind: 'event', id: ev.id };
      choose(s, 0, rng);
      if (!s.alive || s.jail) return false;
    }
    if (s.job) s.job.years = 10;
  }
  return s.fate[d.id] === 3 && s.job?.id === d.jobs[2] && s.log.at(-1).tone === 'takdir';
}

test('takdir: every future can be climbed to the top, and its post comes with it', () => {
  for (const d of DESTINIES) {
    assert.ok([1, 2, 3, 4, 5, 6, 7, 8].some((seed) => climb(d, seed)), d.id);
  }
});

test('takdir: a career post is the best post; a crime post never is, and costs points', () => {
  const { s, rng } = worker(9, 40);
  s.best = 'jurujual';
  const h = helpers(s, rng);
  h.fate('scammer', 2);
  assert.equal(s.job.id, 'scammer');
  assert.equal(s.best, 'jurujual');
  const scored = lifeScore(s);
  assert.equal(scored.parts.find(([k]) => k === 'Takdir')[1], 0);
  assert.equal(scored.parts.find(([k]) => k === 'Padah')[1], -2 * SCORE.fateCrime);
  h.fate('usahawan', 3);
  assert.equal(s.best, 'tauke');
  assert.equal(lifeScore(s).parts.find(([k]) => k === 'Takdir')[1], SCORE.fateMax);
  // KWSP is a career's: a syndicate pays none.
  const kwsp = s.kwsp;
  h.post('scammer');
  ageUp(s, rng);
  if (!s.jail) assert.equal(s.kwsp, kwsp);
});

test('takdir: prison takes the post, half the cash and the name; nothing to do inside; then out', () => {
  const { s, rng } = worker(10, 30);
  s.money = 10000;
  s.path = { licik: 60 };
  helpers(s, rng).jail(3);
  assert.equal(s.job, null);
  assert.equal(s.record, true);
  assert.equal(s.money, 5000);
  assert.equal(activityBlock(s, ACTIVITIES[0]), JAILED);
  assert.equal(jobBlock(s, jobById('rider')), JAILED);
  assert.equal(findPartner(s, rng).ok, false);
  const inside = new Set(PRISON.map((e) => e.id));
  for (let i = 0; i < 3; i++) {
    if (s.pending) choose(s, 0, rng);
    ageUp(s, rng);
    if (s.jail && s.pending?.kind === 'event') assert.ok(inside.has(s.pending.id), s.pending.id);
  }
  assert.equal(s.jail, 0);
  assert.equal(s.jailed, 3);
  assert.equal(s.path.licik, 40);
  assert.ok(s.log.some((l) => /Bebas!/.test(l.text)));
  answerAll(s, rng);
  assert.equal(activityBlock(s, ACTIVITIES[0]), '');
  // A prison event comes only to a life inside.
  for (const e of PRISON) assert.equal(e.when({ ...s, jail: 0 }), false, e.id);
});

test('takdir: the dark paths end in prison more often than not within ten years', () => {
  for (const id of ['scammer', 'samseng']) {
    const caught = rate(120, (seed) => {
      const { s } = worker(seed, 25);
      s.path = { [id === 'scammer' ? 'licik' : 'samseng']: 60 };
      s.fate = { [id]: 2 };
      s.job = { id, title: 'x', org: 'x', salary: 6000, years: 0, promoted: false };
      return s;
    }, (s, rng) => {
      for (let i = 0; i < 10 && s.alive; i++) {
        if (s.pending) choose(s, 0, rng);
        else ageUp(s, rng);
      }
      return s.jailed > 0 || !s.alive;
    });
    assert.ok(caught > 120 * 0.5, `${id}: ${caught} of 120`);
  }
});

test('takdir: in lives played without a plan, a future is rare; keeping at one thing opens it', () => {
  const top = Object.fromEntries(DESTINIES.map((d) => [d.id, 0]));
  for (let seed = 1; seed <= 150; seed++) {
    const rng = rngOf(seed * 13);
    const s = liveOut(newLife(rng, {}), rng, (x) => (seed % pendingChoices(x).length));
    for (const d of DESTINIES) if (s.fate[d.id] === 3) top[d.id]++;
  }
  for (const [id, n] of Object.entries(top)) assert.ok(n < 15, `${id}: the top in ${n} of 150`);
  // Music every year from 7: a singer's future opens for most.
  const sings = rate(40, (seed) => newLife(rngOf(seed * 17), {}), (s, rng) => {
    liveOut(s, rng, () => 0, (x) => { if (x.alive && !x.pending && x.age < 30) activity(x, 'muzik', rng); });
    return (s.fate.popstar ?? 0) >= 1;
  });
  assert.ok(sings > 40 * 0.4, `${sings} of 40`);
});

test('takdir: medicine is offered only to the Sains Tulen stream', () => {
  const offered = (stream) => {
    let n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const rng = rngOf(seed);
      const s = newLife(rng, {});
      s.edu.stream = stream;
      results(s, rng, 9, 95);
      if (s.pending.course === 'mbbs' || s.pending.private?.course === 'mbbs') n++;
    }
    return n;
  };
  assert.equal(offered('sastera'), 0);
  assert.equal(offered(undefined), 0);
  assert.ok(offered('sains') > 0);
});

test('takdir: the heir starts on the parent\'s strongest tendency; a parent in prison costs the name', () => {
  const rng = rngOf(11);
  const s = newLife(rng, { gender: 'L' });
  s.age = 50;
  s.family.push({ id: 'k1', role: 'Anak lelaki', name: 'Ali', gender: 'L', age: 20, alive: true, bond: 80, job: '' });
  Object.assign(s, { alive: false, path: { niaga: 80, licik: 90, seni: 40 }, jailed: 2 });
  const next = continueAs(s, 'k1', rng, 2060);
  assert.deepEqual(next.path, { niaga: HEIR_PATH }); // never the dark one
  assert.equal(next.karma, 40);
  assert.ok(next.log.some((l) => /pernah dipenjara/.test(l.text)));
});

test('takdir: the memorial tells the future reached, its title, and how the life is remembered', () => {
  const { s, rng } = worker(12, 60);
  assert.equal(fateLine(s), '');
  assert.equal(topFate(s), null);
  const h = helpers(s, rng);
  h.fate('pemimpin', 1);
  h.fate('pemimpin', 2);
  h.fate('pemimpin', 3);
  assert.equal(fateLine(s), 'Menteri (puncak)');
  assert.equal(honorTitle(s), 'Tan Sri');
  assert.equal(legacyWord(s), 'Pemimpin negara yang duduk di Kabinet');
  // A summit and a crime at once: the career is told first, prison takes the title.
  h.fate('scammer', 3);
  h.jail(4);
  assert.equal(fateLine(s), 'Menteri (puncak), dipenjara 4 tahun');
  assert.equal(honorTitle(s), '');
  for (const t of LEGACY_TRAITS) if (t.score(s) > 0) assert.ok(!/ dan /.test(t.words(s)), t.id);
});

test('takdir: the yearly risks have their shape and only fit a life on that path', () => {
  const plain = worker(13, 40).s;
  for (const r of TAKDIR_KESAN) {
    assert.ok(KESAN.includes(r), r.id);
    if (r.id === 'pengikut-bertambah') continue;
    assert.equal(r.when(plain, helpers(plain, rngOf(1))), false, `${r.id} fits a plain life`);
  }
});

test('takdir: a future\'s post gets none of an office worker\'s events (overtime, a layoff, the company bonus)', () => {
  const OFFICE = ['kerja-lebih-masa', 'diberhentikan', 'bonus'];
  for (const j of JOBS.filter((x) => x.destiny)) {
    const { s } = worker(14, 30);
    s.job = { id: j.id, title: j.title, org: j.org, salary: j.salary, years: 3, promoted: false };
    for (const id of OFFICE) assert.equal(eventById(id).when(s), false, `${id} for ${j.id}`);
  }
  const { s } = worker(14, 30); // a car salesman still has a boss
  for (const id of OFFICE) assert.equal(eventById(id).when(s), true, id);
});

test('a boss and an office only for a job that has them: not a founder, nor a future\'s post', () => {
  for (const id of ['startup', 'burger', 'tauke', 'menteri', 'atlet', 'scammer']) {
    const { s, rng } = worker(15, 35);
    const j = jobById(id);
    s.job = { id, title: j.title, org: j.org, salary: j.salary, years: 3, promoted: false };
    assert.equal(eventById('kerja-lebih-masa').when(s), false, id);
    assert.doesNotMatch(eventText(s, eventById('yang-ditolong')), /pejabat/, id);
    for (let seed = 1; seed <= 40; seed++) {
      s.done = [];
      activity(s, 'kursus', rngOf(seed));
    }
    assert.ok(!s.log.some((l) => /dipuji bos/.test(l.text)), id);
  }
  const { s } = worker(15, 35); // a car salesman has both
  assert.match(eventText(s, eventById('yang-ditolong')), /pejabat/);
});

// ---------- the review fixes ----------

test('nothing can be done while a question waits, after death, or in prison', () => {
  const { s, rng } = worker(5, 30);
  s.license = true;
  assert.equal(busyBlock(s), '');
  s.pending = { kind: 'event', id: 'derma-darah' };
  for (const r of [study(s, rng), activity(s, 'gim', rng), buy(s, 'vehicle', 'kecil'), findPartner(s, rng), applyJob(s, 'dev', rng)]) {
    assert.equal(r.ok, false);
  }
  assert.match(buyBlock(s, 'vehicle', 'kecil'), /Jawab soalan/);
  s.pending = null;
  assert.equal(buyBlock(s, 'vehicle', 'kecil', 'cash'), '');
  s.money = 0;
  assert.match(buyBlock(s, 'vehicle', 'kecil', 'cash'), /Wang tidak cukup/);
  assert.match(buyBlock(s, 'vehicle', 'kecil', 'loan'), /deposit/);
  s.alive = false;
  assert.match(busyBlock(s), /berakhir/);
});

test('an old save with content since taken out loses it, not the game', () => {
  const { s } = worker(6, 30);
  s.pending = { kind: 'event', id: 'tiada-lagi' };
  s.queue = [{ kind: 'event', id: 'tiada-juga' }, { kind: 'event', id: 'derma-darah' }];
  s.conditions = [{ id: 'penyakit-lama', since: 20 }];
  s.job = { id: 'kerja-lama', title: 'x', org: 'x', salary: 3000, years: 1 };
  tidySaved(s);
  assert.equal(s.pending, null);
  assert.deepEqual(s.queue.map((q) => q.id), ['derma-darah']);
  assert.deepEqual(s.conditions, []);
  assert.equal(s.job, null);
});

test('living costs rise with prices; gig and part-time pay does not rise; a student keeps the allowance', () => {
  const { s, rng } = worker(7, 30);
  // RM5,000 a month: half the take-home pay is more than the base.
  assert.equal(livingCost(s, 0), Math.max(priced(s, LIVING.working), Math.round(5000 * 12 * 0.8 * LIVING.lifestyle)));
  s.age = 60;
  assert.ok(livingCost(s, 0) > LIVING.working * 2);
  const rider = worker(7, 30).s;
  rider.job = { id: 'rider', title: 'x', org: 'x', salary: 2200, years: 0, promoted: false };
  rider.pending = null;
  ageUp(rider, rng);
  assert.equal(rider.job.salary, 2200);
  const dev = worker(7, 30).s;
  dev.job = { id: 'dev', title: 'x', org: 'x', salary: 6400, years: 0, promoted: false };
  ageUp(dev, rng);
  assert.equal(dev.job.salary, Math.round(6400 * (1 + RAISE)));
  // A student working part-time: the allowance still comes, no full-time living cost, no PTPTN repaid.
  const st = worker(8, 20).s;
  Object.assign(st.edu, { stage: 'universiti', scholar: false, private: false, year: 0, years: 3 });
  st.job = { id: 'pt-kedai', title: 'x', org: 'x', salary: 800, years: 0, promoted: false };
  st.debt = 5000;
  assert.equal(livingCost(st, 0), 0);
});

test('KWSP: the flexible withdrawal comes out of the savings, and only when there are some', () => {
  const ev = eventById('kwsp-fleksibel');
  const { s, rng } = worker(9, 45);
  s.kwsp = 0;
  assert.equal(ev.when(s), false);
  s.kwsp = 100000;
  const money = s.money;
  s.pending = { kind: 'event', id: ev.id };
  choose(s, 1, rng);
  assert.equal(100000 - s.kwsp, s.money - money);
  assert.ok(s.kwsp < 100000);
});

test('the activities of a child come out of a yearly family budget, by class', () => {
  const s = newLife(rngOf(3), {});
  Object.assign(s, { age: 12, cls: 'B40' });
  assert.equal(kidsLeft(s), KIDS_BUDGET.B40);
  assert.ok(activity(s, 'muzik', rngOf(1)).ok); // RM2,400 of B40's RM2,500
  assert.ok(kidsLeft(s) < 200);
  const lessons = ACTIVITIES.find((a) => a.id === 'bahasa'); // RM2,400, from 10
  assert.match(activityBlock(s, lessons), /Bajet keluarga: baki/);
  assert.equal(activity(s, 'bahasa', rngOf(1)).ok, false);
  assert.ok(activity(s, 'baca', rngOf(1)).ok); // free is always open
  s.age = 13; // a new year, a new budget
  assert.equal(kidsLeft(s), KIDS_BUDGET.B40);
});

test('study adds less the more one knows; a step of a future stops coming after a few tries', () => {
  const gain = (smarts) => {
    const s = newLife(rngOf(4), {});
    Object.assign(s, { age: 10 });
    s.edu.stage = 'rendah';
    s.stats.smarts = smarts;
    study(s, rngOf(2));
    return s.stats.smarts - smarts;
  };
  assert.ok(gain(30) >= 3 && gain(95) <= 1, `${gain(30)} vs ${gain(95)}`);
  const s = newLife(rngOf(5), {});
  const h = helpers(s, rngOf(1));
  for (let i = 0; i < FATE_TRIES; i++) h.later('sasterawan', 0);
  s.path.tulis = 100;
  s.age = 30;
  assert.equal(eventById('sasterawan-1').when(s), false);
});

test('old age: most reach 75, some 90, and few 100', () => {
  assert.ok(OLD_AGE.base < 0.03 && OLD_AGE.grow > 1);
  // The yearly chance before habits: about 1.5% at 70, about 20% at 100.
  const at = (age) => OLD_AGE.base * OLD_AGE.grow ** (age - 70);
  assert.ok(at(70) < 0.02 && at(100) > 0.15 && at(100) < 0.25);
});

test('the score sets lives apart: a good name and happiness count above the middle', () => {
  const { s } = worker(10, 70);
  s.alive = false;
  Object.assign(s, { karma: 50 });
  s.stats.happy = 40;
  const part = (name) => lifeScore(s).parts.find(([n]) => n === name)[1];
  assert.equal(part('Nama baik'), 0);
  assert.equal(part('Kebahagiaan'), 0);
  s.karma = 100;
  s.stats.happy = 100;
  assert.equal(part('Nama baik'), SCORE.karmaMax);
  assert.equal(part('Kebahagiaan'), SCORE.happyMax);
  s.age = 100;
  assert.equal(part('Umur'), SCORE.yearsMax);
  assert.equal(SCORE_MAX, 30000);
  assert.equal(rm(-300), '−RM 300');
});

test('names: a child never repeats a name in the family, and Wan or Nik passes from father to child', () => {
  const rng = rngOf(7);
  for (let i = 0; i < 300; i++) {
    const son = pickGiven(rng, 'melayu', true, 'Nik Faris bin Razak');
    assert.ok(son.startsWith('Nik ') && son !== 'Nik Faris' && son !== 'Nik Razak', son);
    const girl = pickGiven(rng, 'melayu', false, 'Wan Hafiz bin Wan Ismail');
    assert.ok(girl.startsWith('Wan '), girl);
    const plain = pickGiven(rng, 'melayu', true, 'Ahmad Danial bin Yusof');
    assert.ok(!/^(Wan|Nik) /.test(plain) && plain !== 'Ahmad Danial', plain);
    const tan = pickGiven(rng, 'cina', true, 'Jason Tan', ['Kevin Tan', 'Michelle Tan']);
    assert.ok(!['Jason', 'Kevin'].includes(tan), tan);
    const anak = pickGiven(rng, 'india', false, 'Arvind a/l Muthu', ['Priya a/p Arvind']);
    assert.notEqual(anak, 'Priya');
  }
  // Six generations of sons, each family remembering the last three: no name comes back.
  for (const eth of ['melayu', 'cina', 'india', 'borneo']) {
    for (let seed = 1; seed <= 50; seed++) {
      const r = rngOf(seed);
      const line = [eth === 'melayu' ? 'Nik Faris bin Razak' : eth === 'india' ? 'Arvind a/l Muthu' : `Jason ${eth === 'cina' ? 'Tan' : 'Matius'}`];
      for (let g = 0; g < 6; g++) {
        const father = line.at(-1);
        const name = childName(eth, pickGiven(r, eth, true, father, line.slice(-3)), true, father);
        assert.ok(!line.slice(-3).some((n) => givenName(n) === givenName(name)), `${line.join(' → ')} → ${name}`);
        line.push(name);
      }
    }
  }
  for (const e of CHOICES_ETH) for (const list of [e.male, e.female]) assert.ok(list.length >= 30 && new Set(list).size === list.length, e.id);
});
