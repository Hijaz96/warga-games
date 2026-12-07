// Hikayat Warga: peluang, the chance of a yes. A university (UPU, a private one), an employer,
// someone the player would like to meet and the family of the one they want to marry each say
// yes or no by chance, built from the life's own record. Nothing here imports the engine: a new
// criterion is one more factor in a list (life.js: chanceOf).
//
//   PELUANG[kind] = { base(s, x), min, max, factors }
//   base(s, x)  the chance before the factors; x is what is decided on (a course, a job, the
//               partner), or nothing
//   min, max    the chance is kept between them (a no is never certain, nor a yes)
//   factors     [{ id, when(s, x), times, why }]: each that fits multiplies the chance by
//               `times`; of those that lower it, the one that lowers it most gives the reason
//               for a no (`why`: words, or (s, x) => words), in the diary and the toast.
//
// The chances are never shown to the player: they find out by trying.

import { PUBLIC_BASE, PUBLIC_PER_AB, PUBLIC_MAX, PRIVATE_EASIER, JOBS } from './data.js';

// An employer looks at the age; an app (`gig`) or one's own business (`capital`) does not.
const hired = (job) => !job.gig && !job.capital;

const studying = (s) => ['universiti', 'menengah', 'rendah'].includes(s.edu?.stage);
const jobless = (s) => !s.job && !studying(s) && !s.retired;
const broke = (s) => s.money < 0;
const civilServant = (s) => Boolean(s.job && JOBS.find((j) => j.id === s.job.id)?.gov);

