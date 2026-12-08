// Hikayat Warga: kesan-akibat, the consequences of how a life is lived. The engine (life.js)
// runs these every year after the habits drift (HABITS in data.js); nothing here imports the
// engine, so a new rule is just another object in a list.
//
// KESAN, the yearly rules. Each is checked once a year, in order:
//   id        unique; with `once`, also the mark that keeps it to one time a life (s.marks)
//   min, max  the ages it applies at (optional)
//   when(s, h) whether it applies to this life this year (optional; h as below, for h.worth())
//   chance    the yearly chance once it applies: a number, or (s) => number (default: always)
//   once      true: at most once a life
//   do(h, s)  the effect, through the same helpers as the events (h.stat, h.habit, h.money,
//             h.karma, h.log, h.diagnose, h.has, h.checkUp, h.fatal, h.int, h.pick, h.chance, …;
//             see helpers in life.js). It may also set plain fields of `s` (s.blacklist, s.cls).
//
// PANJANG_UMUR, what changes the yearly chance of dying of old age (from 70): each that applies
// multiplies it (`times`) and then adds to it (`plus`).
//
// Habits: s.habits holds each HABITS counter (0 to 100). Illnesses lean on them through
// `habitRisk` in DISEASES. Debt's terms (interest, arrears, auction prices, AKPK, Ah Long,
// bankruptcy) are in DEBT (data.js).

import { DEBT } from './data.js';
import { TAKDIR_KESAN } from './takdir.js';

const hb = (s, key) => s.habits?.[key] ?? 0;
const unsecured = (s) => Math.max(0, -s.money) + (s.along?.owed ?? 0);
const onLoan = (s, kind) => (kind === 'vehicle' ? s.owned.vehicles : s.owned.homes).some((x) => x.loan);