export const PELUANG = {
  // UPU, a public university: mostly the A's and B's (90% academic merit), then the co-curriculum
  // (10%), and the fight for a place in a course that wants the best.
  upu: {
    base: (s) => PUBLIC_BASE + PUBLIC_PER_AB * (s.edu.spmAB ?? s.edu.spmA ?? 0),
    min: 0.02,
    max: PUBLIC_MAX,
    factors: [
      { id: 'koko-aktif', when: (s) => (s.edu.koko ?? 0) >= 3, times: 1.2 },
      { id: 'koko-tiada', when: (s) => s.edu.koko === 0, times: 0.8, why: 'markah kokurikulum (10% merit UPU) terlalu rendah' },
      { id: 'kursus-sengit', when: (s, c) => c && c.minSmarts >= 75 && (s.edu.spmScore ?? 0) < c.minSmarts + 5, times: 0.7, why: (s, c) => `persaingan sengit untuk ${c.name}` },
    ],
  },
  // A private university: most who can pay get in, a bare pass less often.
  swasta: {
    base: () => 0.9,
    min: 0.3,
    max: 0.97,
    factors: [
      { id: 'cukup-makan', when: (s, c) => c && (s.edu.spmScore ?? 0) < c.minSmarts - PRIVATE_EASIER + 4, times: 0.6, why: 'keputusan anda cukup-cukup makan untuk kursus ini' },
      { id: 'koko-tiada', when: (s) => s.edu.koko === 0, times: 0.9, why: 'tiada rekod kokurikulum' },
    ],
  },
  // A job interview: smarts against what the post wants, then the rest of the record. For a
  // business of one's own (`capital`), the money to start it.
  kerja: {
    base: (s, job) => 0.55 + (s.stats.smarts - job.minSmarts) / 30,
    min: 0.03,
    max: 0.95,
    factors: [
      { id: 'pengalaman', when: (s) => Boolean(s.best), times: 1.15 },
      { id: 'dekan', when: (s, job) => job.degree && (s.edu.dekan ?? 0) > 0, times: 1.2 },
      { id: 'alumni-uitm', when: (s, job) => job.org === 'UiTM' && s.edu.uitm, times: 1.2 },
      { id: 'kaunter', when: (s, job) => job.front && s.stats.looks < 35, times: 0.75, why: 'majikan mahukan calon yang lebih yakin di kaunter' },
      { id: 'tak-bersemangat', when: (s) => s.stats.happy < 25, times: 0.8, why: 'anda kelihatan tidak bersemangat semasa temu duga' },
      { id: 'kesihatan', when: (s) => s.stats.health < 35, times: 0.6, why: 'anda gagal pemeriksaan kesihatan' },
      { id: 'umur-45', when: (s, job) => hired(job) && s.age >= 45 && s.age < 55, times: 0.6, why: 'majikan mahukan calon yang lebih muda' },
      { id: 'umur-55', when: (s, job) => hired(job) && s.age >= 55 && s.age < 60, times: 0.2, why: 'anda terlalu hampir umur persaraan 60 tahun' },
      { id: 'umur-60', when: (s, job) => hired(job) && s.age >= 60, times: 0.1, why: 'anda sudah melepasi umur persaraan' },
      { id: 'muflis-kerajaan', when: (s, job) => job.gov && s.bankrupt, times: 0.15, why: 'status muflis anda dikesan dalam tapisan keselamatan' },
      { id: 'muflis-pengarah', when: (s, job) => job.company && s.bankrupt, times: 0.1, why: 'orang muflis tidak boleh menjadi pengarah syarikat' },
      { id: 'ctos-kewangan', when: (s, job) => job.finance && s.blacklist, times: 0.5, why: 'firma kewangan menyemak rekod CTOS anda' },
      { id: 'rekod-kerajaan', when: (s, job) => job.gov && s.record, times: 0.2, why: 'rekod polis anda muncul dalam tapisan keselamatan' },
      { id: 'rekod-swasta', when: (s, job) => !job.gov && !job.capital && s.record, times: 0.6, why: 'majikan menyemak rekod polis anda' },
      { id: 'tiada-modal', when: (s, job) => job.capital && s.money < job.capital, times: 0.3, why: (s, job) => `modal tidak cukup (perlu sekitar RM${job.capital.toLocaleString('en-MY')})` },
    ],
  },
  // Looking for love: looks first, then what others see of the life.
  jodoh: {
    base: (s) => 0.3 + s.stats.looks / 250,
    min: 0.03,
    max: 0.9,
    factors: [
      { id: 'gaji-besar', when: (s) => (s.job?.salary ?? 0) >= 6000, times: 1.25 },
      { id: 'cergas', when: (s) => (s.habits?.fitness ?? 0) >= 50, times: 1.1 },
      { id: 'pokai', when: broke, times: 0.5, why: 'poket kosong, akaun merah: siapa yang sudi?' },
      { id: 'muflis', when: (s) => Boolean(s.bankrupt), times: 0.4, why: 'status muflis anda membuatkan ramai menjauh' },
      { id: 'ah-long', when: (s) => Boolean(s.along), times: 0.4, why: 'cerita cat merah di pintu rumah anda sudah tersebar' },
      { id: 'menganggur', when: (s) => jobless(s) && s.age >= 23, times: 0.6, why: 'bila ditanya kerja apa, anda terdiam' },
      { id: 'murung', when: (s) => s.stats.happy < 30, times: 0.7, why: 'anda lebih banyak berkurung di rumah' },
      { id: 'sakit', when: (s) => s.stats.health < 30, times: 0.7, why: 'kesihatan anda tidak mengizinkan' },
      { id: 'umur-40', when: (s) => s.age >= 40 && s.age < 55, times: 0.8, why: 'kenalan sebaya kebanyakannya sudah berkahwin' },
      { id: 'umur-55', when: (s) => s.age >= 55, times: 0.6, why: 'kenalan sebaya kebanyakannya sudah berkahwin' },
      { id: 'reputasi', when: (s) => s.karma < 25, times: 0.7, why: 'reputasi anda tidak baik dalam kalangan kenalan' },
      { id: 'perokok', when: (s) => s.smoker, times: 0.85, why: 'bau rokok tidak disenangi' },
      { id: 'cerai', when: (s) => (s.divorces ?? 0) >= 2, times: 0.75, why: 'sejarah dua kali bercerai membuatkan orang ragu-ragu' },
    ],
  },
  // A proposal: the partner's heart (the bond, how long together) and the family's blessing
  // (restu), which looks at work and money.
  kahwin: {
    base: (s, p) => 0.5 + (p.bond - 60) / 80,
    min: 0.05,
    max: 0.97,
    factors: [
      { id: 'kerja-kerajaan', when: civilServant, times: 1.15 }, // a steady government job pleases a family
      { id: 'baru-kenal', when: (s, p) => s.age - p.since < 1, times: 0.5, why: (s, p) => `${p.name} rasa masih terlalu awal` },
      { id: 'menganggur', when: jobless, times: 0.5, why: 'bakal mentua bertanya, "Kerja apa?", dan tidak berpuas hati' },
      { id: 'pokai', when: broke, times: 0.5, why: 'keluarganya risau tentang hutang anda' },
      { id: 'muflis', when: (s) => Boolean(s.bankrupt), times: 0.3, why: 'keluarganya tidak merestui menantu yang muflis' },
      { id: 'ah-long', when: (s) => Boolean(s.along), times: 0.3, why: 'keluarganya dapat tahu tentang hutang Ah Long anda' },
      { id: 'cerai', when: (s) => (s.divorces ?? 0) >= 1, times: 0.85, why: 'keluarganya ragu-ragu dengan status anda' },
      { id: 'reputasi', when: (s) => s.karma < 25, times: 0.7, why: 'keluarganya mendengar cerita kurang baik tentang anda' },
    ],
  },
};