export const KESAN = [
  // ---------- hutang: when the money runs out ----------
  // Instalments missed (yearMoney counts them): the car is taken back, then the house is auctioned.
  {
    id: 'tarik-kereta', min: 18, when: (s) => s.arrears >= DEBT.carArrears && onLoan(s, 'vehicle'),
    do: (h) => {
      const car = h.repossess('vehicle', DEBT.carSale);
      h.stat('happy', -10);
      h.log(`Ansuran tertunggak terlalu lama: bank *menarik ${car.name}* anda. Dilelong pada harga ${h.rm(car.sale)} untuk menebus pinjaman.`, 'sedih');
    },
  },
  {
    id: 'lelong-rumah', min: 18, when: (s) => s.arrears >= DEBT.homeArrears && onLoan(s, 'home'),
    do: (h) => {
      const home = h.repossess('home', DEBT.homeSale);
      h.stat('happy', -20);
      h.log(`Notis lelong ditampal di pintu. *${home.name} anda dilelong* pada harga ${h.rm(home.sale)}, jauh di bawah nilai pasaran.`, 'sedih');
    },
  },
  // AKPK: a year of the plan; at the end, the record is clean.
  {
    id: 'akpk-bayar', when: (s) => Boolean(s.akpk),
    do: (h, s) => {
      const pay = Math.ceil(s.akpk.owed / s.akpk.years);
      h.money(-pay);
      s.akpk.owed -= pay;
      s.akpk.years -= 1;
      h.habit('debt', -10);
      if (s.akpk.years > 0) return;
      s.akpk = null;
      s.blacklist = false;
      h.habit('debt', -100);
      h.stat('happy', 12);
      h.log('*Tamat program AKPK.* Semua hutang dalam pelan dilangsaikan, dan rekod CCRIS anda kembali bersih.', 'baik');
    },
  },
  // A loan shark's debt: paid if the money is there; else it grows, with paint and threats.
  {
    id: 'ah-long', when: (s) => Boolean(s.along),
    do: (h, s) => {
      if (s.money >= s.along.owed) {
        h.money(-s.along.owed);
        h.log(`Ah Long datang menuntut, dan anda langsaikan *${h.rm(s.along.owed)}*. Lega.`, 'wang');
        s.along = null;
        return;
      }
      if (h.chance(DEBT.alongRaid)) {
        s.along = null;
        h.log('Polis *menumpaskan sindiket Ah Long* di kawasan anda. Hutang itu lenyap bersama mereka.', 'baik');
        return;
      }
      s.along.owed = Math.round(s.along.owed * DEBT.alongGrowth);
      h.stat('happy', -12);
      h.karma(-2);
      if (h.chance(0.1)) {
        h.stat('health', -15);
        h.log(`Ah Long hilang sabar: anda *dipukul* di tempat letak kereta. Hutang kini ${h.rm(s.along.owed)}.`, 'sedih');
      } else {
        h.log(h.pick([
          `Pintu rumah *disimbah cat merah*, dengan tulisan "BAYAR HUTANG". Hutang Ah Long kini ${h.rm(s.along.owed)}.`,
          `Gambar anda ditampal di tiang-tiang lampu sekitar taman: "PENIPU, BAYAR HUTANG". Hutang kini ${h.rm(s.along.owed)}.`,
          `Panggilan ugutan setiap malam, ke telefon anda dan keluarga. Hutang Ah Long kini ${h.rm(s.along.owed)}.`,
        ]), 'sedih');
      }
    },
  },
  // Bankruptcy: a creditor files once the unsecured debt passes RM100,000.
  {
    id: 'muflis', min: 18, when: (s) => !s.bankrupt && unsecured(s) > DEBT.bankruptAt, chance: DEBT.bankruptChance,
    do: (h, s) => {
      const owed = unsecured(s);
      const sold = h.bankrupt();
      h.stat('happy', -15);
      h.log(`Pemiutang memfailkan petisyen, dan Mahkamah Tinggi *mengisytiharkan anda muflis* (hutang ${h.rm(owed)}). Jabatan Insolvensi mengambil alih${sold ? ' dan melelong harta anda' : ''}. Tiada pinjaman, hartanah atau perjalanan ke luar negara selama ${DEBT.bankruptYears} tahun.`, 'sedih');
    },
  },
  {
    id: 'muflis-tahunan', when: (s) => Boolean(s.bankrupt),
    do: (h, s) => {
      if (s.age - s.bankrupt.since >= DEBT.bankruptYears) {
        s.bankrupt = null;
        s.blacklist = false;
        h.habit('debt', -100);
        h.stat('happy', 15);
        h.log('*Pelepasan muflis.* Selepas tiga tahun mematuhi syarat Jabatan Insolvensi, anda bebas memulakan hidup baharu.', 'baik');
        return;
      }
      if (s.job) h.money(-Math.round(s.job.salary * 12 * DEBT.bankruptCut));
      h.stat('happy', -3);
    },
  },
  // An overdraft costs interest and charges, and the debt habit grows with it.
  {
    id: 'faedah-tunggakan', min: 18, when: (s) => s.money < 0,
    do: (h, s) => {
      h.money(-Math.round(-s.money * DEBT.overdraft));
      h.habit('debt', 8);
    },
  },
  // Three years in the red weigh on the body and the mind.
  {
    id: 'tekanan-hutang', min: 18, when: (s) => s.redYears >= 3,
    do: (h, s) => {
      h.stat('health', -1);
      h.stat('happy', -2);
      if (s.age >= 35 && h.chance(0.02)) h.diagnose('darah-tinggi', 'akibat tekanan hutang bertahun-tahun');
    },
  },
  {
    id: 'talian-kasih', min: 18, once: true, when: (s) => s.redYears >= 3,
    do: (h) => h.log('Tekanan hutang: susah tidur, kerap sakit kepala, mudah marah. Jangan pendam seorang diri: *Talian Kasih 15999* atau kaunselor AKPK sedia mendengar.', 'sedih'),
  },

  // Money troubles at home: a partner quarrels over the bills (a dating one sooner leaves).
  {
    id: 'gaduh-duit', min: 18, when: (s) => s.money < 0 && s.family.some((p) => p.id === 'pasangan' && p.alive),
    do: (h, s) => {
      const p = s.family.find((x) => x.id === 'pasangan' && x.alive);
      p.bond = Math.max(0, p.bond - (p.married ? 4 : 8));
      if (h.chance(0.5)) h.log(`Anda dan ${p.name} asyik bergaduh tentang duit. Bil tertunggak di atas meja.`, 'sedih');
    },
  },

  // ---------- the body and the habits ----------
  // An active body ages slower: from 50 it gives back part of the yearly decline, from 65 all of it.
  {
    id: 'badan-cergas', min: 50, when: (s) => hb(s, 'fitness') >= 50,
    do: (h, s) => h.stat('health', h.int(1, 2) + (s.age >= 65 ? h.int(1, 4) : 0)),
  },
  // The check-up at 40 says where the habits stand, and names any illness that only showed signs.
  {
    id: 'saringan-40', min: 40, max: 40, once: true,
    do: (h, s) => {
      const found = [
        hb(s, 'sugar') >= 40 && 'gula darah tinggi (pra-diabetes)',
        hb(s, 'lung') >= 35 && 'fungsi paru-paru lemah',
        hb(s, 'fitness') >= 50 && 'badan cergas untuk usia anda',
      ].filter(Boolean);
      const hidden = (s.conditions ?? []).some((c) => c.known === false);
      const said = found.length ? `Doktor dapati: ${found.join(', ')}.` : hidden ? 'Doktor minta ujian lanjut.' : 'Semuanya normal. Teruskan gaya hidup sihat!';
      h.log(`*Saringan kesihatan umur 40.* ${said}`, hidden || found.some((f) => !f.startsWith('badan')) ? 'sedih' : 'baik');
      h.checkUp('Saringan umur 40');
    },
  },
  // Sweet drinks since young: diabetes from 40, and in the worst case a foot from 65.
  {
    id: 'kencing-manis-gula', min: 40, when: (s) => hb(s, 'sugar') >= 40,
    chance: (s) => 0.1 + (hb(s, 'sugar') - 40) / 300,
    do: (h) => h.diagnose('kencing-manis', 'akibat tabiat air manis sejak muda'),
  },
  {
    id: 'potong-kaki', min: 65, once: true, chance: 0.15,
    when: (s) => hb(s, 'sugar') >= 75 && (s.conditions ?? []).some((c) => c.id === 'kencing-manis'),
    do: (h) => {
      h.stat('health', -15);
      h.stat('happy', -20);
      h.log('Luka kecil di kaki tidak sembuh-sembuh. Komplikasi kencing manis: *kaki anda terpaksa dipotong*.', 'sedih');
    },
  },
  // Smoke and vape: the lungs or the heart from 50.
  {
    id: 'paru-jantung', min: 50, when: (s) => hb(s, 'lung') >= 35,
    chance: (s) => 0.08 + (hb(s, 'lung') - 35) / 300,
    do: (h) => h.diagnose(h.chance(0.5) ? 'copd' : 'jantung', 'akibat rokok dan vape bertahun-tahun'),
  },
  // Debt: on CTOS/CCRIS at 50 (no loans), off again under 25, and a weight on the mind meanwhile.
  {
    id: 'ctos', min: 18, when: (s) => hb(s, 'debt') >= 50 && !s.blacklist,
    do: (h, s) => {
      s.blacklist = true;
      h.log('Bank tolak permohonan anda: nama anda *disenarai hitam CTOS/CCRIS*. Tiada pinjaman sehingga rekod bersih.', 'sedih');
    },
  },
  {
    id: 'ctos-bersih', when: (s) => s.blacklist && hb(s, 'debt') < 25 && !s.bankrupt && s.money >= 0,
    do: (h, s) => {
      s.blacklist = false;
      h.log('Rekod CCRIS anda kembali *bersih*. Bank sudi berurusan semula.', 'baik');
    },
  },
  { id: 'ctos-tekanan', when: (s) => s.blacklist, do: (h) => h.stat('happy', -4) },
  // Saving all life: a comfortable T20 pensioner.
  {
    id: 'pesara-t20', min: 55, once: true,
    when: (s, h) => hb(s, 'saving') >= 50 && h.worth() >= 500000,
    do: (h, s) => {
      s.cls = 'T20';
      h.log('Hasil simpanan sejak muda berganda. Anda kini *pesara T20*, selesa dan tidak bergantung kepada sesiapa.', 'baik');
    },
  },
  {
    id: 'seabad', min: 100, max: 100, once: true,
    do: (h) => {
      h.stat('happy', 15);
      h.log('*Seabad!* Anda menyambut ulang tahun ke-100. Wakil kerajaan negeri datang menyampaikan penghargaan.', 'baik');
    },
  },
  // ---------- takdir: the risks of each future (takdir.js) ----------
  ...TAKDIR_KESAN,
];

export const PANJANG_UMUR = [
  { id: 'cergas', when: (s) => hb(s, 'fitness') >= 50, times: 0.6 }, // an active body lasts towards 90 to 100
  { id: 'paru-perokok', when: (s) => hb(s, 'lung') >= 35 && s.age >= 75, plus: 0.08 }, // a smoker's lungs make 75 hard
];
