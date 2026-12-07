// Hikayat Warga: takdir, the futures a life can grow into. What a life does, year after year,
// builds tendencies (TRACKS, s.path: 0 to 100): a child selling kerepek at school, a teenager who
// wins the pidato, the money kept from a wallet found. A tendency strong enough opens the steps
// of a future (DESTINIES): three milestone events, each a choice, each with a way to say no.
// Every future has its risks (TAKDIR_KESAN, the yearly rules), and the two dark ones (a scammer,
// a gangster) end in prison more often than not. Nothing here imports the engine.
//
// TRACKS      { id, label, dark? }: a tendency; `label` is shown on the Kerjaya tab (Hala Tuju).
// DESTINIES   { id, track, name, steps: [3 titles], jobs: [3 job ids or ''], legacy: [3 words],
//             crime?, honor? }: a future. A step's job (JOBS in data.js, `destiny`) is taken
//             when the step is reached; a crime job never counts as a career. `legacy` is how the
//             memorial remembers each step (no " dan "); `honor` the title the top step brings.
// TAKDIR_EVENTS  the steps, as events (events.js: same shape). `step()` adds what every step
//             asks: the tendency at STEP_AT, the step before it reached, not waiting (a no, or a
//             try that failed, sets a wait: h.later), and not in prison. Life.js asks one that
//             fits, some years (FATE_CHANCE), on top of the year's other events.
// PRISON      the events of a life in prison (`inJail`: the only ones that come there).
// TAKDIR_KESAN   the yearly consequences of the futures (kesan.js: same shape).
//
// Helpers (life.js): h.path(track, d), h.fate(destiny, step) (the step's job too), h.later(destiny,
// years), h.follow(n) (followers), h.jail(years), h.post(job) (a post without a step: a coach).

import { JOBS } from './data.js';

/** The course a doctor needs (data.js COURSES: 'mbbs'). */
export const MBBS = 'Ijazah Perubatan';

export const TRACKS = [
  { id: 'niaga', label: 'Jiwa usahawan' },
  { id: 'pimpin', label: 'Bakat memimpin' },
  { id: 'tadbir', label: 'Bakat mentadbir' },
  { id: 'seni', label: 'Bakat seni' },
  { id: 'tular', label: 'Pengaruh media sosial' },
  { id: 'licik', label: 'Licik', dark: true },
  { id: 'sukan', label: 'Bakat sukan' },
  { id: 'dakwah', label: 'Jiwa pendakwah' },
  { id: 'rawat', label: 'Jiwa penyembuh' },
  { id: 'samseng', label: 'Darah samseng', dark: true },
  { id: 'tulis', label: 'Bakat menulis' },
  { id: 'masak', label: 'Air tangan' },
  { id: 'cipta', label: 'Minda pencipta' },
  { id: 'gamer', label: 'Refleks gamer' },
];

/** A tendency's level in words, from its value: '' below the first. */
export const TRACK_LEVELS = [[70, 'Menonjol'], [40, 'Berkembang'], [15, 'Berputik']];
export const trackLevel = (v) => TRACK_LEVELS.find(([at]) => v >= at)?.[1] ?? '';
/** The tendency each step needs (step 1, 2, 3). */
export const STEP_AT = [0, 30, 50, 70];

export const DESTINIES = [
  {
    id: 'usahawan', track: 'niaga', name: 'Usahawan Berjaya', honor: "Dato'",
    steps: ['Pemilik perniagaan sendiri', 'Usahawan PKS', 'Usahawan Berjaya'], jobs: ['', 'usahawan', 'tauke'],
    legacy: ['pernah membuka perniagaan sendiri', 'usahawan yang membuka peluang kerja', 'usahawan berjaya yang membina empayar sendiri'],
  },
  {
    id: 'pemimpin', track: 'pimpin', name: 'Pemimpin Negara', honor: 'Tan Sri',
    steps: ['Ketua cawangan', 'Ahli Dewan Undangan Negeri', 'Menteri'], jobs: ['', 'adun', 'menteri'],
    legacy: ['suara orang kampung di cawangan', 'wakil rakyat yang turun padang', 'pemimpin negara yang duduk di Kabinet'],
  },
  {
    id: 'pegawai', track: 'tadbir', name: 'Pegawai Besar Kerajaan', honor: 'Tan Sri',
    steps: ['Pegawai Gred 48', 'Pengarah Jabatan', 'Ketua Setiausaha'], jobs: ['', 'pengarah', 'ksu'],
    legacy: ['penjawat awam yang naik pangkat', 'pengarah jabatan yang tegas', 'Ketua Setiausaha yang mentadbir sebuah kementerian'],
  },
  {
    id: 'popstar', track: 'seni', name: 'Popstar', honor: "Dato'",
    steps: ['Finalis pertandingan nyanyian', 'Penyanyi Profesional', 'Popstar Negara'], jobs: ['', 'penyanyi', 'popstar'],
    legacy: ['suara emas dari pertandingan nyanyian', 'penyanyi yang lagunya masih diputar', 'popstar negara yang lagunya dinyanyikan semua'],
  },
  {
    id: 'pempengaruh', track: 'tular', name: 'Pempengaruh Media Sosial',
    steps: ['Pencipta kandungan tular', 'Pempengaruh Media Sosial', 'Pempengaruh Ternama'], jobs: ['', 'pempengaruh', 'selebriti'],
    legacy: ['pernah tular di media sosial', 'pempengaruh yang diikuti ramai', 'pempengaruh dengan sejuta pengikut'],
  },
  {
    id: 'scammer', track: 'licik', name: 'Scammer', crime: true,
    steps: ['Penipu dalam talian', 'Ahli Sindiket Penipuan', 'Ketua Sindiket'], jobs: ['', 'scammer', 'ketua-sindiket'],
    legacy: ['pernah menipu orang dalam talian', 'ahli sindiket yang menipu ramai mangsa', 'ketua sindiket penipuan yang dibenci mangsanya'],
  },
  {
    id: 'atlet', track: 'sukan', name: 'Atlet Negara', honor: "Dato'",
    steps: ['Atlet negeri', 'Atlet Kebangsaan', 'Pemenang pingat antarabangsa'], jobs: ['', 'atlet', 'olimpian'],
    legacy: ['pernah mewakili negeri di SUKMA', 'atlet yang membawa nama negara', 'wira sukan yang membawa pulang pingat'],
  },
  {
    id: 'pendakwah', track: 'dakwah', name: 'Pendakwah Terkenal',
    steps: ['Penceramah masjid', 'Pendakwah Televisyen', 'Tokoh Agama Negara'], jobs: ['', 'pendakwah', 'tokoh'],
    legacy: ['penceramah yang ditunggu jemaah', 'pendakwah yang dikenali seluruh negara', 'tokoh agama yang dihormati'],
  },
  {
    id: 'doktor', track: 'rawat', name: 'Doktor Pakar', honor: "Dato'",
    steps: ['Pegawai Perubatan Siswazah', 'Pegawai Perubatan', 'Doktor Pakar'], jobs: ['houseman', 'doktor', 'pakar'],
    legacy: ['doktor muda yang berjaga malam di wad', 'doktor yang merawat ribuan pesakit', 'doktor pakar yang menyelamatkan banyak nyawa'],
  },
  {
    id: 'samseng', track: 'samseng', name: 'Ketua Samseng', crime: true,
    steps: ['Budak suruhan geng', 'Ahli Kongsi Gelap', 'Tauke Kongsi Gelap'], jobs: ['', 'samseng', 'tauke-geng'],
    legacy: ['pernah menjadi budak suruhan geng', 'samseng yang ditakuti di lorong belakang', 'tauke kongsi gelap yang ditakuti'],
  },
  {
    id: 'sasterawan', track: 'tulis', name: 'Sasterawan Negara', honor: "Dato'",
    steps: ['Novelis', 'Penulis Sepenuh Masa', 'Sasterawan Negara'], jobs: ['', 'penulis', 'sasterawan'],
    legacy: ['novelis yang karyanya masih dibaca', 'penulis yang hidup dengan pena', 'Sasterawan Negara yang karyanya dikaji di sekolah'],
  },
  {
    id: 'chef', track: 'masak', name: 'Chef Selebriti',
    steps: ['Pemilik kedai makan', 'Chef Restoran', 'Chef Selebriti'], jobs: ['tukang-masak', 'chef', 'chef-tv'],
    legacy: ['tukang masak yang kedainya sentiasa penuh', 'chef yang masakannya dicari orang', 'chef selebriti yang resipinya diwarisi ramai'],
  },
  {
    id: 'saintis', track: 'cipta', name: 'Saintis Terbilang', honor: "Dato'",
    steps: ['Pencipta berpaten', 'Penyelidik Kanan', 'Saintis Terbilang'], jobs: ['', 'penyelidik', 'saintis'],
    legacy: ['pencipta yang memegang paten sendiri', 'penyelidik yang tekun di makmal', 'saintis terbilang yang penemuannya mengubah dunia'],
  },
  {
    id: 'esukan', track: 'gamer', name: 'Juara E-sukan',
    steps: ['Pemain pasukan e-sukan', 'Pemain E-sukan Profesional', 'Juara Dunia E-sukan'], jobs: ['', 'pro-gamer', 'juara-esukan'],
    legacy: ['pernah bermain untuk pasukan e-sukan', 'pemain e-sukan profesional', 'juara dunia e-sukan'],
  },
];

export const destinyById = (id) => DESTINIES.find((d) => d.id === id);
export const trackById = (id) => TRACKS.find((t) => t.id === id);

const track = (s, k) => s.path?.[k] ?? 0;
const fateOf = (s, id) => s.fate?.[id] ?? 0;
const onJob = (s, id, years = 0) => s.job?.id === id && s.job.years >= years;
/** The jobs of the dark paths: the police come for them (ditangkap). */
export const CRIME_JOBS = ['scammer', 'ketua-sindiket', 'samseng', 'tauke-geng'];
const GOV_TOP = ['pengarah', 'ksu', 'adun', 'menteri'];
/** A civil servant (JOBS: `gov`). */
const govJob = (s) => Boolean(s.job && JOBS.find((j) => j.id === s.job.id)?.gov);

/**
 * A step of a future as an event: its own `when` and what every step asks (the tendency at
 * `at`, STEP_AT by default; the step before; no wait; not in prison).
 */
/** A step is offered at most this many times (each "not yet" a try); then the chance has passed. */
export const FATE_TRIES = 3;

function step(id, n, ev) {
  const d = destinyById(id);
  const at = ev.at ?? STEP_AT[n];
  return {
    ...ev,
    id: `${id}-${n}`,
    takdir: id,
    step: n,
    when: (s) => !s.jail && fateOf(s, id) === n - 1 && track(s, d.track) >= at
      && (s.fateWait?.[id] ?? 0) <= s.age && (s.fateTries?.[id] ?? 0) < FATE_TRIES && (!ev.when || ev.when(s)),
  };
}

/** A step reached: the words to say. */
const rise = (h, id, n, words) => { h.fate(id, n); return words; };
/** Not this time: the step comes again in `years`, if the tendency is still there. */
const notYet = (h, id, years, words) => { h.later(id, years); return words; };

export const TAKDIR_EVENTS = [
  // ---------- Usahawan Berjaya ----------
  step('usahawan', 1, {
    min: 19, max: 55,
    title: 'Peluang membuka perniagaan',
    text: 'Sebuah lot kedai di pekan berhampiran kosong untuk disewa. Idea perniagaan yang lama anda simpan kini terasa sangat dekat.',
    choices: [
      { label: 'Guna simpanan sendiri, RM10,000', do: (h, s) => { h.money(-10000); if (h.chance(0.45 + track(s, 'niaga') / 200)) { h.stat('happy', 8); return rise(h, 'usahawan', 1, 'Kedai anda dibuka. Pelanggan pertama datang sebelum papan tanda siap dipasang.'); } h.stat('happy', -8); return notYet(h, 'usahawan', 3, 'Jualan perlahan, dan setahun kemudian kedai itu ditutup. Pahit, tapi anda belajar banyak.'); } },
      { label: 'Mohon pinjaman TEKUN', do: (h, s) => { h.habit('debt', 10); h.money(-3000); if (h.chance(0.4 + track(s, 'niaga') / 200)) { h.stat('happy', 6); return rise(h, 'usahawan', 1, 'Pinjaman TEKUN diluluskan. Anda berniaga dengan modal pinjaman dan membayar ansuran setiap bulan.'); } h.stat('happy', -4); return notYet(h, 'usahawan', 2, 'Permohonan pinjaman ditolak: rancangan perniagaan anda belum cukup kukuh.'); } },
      { label: 'Belum masanya', do: (h) => { h.stat('happy', -2); h.path('niaga', -8); return notYet(h, 'usahawan', 4, 'Anda lalu di depan lot kedai itu setiap hari. Bulan berikutnya, orang lain membuka kedai di situ.'); } },
    ],
  }),
  step('usahawan', 2, {
    min: 21, max: 60,
    title: 'Perniagaan anda berkembang',
    text: 'Pelanggan semakin ramai, dan pembekal menawarkan harga borong. Masa untuk berkembang?',
    choices: [
      { label: 'Buka cawangan kedua', do: (h, s) => { if (h.chance(0.45 + track(s, 'niaga') / 250 + s.stats.smarts / 400)) { h.stat('happy', 10); return rise(h, 'usahawan', 2, 'Cawangan kedua dibuka. Anda kini *Usahawan PKS* dengan pekerja sendiri.'); } h.money(-20000); h.habit('debt', 15); h.stat('happy', -10); return notYet(h, 'usahawan', 3, 'Cawangan kedua tidak bertahan. *RM20,000* lesap dalam sewa dan gaji.'); } },
      { label: 'Jual dalam talian ke seluruh negara', do: (h, s) => { h.stat('smarts', 2); if (h.chance(0.4 + track(s, 'niaga') / 250 + s.stats.smarts / 400)) { h.stat('happy', 8); return rise(h, 'usahawan', 2, 'Pesanan datang dari Perlis hingga Sabah. Anda kini *Usahawan PKS* dengan gudang sendiri.'); } h.stat('happy', -5); return notYet(h, 'usahawan', 2, 'Kedai dalam talian itu sunyi. Iklan berbayar habis, jualan masih perlahan.'); } },
      { label: 'Kekal kecil dan selesa', do: (h) => { h.stat('happy', 3); h.path('niaga', -5); return notYet(h, 'usahawan', 5, 'Kedai kecil, untung sederhana, dan anda pulang awal setiap petang.'); } },
    ],
  }),
  step('usahawan', 3, {
    min: 26, max: 65, when: (s) => onJob(s, 'usahawan', 3),
    title: 'Tawaran pelabur besar',
    text: 'Sebuah dana pelaburan mahu membeli separuh syarikat anda, dengan syarat ia berkembang ke seluruh negara dalam tiga tahun.',
    choices: [
      { label: 'Terima, kembangkan ke serata Malaysia', do: (h, s) => { if (h.chance(0.35 + track(s, 'niaga') / 200 + s.stats.smarts / 400)) { h.stat('happy', 15); return rise(h, 'usahawan', 3, 'Jenama anda kini ada di setiap negeri. Majalah perniagaan menggelar anda *Usahawan Berjaya*.'); } h.money(-40000); h.habit('debt', 20); h.stat('happy', -12); return notYet(h, 'usahawan', 4, 'Berkembang terlalu cepat: kos melambung dan pelabur menarik diri. *RM40,000* hilang.'); } },
      { label: 'Eksport ke luar negara', do: (h, s) => { h.stat('smarts', 2); if (h.chance(0.3 + track(s, 'niaga') / 200 + s.stats.smarts / 300)) { h.stat('happy', 14); return rise(h, 'usahawan', 3, 'Produk anda kini dijual di Singapura, Jakarta dan Dubai. Anda *Usahawan Berjaya*.'); } h.money(-25000); h.stat('happy', -8); return notYet(h, 'usahawan', 3, 'Kontena pertama tersangkut di pelabuhan berbulan-bulan. Rugi *RM25,000*.'); } },
      { label: 'Kekalkan syarikat sendiri', do: (h) => { h.stat('happy', 4); return notYet(h, 'usahawan', 6, 'Anda tolak tawaran itu. Syarikat kekal milik anda sepenuhnya, besar atau kecil.'); } },
    ],
  }),

  // ---------- Pemimpin Negara ----------
  step('pemimpin', 1, {
    min: 21, max: 55,
    title: (s) => `Bertanding Ketua ${s.gender === 'P' ? 'Wanita' : 'Pemuda'} cawangan`,
    text: 'Orang kampung dan anak muda mula datang kepada anda bila ada masalah. Ada yang mencadangkan anda bertanding dalam pemilihan parti peringkat cawangan.',
    choices: [
      { label: 'Bertanding, turun padang', do: (h, s) => { h.stat('health', -2); if (h.chance(0.4 + track(s, 'pimpin') / 200 + s.karma / 400)) { h.stat('happy', 8); return rise(h, 'pemimpin', 1, 'Anda menang! Kini anda ketua cawangan, dan telefon tak berhenti berbunyi.'); } h.stat('happy', -6); return notYet(h, 'pemimpin', 3, 'Kalah tipis kepada orang lama. Anda berjanji akan kembali.'); } },
      { label: 'Bertanding, berkempen di media sosial', do: (h, s) => { h.path('tular', 4); if (h.chance(0.35 + track(s, 'pimpin') / 200 + s.stats.looks / 400)) { h.stat('happy', 6); return rise(h, 'pemimpin', 1, 'Video ceramah anda dikongsi ribuan kali. Anda menang jawatan ketua cawangan.'); } h.stat('happy', -4); return notYet(h, 'pemimpin', 3, 'Ramai yang tekan suka, tapi tidak ramai yang datang mengundi.'); } },
      { label: 'Tolak, fokus kerja', do: (h) => { h.stat('smarts', 1); h.path('pimpin', -5); return notYet(h, 'pemimpin', 5, 'Politik boleh tunggu. Anda kembali kepada kerja harian.'); } },
    ],
  }),
  step('pemimpin', 2, {
    min: 25, max: 62,
    title: 'Pilihan raya negeri',
    text: 'Parti memilih anda sebagai calon Dewan Undangan Negeri di kawasan sendiri. Kempen tiga minggu bermula.',
    choices: [
      { label: 'Kempen dari rumah ke rumah, RM20,000', do: (h, s) => { h.money(-20000); h.stat('health', -3); if (h.chance(0.35 + track(s, 'pimpin') / 250 + s.karma / 300 + s.stats.looks / 600)) { h.stat('happy', 12); return rise(h, 'pemimpin', 2, 'Menang dengan majoriti selesa! Anda kini *Ahli Dewan Undangan Negeri*.'); } h.stat('happy', -10); return notYet(h, 'pemimpin', 4, 'Kalah dengan beberapa ratus undi. Lima tahun lagi untuk mencuba.'); } },
      { label: 'Janjikan pembangunan besar', do: (h, s) => { h.path('licik', 6); h.karma(-4); if (h.chance(0.45 + track(s, 'pimpin') / 250)) { h.stat('happy', 10); return rise(h, 'pemimpin', 2, 'Janji jambatan dan dewan baharu memikat pengundi. Anda kini *Ahli Dewan Undangan Negeri*.'); } h.stat('happy', -8); return notYet(h, 'pemimpin', 4, 'Pengundi tidak percaya janji besar itu. Anda kalah.'); } },
      { label: 'Tarik diri, beri laluan', do: (h) => { h.karma(3); h.stat('happy', -3); return notYet(h, 'pemimpin', 5, 'Anda beri laluan kepada calon lain. Parti menghargai pengorbanan anda.'); } },
    ],
  }),
  step('pemimpin', 3, {
    min: 30, max: 70, when: (s) => onJob(s, 'adun', 4),
    title: 'Dipanggil ke Putrajaya',
    text: 'Selepas sepenggal di Dewan Undangan Negeri, anda menang kerusi Parlimen. Perdana Menteri mahu melantik anda ke dalam Kabinet.',
    choices: [
      { label: 'Terima jawatan Menteri', do: (h, s) => { if (h.chance(0.5 + track(s, 'pimpin') / 200 + s.karma / 400)) { h.stat('happy', 15); return rise(h, 'pemimpin', 3, 'Anda mengangkat sumpah di hadapan Yang di-Pertuan Agong sebagai *Menteri*.'); } h.stat('happy', -4); return notYet(h, 'pemimpin', 3, 'Rombakan Kabinet ditangguhkan. Nama anda masih dalam senarai.'); } },
      { label: 'Minta jadi Timbalan Menteri dahulu', do: (h) => { h.stat('smarts', 2); h.stat('happy', 4); return notYet(h, 'pemimpin', 3, 'Anda belajar selok-belok kementerian sebagai timbalan.'); } },
      { label: 'Kekal berkhidmat di peringkat negeri', do: (h) => { h.karma(4); h.stat('happy', 2); return notYet(h, 'pemimpin', 8, 'Anda memilih kekal dekat dengan pengundi di kawasan sendiri.'); } },
    ],
  }),

  // ---------- Pegawai Besar Kerajaan ----------
  step('pegawai', 1, {
    min: 28, max: 55, when: (s) => govJob(s) && s.job.years >= 6 && s.edu.degree,
    title: 'Peperiksaan kenaikan pangkat',
    text: 'Ketua jabatan mencadangkan anda untuk Penilaian Tahap Kecekapan, laluan ke Gred 48.',
    choices: [
      { label: 'Belajar bersungguh-sungguh', do: (h, s) => { h.stat('smarts', 3); if (h.chance(0.45 + track(s, 'tadbir') / 200 + s.stats.smarts / 300)) { h.stat('happy', 6); h.raise(0.15); return rise(h, 'pegawai', 1, 'Lulus! Anda dinaikkan ke *Gred 48*, dengan gaji dan tanggungjawab baharu.'); } h.stat('happy', -5); return notYet(h, 'pegawai', 2, 'Gagal penilaian dengan beberapa markah. Anda diberi peluang tahun depan.'); } },
      { label: 'Ikut kursus INTAN dahulu', do: (h) => { h.stat('smarts', 4); h.path('tadbir', 5); return notYet(h, 'pegawai', 1, 'Kursus di INTAN membuka mata anda tentang pentadbiran awam.'); } },
      { label: 'Kekal di gred sekarang', do: (h) => { h.stat('happy', 3); return notYet(h, 'pegawai', 5, 'Kerja anda selesa, dan anda tidak mahu lebih daripada itu.'); } },
    ],
  }),
  step('pegawai', 2, {
    min: 35, max: 57, when: govJob,
    title: 'Jawatan Pengarah Jabatan',
    text: 'Jawatan Pengarah Jabatan di sebuah negeri lain kosong. Nama anda disebut dalam mesyuarat lembaga kenaikan pangkat.',
    choices: [
      { label: 'Mohon dan hadiri temu duga', do: (h, s) => { if (h.chance(0.4 + track(s, 'tadbir') / 200 + s.stats.smarts / 300 + s.karma / 500)) { h.stat('happy', 10); return rise(h, 'pegawai', 2, 'Anda dilantik sebagai *Pengarah Jabatan*. Bilik besar, tanggungjawab lebih besar.'); } h.stat('happy', -6); return notYet(h, 'pegawai', 3, 'Jawatan itu diberikan kepada pegawai yang lebih senior.'); } },
      { label: 'Minta sokongan kenalan berpengaruh', do: (h) => { h.path('licik', 6); h.karma(-6); if (h.chance(0.55)) { h.stat('happy', 6); return rise(h, 'pegawai', 2, 'Satu panggilan telefon, dan anda dilantik sebagai *Pengarah Jabatan*. Ada yang berbisik di belakang.'); } h.stat('happy', -6); return notYet(h, 'pegawai', 3, '"Orang atas" itu dipindahkan sebelum sempat membantu.'); } },
      { label: 'Kekal, dekat dengan keluarga', do: (h) => { h.stat('happy', 4); return notYet(h, 'pegawai', 5, 'Jawatan itu di negeri lain. Anda memilih untuk kekal.'); } },
    ],
  }),
  step('pegawai', 3, {
    min: 44, max: 59, when: (s) => onJob(s, 'pengarah', 3),
    title: 'Dilantik ke Gred JUSA',
    text: 'Ketua Setiausaha Negara memanggil anda: kerajaan mahu melantik anda sebagai Ketua Setiausaha sebuah kementerian.',
    choices: [
      { label: 'Terima amanah ini', do: (h, s) => { if (h.chance(0.6 + track(s, 'tadbir') / 300)) { h.stat('happy', 12); return rise(h, 'pegawai', 3, 'Anda kini *Ketua Setiausaha*, pegawai tertinggi sebuah kementerian.'); } h.stat('happy', -4); return notYet(h, 'pegawai', 2, 'Pelantikan ditangguhkan selepas pertukaran menteri.'); } },
      { label: 'Minta masa berfikir', do: (h) => { h.stat('smarts', 1); h.stat('happy', -1); return notYet(h, 'pegawai', 1, 'Anda minta masa. Tawaran itu mungkin datang semula tahun depan.'); } },
      { label: 'Tolak, mahu bersara dengan tenang', do: (h) => { h.stat('happy', 5); return notYet(h, 'pegawai', 10, 'Anda memilih hari-hari yang lebih tenang menjelang persaraan.'); } },
    ],
  }),

  // ---------- Popstar ----------
  step('popstar', 1, {
    min: 15, max: 30,
    title: 'Uji bakat pertandingan nyanyian',
    text: 'Uji bakat pertandingan nyanyian realiti TV dibuka di pusat beli-belah. Ribuan orang beratur sejak subuh.',
    choices: [
      { label: 'Nyanyi lagu ciptaan sendiri', do: (h, s) => { if (h.chance(0.3 + track(s, 'seni') / 200 + s.stats.looks / 300)) { h.stat('happy', 12); h.stat('looks', 2); return rise(h, 'popstar', 1, 'Anda mara ke *tiga terbaik*! Seluruh negara menyanyikan lagu anda.'); } h.stat('happy', -8); return notYet(h, 'popstar', 2, 'Juri kata suara anda belum matang. Cuba lagi?'); } },
      { label: 'Nyanyi lagu P. Ramlee', do: (h, s) => { if (h.chance(0.35 + track(s, 'seni') / 220 + s.stats.looks / 400)) { h.stat('happy', 10); return rise(h, 'popstar', 1, 'Juri berdiri bertepuk tangan. Anda mara ke *tiga terbaik*!'); } h.stat('happy', -6); return notYet(h, 'popstar', 2, 'Lagu klasik itu terlalu tinggi. Suara anda pecah di bahagian akhir.'); } },
      { label: 'Tak jadi pergi', do: (h) => { h.stat('happy', -3); h.path('seni', -5); return notYet(h, 'popstar', 3, 'Anda tonton pertandingan itu di televisyen dan tertanya-tanya.'); } },
    ],
  }),
  step('popstar', 2, {
    min: 17, max: 40,
    title: 'Tawaran syarikat rakaman',
    text: 'Sebuah syarikat rakaman menghulurkan kontrak lima tahun: album pertama, jelajah konsert, dan wajah anda di papan iklan.',
    choices: [
      { label: 'Tandatangan kontrak', do: (h, s) => { if (h.chance(0.55 + track(s, 'seni') / 300)) { h.stat('happy', 10); return rise(h, 'popstar', 2, 'Album pertama anda keluar. Anda kini *penyanyi profesional*.'); } h.stat('happy', -8); return notYet(h, 'popstar', 3, 'Syarikat rakaman itu muflis sebelum album anda siap.'); } },
      { label: 'Jadi artis bebas, terbit sendiri', do: (h, s) => { h.money(-8000); h.stat('smarts', 2); if (h.chance(0.35 + track(s, 'seni') / 200)) { h.stat('happy', 12); return rise(h, 'popstar', 2, 'Lagu terbitan sendiri anda masuk carta strim. Anda kini *penyanyi profesional*.'); } h.stat('happy', -6); return notYet(h, 'popstar', 3, 'Lagu itu tenggelam dalam ribuan lagu baharu setiap hari.'); } },
      { label: 'Kekal menyanyi sebagai hobi', do: (h) => { h.stat('happy', 3); h.path('seni', -5); return notYet(h, 'popstar', 6, 'Anda menyanyi di majlis kahwin kawan-kawan. Itu sudah cukup.'); } },
    ],
  }),
  step('popstar', 3, {
    min: 20, max: 45, when: (s) => onJob(s, 'penyanyi', 2),
    title: 'Anugerah Juara Lagu',
    text: 'Lagu anda tercalon di Anugerah Juara Lagu. Seluruh negara menonton malam ini.',
    choices: [
      { label: 'Persembahan penuh emosi', do: (h, s) => { if (h.chance(0.35 + track(s, 'seni') / 200 + s.stats.looks / 400)) { h.stat('happy', 15); return rise(h, 'popstar', 3, 'Anda menang! Esoknya wajah anda di muka depan akhbar: *Popstar Negara*.'); } h.stat('happy', -6); return notYet(h, 'popstar', 2, 'Tempat kedua. Ramai kata anda juara sebenar malam itu.'); } },
      { label: 'Persembahan penuh gimik pentas', do: (h, s) => { if (h.chance(0.3 + track(s, 'seni') / 200 + s.stats.looks / 300)) { h.stat('happy', 14); return rise(h, 'popstar', 3, 'Bunga api, penari dan suara anda menggegarkan stadium. Anda *Popstar Negara*.'); } h.stat('health', -4); h.stat('happy', -6); return notYet(h, 'popstar', 2, 'Anda tergelincir di pentas. Videonya tular, tapi bukan kerana suara anda.'); } },
      { label: 'Tarik diri, penat dengan populariti', do: (h) => { h.stat('happy', 4); h.stat('health', 3); return notYet(h, 'popstar', 5, 'Anda berehat setahun dari pentas. Peminat menunggu dengan sabar.'); } },
    ],
  }),

  // ---------- Pempengaruh Media Sosial ----------
  step('pempengaruh', 1, {
    min: 13, max: 35,
    title: 'Video anda tular',
    text: 'Video pendek anda tiba-tiba ditonton sejuta kali dalam semalam. Notifikasi telefon tidak berhenti berbunyi.',
    choices: [
      { label: 'Buat kandungan setiap hari', do: (h, s) => { h.stat('happy', 8); h.stat('health', -2); h.follow(Math.max(10000, 10000 - (s.followers ?? 0))); return rise(h, 'pempengaruh', 1, 'Anda muat naik video baharu setiap hari. Pengikut anda melepasi *10 ribu*.'); } },
      { label: 'Biar ia jadi kenangan', do: (h) => { h.stat('happy', 4); h.path('tular', -8); return notYet(h, 'pempengaruh', 4, 'Seminggu kemudian, orang sudah lupa. Anda tersenyum melihat video itu sekali-sekala.'); } },
      { label: 'Padam video itu, malu', do: (h) => { h.stat('happy', -4); h.path('tular', -10); return notYet(h, 'pempengaruh', 5, 'Anda padam video itu, tapi tangkap layarnya masih berlegar.'); } },
    ],
  }),
  step('pempengaruh', 2, {
    min: 18, max: 45, when: (s) => (s.followers ?? 0) >= 30000,
    title: 'Tawaran penaja',
    text: 'Jenama besar mahu menaja kandungan anda: cukup untuk berhenti kerja dan menjadi pempengaruh sepenuh masa.',
    choices: [
      { label: 'Jadi pempengaruh sepenuh masa', do: (h, s) => { if (h.chance(0.6 + track(s, 'tular') / 300)) { h.stat('happy', 10); h.follow(50000); return rise(h, 'pempengaruh', 2, 'Anda kini *pempengaruh sepenuh masa*. Kerja anda: hidup anda sendiri, di depan kamera.'); } h.stat('happy', -8); return notYet(h, 'pempengaruh', 2, 'Penaja menarik diri selepas sebulan. Nasib baik anda belum berhenti kerja.'); } },
      { label: 'Terima penaja, kekal kerja', do: (h) => { h.money(h.int(3000, 8000)); h.stat('happy', 5); h.path('tular', 5); return notYet(h, 'pempengaruh', 3, 'Duit tambahan masuk setiap bulan, dan kerja tetap anda selamat.'); } },
      { label: 'Tolak, tak mahu jual diri', do: (h) => { h.karma(3); h.stat('happy', 2); h.path('tular', -5); return notYet(h, 'pempengaruh', 5, 'Kandungan anda kekal jujur, tanpa iklan.'); } },
    ],
  }),
  step('pempengaruh', 3, {
    min: 20, max: 50, when: (s) => onJob(s, 'pempengaruh', 2) && (s.followers ?? 0) >= 150000,
    title: 'Menghampiri sejuta pengikut',
    text: 'Kiraan pengikut anda terus melonjak. Satu kandungan besar lagi mungkin membawa anda ke puncak.',
    choices: [
      { label: 'Kolaborasi dengan selebriti antarabangsa', do: (h, s) => { h.money(-10000); if (h.chance(0.4 + track(s, 'tular') / 200 + s.stats.looks / 400)) { h.stat('happy', 15); h.follow(Math.max(0, 1000000 - s.followers)); return rise(h, 'pempengaruh', 3, 'Video kolaborasi itu meletup. Anda kini ada *sejuta pengikut*.'); } h.stat('happy', -8); return notYet(h, 'pempengaruh', 2, 'Selebriti itu membatalkan pada saat akhir. Wang tiket penerbangan hangus.'); } },
      { label: 'Kandungan amal untuk mangsa banjir', do: (h, s) => { h.karma(6); h.stat('happy', 4); if (h.chance(0.4 + track(s, 'tular') / 200 + s.karma / 400)) { h.follow(Math.max(0, 1000000 - s.followers)); return rise(h, 'pempengaruh', 3, 'Kempen amal anda mengumpul jutaan ringgit dan *sejuta pengikut*.'); } return notYet(h, 'pempengaruh', 2, 'Kempen itu membantu ramai mangsa, walaupun pengikut tidak banyak bertambah.'); } },
      { label: 'Kandungan berani dan lantang', do: (h, s) => { h.karma(-8); if (h.chance(0.55)) { h.stat('happy', 8); h.follow(Math.max(0, 1000000 - s.followers)); return rise(h, 'pempengaruh', 3, 'Semua orang bercakap tentang anda. Sejuta pengikut, separuh daripadanya marah.'); } h.stat('happy', -12); h.follow(-Math.round((s.followers ?? 0) / 2)); return notYet(h, 'pempengaruh', 3, 'Netizen mengamuk. Separuh pengikut anda *menekan butang nyahikut*.'); } },
    ],
  }),

  // ---------- Scammer ----------
  step('scammer', 1, {
    min: 18, max: 45,
    title: 'Peluang kerja dari rumah',
    text: 'Seorang kenalan lama menawarkan kerja dari rumah: bercakap di telefon, membantu "pelanggan bank" mengemas kini akaun mereka. Komisen RM5,000 seminggu, masa fleksibel.',
    choices: [
      { label: 'Terima peluang ini', do: (h) => { h.money(h.int(5000, 15000)); h.karma(-10); h.stat('happy', 3); return rise(h, 'scammer', 1, 'Mangsa pertama seorang pesara. Wang simpanannya masuk dalam sekelip mata. Malam itu anda sukar tidur.'); } },
      { label: 'Tolak dengan baik', do: (h) => { h.karma(4); h.stat('happy', 1); h.path('licik', -10); return notYet(h, 'scammer', 5, 'Anda sekat nombor kenalan itu. Duit senang selalunya ada harganya.'); } },
      { label: 'Lapor kepada polis', do: (h) => { h.karma(8); h.stat('smarts', 2); h.path('licik', -15); return notYet(h, 'scammer', 8, 'Polis menyerbu pusat panggilan itu seminggu kemudian. Laporan anda membantu.'); } },
    ],
  }),
  step('scammer', 2, {
    min: 19, max: 50,
    title: 'Dinaikkan pangkat dalam pasukan',
    text: 'Ketua pasukan kagum dengan bakat anda memujuk pelanggan. Dia menawarkan meja sendiri di pusat panggilan, dengan pendapatan lebih besar daripada mana-mana kerja lain.',
    choices: [
      { label: 'Terima, kerja sepenuh masa', do: (h) => { h.karma(-15); h.stat('happy', 4); return rise(h, 'scammer', 2, 'Anda kini *ahli sindiket penipuan*. Setiap hari, puluhan mangsa baharu.'); } },
      { label: 'Buat sambilan sahaja', do: (h) => { h.karma(-6); h.path('licik', 5); if (h.chance(0.15)) { h.stat('happy', -6); h.jail(2); return 'Polis menyerbu rumah anda pada waktu subuh. *Dua tahun penjara*.'; } h.money(h.int(3000, 8000)); h.stat('happy', 2); return notYet(h, 'scammer', 2, 'Duit sambilan masuk, dan anda berharap tiada siapa akan tahu.'); } },
      { label: 'Mulakan hidup baharu, serah diri', do: (h) => { h.karma(12); h.stat('happy', -6); h.path('licik', -30); h.jail(1); return notYet(h, 'scammer', 30, 'Anda ke balai polis dan mengaku segalanya. Hakim meringankan hukuman: *setahun penjara*.'); } },
    ],
  }),
  step('scammer', 3, {
    min: 24, max: 60, when: (s) => onJob(s, 'scammer', 3),
    title: 'Peluang memimpin pasukan',
    text: 'Ketua anda terpaksa berundur ke luar negara. Seluruh pasukan memandang anda: siapa yang akan meneruskan perniagaan ini?',
    choices: [
      { label: 'Pimpin pasukan', do: (h) => { h.karma(-20); h.stat('happy', 6); return rise(h, 'scammer', 3, 'Anda kini *ketua sindiket*. Wang berjuta-juta, dan mata polis di mana-mana.'); } },
      { label: 'Mulakan hidup di luar negara', do: (h) => { h.loseJob(); if (h.chance(0.5)) { h.money(-20000); h.stat('happy', -4); h.path('licik', -10); return notYet(h, 'scammer', 10, 'Anda menyeberang sempadan dan bersembunyi. Setiap bunyi siren membuat anda terjaga.'); } h.stat('happy', -10); h.jail(h.int(3, 6)); return 'Anda ditahan di lapangan terbang dengan pasport palsu. *Penjara*.'; } },
      { label: 'Mulakan hidup baharu, serah diri', do: (h) => { h.karma(15); h.stat('happy', -6); h.path('licik', -30); h.jail(2); return notYet(h, 'scammer', 30, 'Anda menyerah diri dan menjadi saksi pendakwaan. Hukuman diringankan: *dua tahun penjara*.'); } },
    ],
  }),

  // ---------- Atlet Negara ----------
  step('atlet', 1, {
    min: 13, max: 24, when: (s) => s.stats.health >= 55,
    title: 'Pemilihan pasukan negeri',
    text: 'Jurulatih negeri datang memantau. Dia mahu anda ke pemilihan untuk Sukan Malaysia (SUKMA).',
    choices: [
      { label: 'Berlatih pagi dan petang', do: (h, s) => { h.stat('health', 4); if (h.chance(0.4 + track(s, 'sukan') / 200 + s.stats.health / 400)) { h.stat('happy', 10); return rise(h, 'atlet', 1, 'Anda terpilih mewakili negeri di *SUKMA*!'); } h.stat('happy', -6); return notYet(h, 'atlet', 2, 'Hampir terpilih. Jurulatih suruh anda kembali tahun depan.'); } },
      { label: 'Pergi tanpa persediaan', do: (h, s) => { if (h.chance(0.25 + track(s, 'sukan') / 200)) { h.stat('happy', 8); return rise(h, 'atlet', 1, 'Bakat semula jadi! Anda terpilih mewakili negeri di *SUKMA*.'); } h.stat('happy', -4); return notYet(h, 'atlet', 2, 'Stamina anda habis pada pusingan kedua.'); } },
      { label: 'Tolak, fokus pelajaran', do: (h) => { h.stat('smarts', 3); h.path('sukan', -8); return notYet(h, 'atlet', 4, 'Jurulatih kecewa, tapi menghormati pilihan anda.'); } },
    ],
  }),
  step('atlet', 2, {
    min: 17, max: 28,
    title: 'Panggilan skuad kebangsaan',
    text: 'Majlis Sukan Negara memanggil anda ke skuad kebangsaan: latihan sepenuh masa di Bukit Jalil.',
    choices: [
      { label: 'Terima, jadi atlet sepenuh masa', do: (h) => { h.stat('health', 3); h.stat('happy', 10); return rise(h, 'atlet', 2, 'Anda kini *atlet kebangsaan*, berlatih bersama yang terbaik.'); } },
      { label: 'Tangguh hingga tamat belajar', do: (h) => { h.stat('smarts', 2); return notYet(h, 'atlet', 3, 'Majlis Sukan Negara bersetuju memantau anda dari jauh.'); } },
      { label: 'Tolak, kerjaya lain lebih stabil', do: (h) => { h.stat('happy', -3); h.path('sukan', -10); return notYet(h, 'atlet', 6, 'Anda memilih kerjaya biasa. Sukan kekal sebagai hobi.'); } },
    ],
  }),
  step('atlet', 3, {
    min: 19, max: 34, when: (s) => onJob(s, 'atlet', 2),
    title: 'Temasya antarabangsa',
    text: 'Anda dipilih ke Sukan SEA, dan selepas itu mungkin Sukan Olimpik. Seluruh negara menunggu pingat.',
    choices: [
      { label: 'Habiskan segalanya di final', do: (h, s) => { if (h.chance(0.3 + track(s, 'sukan') / 200 + s.stats.health / 300)) { h.stat('happy', 18); h.money(h.int(50, 200) * 1000); return rise(h, 'atlet', 3, 'Pingat! Lagu Negaraku berkumandang, dan insentif kerajaan menyusul.'); } h.stat('health', -6); h.stat('happy', -8); return notYet(h, 'atlet', 2, 'Tempat keempat, satu saat dari pingat. Anda menangis di trek.'); } },
      { label: 'Main selamat, elak kecederaan', do: (h, s) => { if (h.chance(0.2 + track(s, 'sukan') / 250)) { h.stat('happy', 14); return rise(h, 'atlet', 3, 'Strategi yang bijak membawa pulang *pingat* untuk negara.'); } h.stat('happy', -4); return notYet(h, 'atlet', 2, 'Tiada pingat kali ini, tapi badan anda masih utuh.'); } },
      { label: 'Tarik diri, kecederaan lama berulang', do: (h) => { h.stat('health', 4); h.stat('happy', -6); return notYet(h, 'atlet', 3, 'Anda berehat dan menjalani fisioterapi.'); } },
    ],
  }),

  // ---------- Pendakwah Terkenal ----------
  step('pendakwah', 1, {
    min: 20, max: 60, when: (s) => s.eth === 'melayu' && s.karma >= 60,
    title: 'Diminta memberi tazkirah',
    text: 'Imam masjid meminta anda menyampaikan tazkirah selepas Maghrib. Jemaah mula menyukai cara anda bercerita.',
    choices: [
      { label: 'Sampaikan dengan ikhlas', do: (h, s) => { if (h.chance(0.5 + track(s, 'dakwah') / 200)) { h.karma(4); h.stat('happy', 6); return rise(h, 'pendakwah', 1, 'Kuliah mingguan anda kini ditunggu-tunggu. Masjid penuh setiap Khamis malam.'); } h.stat('happy', -3); return notYet(h, 'pendakwah', 2, 'Anda gugup dan terlupa isi. Jemaah tetap berterima kasih.'); } },
      { label: 'Belajar dahulu di pondok', do: (h) => { h.stat('smarts', 4); h.path('dakwah', 6); return notYet(h, 'pendakwah', 2, 'Anda menadah kitab di pondok pada hujung minggu.'); } },
      { label: 'Tolak, rasa belum layak', do: (h) => { h.stat('happy', -1); return notYet(h, 'pendakwah', 4, 'Anda kekal sebagai jemaah biasa di saf belakang.'); } },
    ],
  }),
  step('pendakwah', 2, {
    min: 25, max: 65, when: (s) => s.karma >= 55,
    title: 'Tawaran rancangan televisyen',
    text: 'Sebuah stesen televisyen mahu anda mengacarakan rancangan agama mingguan.',
    choices: [
      { label: 'Terima, sampaikan dakwah lebih luas', do: (h, s) => { h.stat('looks', 2); if (h.chance(0.6 + track(s, 'dakwah') / 300 + s.stats.looks / 500)) { h.stat('happy', 8); return rise(h, 'pendakwah', 2, 'Rancangan anda bersiaran setiap minggu. Anda kini *pendakwah televisyen*.'); } h.stat('happy', -5); return notYet(h, 'pendakwah', 3, 'Rancangan itu dibatalkan selepas musim pertama.'); } },
      { label: 'Kekal di masjid kampung', do: (h) => { h.karma(4); h.stat('happy', 3); return notYet(h, 'pendakwah', 6, 'Jemaah kampung lebih memerlukan anda, kata anda.'); } },
      { label: 'Mulakan saluran sendiri', do: (h) => { h.follow(h.int(5000, 20000)); h.path('tular', 6); h.stat('happy', 5); return notYet(h, 'pendakwah', 2, 'Kuliah anda kini disiarkan secara langsung di media sosial.'); } },
    ],
  }),
  step('pendakwah', 3, {
    min: 35, max: 85, when: (s) => onJob(s, 'pendakwah', 4) && s.karma >= 70,
    title: 'Tokoh Maal Hijrah',
    text: 'Nama anda dicalonkan sebagai Tokoh Maal Hijrah kebangsaan atas sumbangan dakwah bertahun-tahun.',
    choices: [
      { label: 'Terima dengan rendah hati', do: (h) => { h.stat('happy', 12); h.karma(5); return rise(h, 'pendakwah', 3, 'Anda menerima anugerah di hadapan Yang di-Pertuan Agong. Kini *tokoh agama negara*.'); } },
      { label: 'Minta diberi kepada guru anda', do: (h) => { h.karma(10); h.stat('happy', 6); return notYet(h, 'pendakwah', 4, 'Guru anda menerima anugerah itu, dan memeluk anda dengan air mata.'); } },
      { label: 'Tolak, tak mahu dikenali', do: (h) => { h.karma(6); h.stat('happy', 2); return notYet(h, 'pendakwah', 8, 'Anda kekal berdakwah tanpa gelaran.'); } },
    ],
  }),

  // ---------- Doktor Pakar ----------
  step('doktor', 1, {
    min: 22, max: 32, at: 0, when: (s) => s.edu.degree && s.edu.course === MBBS,
    title: 'Surat penempatan housemanship',
    text: 'Surat penempatan tiba. Dua tahun syif panjang di hospital kerajaan menanti anda.',
    choices: [
      { label: 'Lapor diri, hadapi segalanya', do: (h) => { h.stat('health', -4); h.stat('happy', 4); return rise(h, 'doktor', 1, 'Hari pertama di wad kecemasan. Anda belum tidur, tapi anda menyelamatkan nyawa pertama.'); } },
      { label: 'Minta hospital dekat kampung', do: (h) => { h.stat('happy', 6); h.stat('health', -2); return rise(h, 'doktor', 1, 'Permohonan diluluskan. Anda berkhidmat di hospital daerah sendiri.'); } },
      { label: 'Tinggalkan bidang perubatan', do: (h) => { h.stat('happy', -8); h.path('rawat', -20); return notYet(h, 'doktor', 10, 'Lima tahun belajar perubatan, dan anda memilih jalan lain.'); } },
    ],
  }),
  step('doktor', 2, {
    min: 24, max: 40, at: 0, when: (s) => onJob(s, 'houseman', 2),
    title: 'Lantikan Pegawai Perubatan',
    text: 'Housemanship tamat. Kementerian Kesihatan menawarkan jawatan tetap sebagai Pegawai Perubatan.',
    choices: [
      { label: 'Terima jawatan tetap', do: (h) => { h.stat('happy', 8); return rise(h, 'doktor', 2, 'Anda kini *Pegawai Perubatan*, dengan jawatan tetap.'); } },
      { label: 'Sambung kontrak dahulu', do: (h) => { h.stat('happy', -2); return notYet(h, 'doktor', 1, 'Kontrak disambung setahun. Jawatan tetap masih dinanti.'); } },
      { label: 'Berhenti, keletihan', do: (h) => { h.loseJob(); h.stat('health', 5); h.stat('happy', 4); h.path('rawat', -15); return notYet(h, 'doktor', 10, 'Anda meletak jawatan dan tidur dua hari berturut-turut.'); } },
    ],
  }),
  step('doktor', 3, {
    min: 28, max: 50, when: (s) => onJob(s, 'doktor', 3),
    title: 'Sarjana kepakaran',
    text: 'Anda layak menyambung sarjana kepakaran: empat tahun lagi belajar sambil bekerja.',
    choices: [
      { label: 'Sambung, mahu jadi pakar', do: (h, s) => { h.stat('smarts', 4); if (h.chance(0.45 + track(s, 'rawat') / 200 + s.stats.smarts / 300)) { h.stat('happy', 12); return rise(h, 'doktor', 3, 'Lulus peperiksaan akhir. Anda kini *Doktor Pakar*.'); } h.stat('happy', -8); h.stat('health', -3); return notYet(h, 'doktor', 2, 'Gagal peperiksaan akhir. Anda perlu mengulang.'); } },
      { label: 'Tangguh dahulu', do: (h) => { h.stat('happy', 3); return notYet(h, 'doktor', 3, 'Anda menangguhkan pengajian untuk memberi masa kepada keluarga.'); } },
      { label: 'Kekal sebagai pegawai perubatan', do: (h) => { h.stat('happy', 2); return notYet(h, 'doktor', 8, 'Anda selesa merawat pesakit tanpa gelaran pakar.'); } },
    ],
  }),

  // ---------- Ketua Samseng ----------
  step('samseng', 1, {
    min: 13, max: 30,
    title: 'Kerja penghantaran mudah',
    text: 'Budak-budak di lorong belakang menawarkan duit poket untuk kerja mudah: menghantar bungkusan. Mereka juga berjanji akan sentiasa melindungi anda.',
    choices: [
      { label: 'Terima, duit poket lumayan', do: (h) => { h.money(h.int(200, 1000)); h.karma(-8); h.stat('happy', 4); return rise(h, 'samseng', 1, 'Anda hantar bungkusan pertama tanpa bertanya isinya. Mereka mula memanggil anda "budak kita".'); } },
      { label: 'Pulang ke rumah', do: (h) => { h.karma(2); h.stat('happy', -2); h.path('samseng', -8); return notYet(h, 'samseng', 3, 'Anda lari dan tidak menoleh lagi.'); } },
      { label: 'Lapor kepada polis', do: (h) => { h.karma(6); h.path('samseng', -15); if (h.chance(0.3)) { h.stat('health', -8); return notYet(h, 'samseng', 6, 'Geng itu tahu siapa yang melapor. Anda dipukul di lorong yang sama.'); } h.stat('smarts', 2); return notYet(h, 'samseng', 6, 'Polis menyerbu lorong itu. Kawasan anda lebih tenang.'); } },
    ],
  }),
  step('samseng', 2, {
    min: 18, max: 45,
    title: 'Diterima sebagai ahli penuh',
    text: 'Tauke mahu anda "angkat sumpah" dan menjaga kawasan sebagai ahli penuh. Peniaga di situ membayar yuran perlindungan setiap bulan.',
    choices: [
      { label: 'Angkat sumpah setia', do: (h) => { h.karma(-15); h.stat('happy', 4); return rise(h, 'samseng', 2, 'Anda kini *ahli kongsi gelap*. Peniaga menunduk bila anda lalu.'); } },
      { label: 'Kerja dari luar sahaja', do: (h) => { h.karma(-6); if (h.chance(0.15)) { h.stat('happy', -6); h.jail(2); return 'Anda ditangkap ketika mengutip wang perlindungan. *Dua tahun penjara*.'; } h.money(h.int(2000, 6000)); h.stat('happy', 2); return notYet(h, 'samseng', 2, 'Anda kutip wang untuk mereka sekali-sekala, tanpa angkat sumpah.'); } },
      { label: 'Mulakan hidup baharu, keluar', do: (h) => { h.karma(10); h.stat('health', -6); h.path('samseng', -30); return notYet(h, 'samseng', 30, 'Mereka membelasah anda sebelum melepaskan anda pergi. Tapi anda bebas.'); } },
    ],
  }),
  step('samseng', 3, {
    min: 24, max: 60, when: (s) => onJob(s, 'samseng', 3),
    title: 'Masa untuk memimpin',
    text: 'Tauke lama ditahan polis. Kawasan itu memerlukan ketua baharu, dan semua mata memandang anda.',
    choices: [
      { label: 'Ambil tempat tauke', do: (h, s) => { if (h.chance(0.5 + track(s, 'samseng') / 200)) { h.karma(-20); h.stat('happy', 6); return rise(h, 'samseng', 3, 'Anda kini *tauke kongsi gelap*. Ditakuti, dan dicari.'); } if (h.chance(0.3)) { h.fatal('Ditikam dalam perebutan kuasa kongsi gelap.'); return 'Geng saingan menyerang pada malam itu.'; } h.stat('health', -20); return notYet(h, 'samseng', 3, 'Geng saingan menyerang anda. Sebulan di hospital.'); } },
      { label: 'Sokong orang lain', do: (h) => { h.money(h.int(5000, 15000)); h.stat('health', -3); return notYet(h, 'samseng', 3, 'Orang kanan tauke lama mengambil alih. Anda dapat habuan kesetiaan.'); } },
      { label: 'Mulakan hidup baharu, serah diri', do: (h) => { h.karma(12); h.stat('happy', -6); h.path('samseng', -30); h.jail(2); return notYet(h, 'samseng', 30, 'Anda serahkan diri dan senarai nama. Hakim meringankan hukuman: *dua tahun penjara*.'); } },
    ],
  }),

  // ---------- Sasterawan Negara ----------
  step('sasterawan', 1, {
    min: 16, max: 65,
    title: 'Manuskrip pertama',
    text: 'Manuskrip novel yang anda tulis bertahun-tahun akhirnya siap. Ke mana hendak dihantar?',
    choices: [
      { label: 'Hantar ke Dewan Bahasa dan Pustaka', do: (h, s) => { if (h.chance(0.35 + track(s, 'tulis') / 200 + s.stats.smarts / 400)) { h.stat('happy', 10); h.money(h.int(1000, 4000)); return rise(h, 'sasterawan', 1, 'Novel anda diterbitkan! Anda kini seorang *novelis*.'); } h.stat('happy', -6); return notYet(h, 'sasterawan', 2, 'Manuskrip itu ditolak dengan surat ringkas. Anda mula menulis semula.'); } },
      { label: 'Terbitkan sendiri', do: (h, s) => { h.money(-3000); if (h.chance(0.4 + track(s, 'tulis') / 250)) { h.stat('happy', 8); return rise(h, 'sasterawan', 1, 'Cetakan pertama habis dijual di pesta buku. Anda kini seorang *novelis*.'); } h.stat('happy', -5); return notYet(h, 'sasterawan', 2, 'Kotak-kotak buku bertimbun di bilik. Hanya kawan-kawan yang membeli.'); } },
      { label: 'Simpan dalam laci', do: (h) => { h.stat('happy', -2); return notYet(h, 'sasterawan', 4, 'Manuskrip itu kembali ke laci. Mungkin satu hari nanti.'); } },
    ],
  }),
  step('sasterawan', 2, {
    min: 20, max: 70,
    title: 'Menulis sepenuh masa?',
    text: 'Novel anda diulang cetak. Penerbit menawarkan kontrak tiga buku: cukup untuk hidup, walaupun cukup-cukup makan.',
    choices: [
      { label: 'Menulis sepenuh masa', do: (h) => { h.stat('happy', 10); h.stat('smarts', 2); return rise(h, 'sasterawan', 2, 'Anda kini *penulis sepenuh masa*. Pagi menulis, petang membaca.'); } },
      { label: 'Menulis waktu malam, kekal kerja', do: (h) => { h.stat('smarts', 2); h.stat('happy', -2); h.path('tulis', 5); return notYet(h, 'sasterawan', 3, 'Siang bekerja, malam menulis. Penat, tapi gaji tetap selamat.'); } },
      { label: 'Berhenti menulis', do: (h) => { h.stat('happy', -6); h.path('tulis', -15); return notYet(h, 'sasterawan', 8, 'Pena anda disimpan. Kadang-kadang watak-watak itu masih datang dalam mimpi.'); } },
    ],
  }),
  step('sasterawan', 3, {
    min: 40, max: 90, when: (s) => onJob(s, 'penulis', 5),
    title: 'Anugerah Sastera Negara',
    text: 'Panel Anugerah Sastera Negara sedang menilai karya anda bersama beberapa nama besar.',
    choices: [
      { label: 'Teruskan menulis karya agung', do: (h, s) => { if (h.chance(0.35 + track(s, 'tulis') / 200 + s.stats.smarts / 400)) { h.stat('happy', 15); h.money(60000); return rise(h, 'sasterawan', 3, 'Anda diisytiharkan *Sasterawan Negara*. Karya anda akan dikaji di sekolah.'); } h.stat('happy', -4); return notYet(h, 'sasterawan', 3, 'Anugerah itu jatuh kepada nama lain. Anda terus menulis.'); } },
      { label: 'Bimbing penulis muda', do: (h) => { h.karma(5); h.stat('happy', 4); return notYet(h, 'sasterawan', 3, 'Bengkel penulisan anda melahirkan ramai penulis baharu.'); } },
      { label: 'Bersara daripada menulis', do: (h) => { h.stat('happy', 3); return notYet(h, 'sasterawan', 10, 'Anda meletakkan pena dan menikmati hari-hari yang tenang.'); } },
    ],
  }),

  // ---------- Chef Selebriti ----------
  step('chef', 1, {
    min: 18, max: 55,
    title: 'Buka kedai makan',
    text: 'Orang selalu memuji masakan anda. Sebuah gerai di medan selera kosong untuk disewa.',
    choices: [
      { label: 'Sewa gerai, RM5,000', do: (h, s) => { h.money(-5000); if (h.chance(0.45 + track(s, 'masak') / 200)) { h.stat('happy', 8); return rise(h, 'chef', 1, 'Gerai anda penuh setiap tengah hari. Orang sanggup beratur.'); } h.stat('happy', -8); return notYet(h, 'chef', 3, 'Pelanggan sedikit dan sewa mahal. Gerai ditutup selepas enam bulan.'); } },
      { label: 'Jual dari rumah dahulu', do: (h) => { h.money(h.int(300, 1500)); h.stat('happy', 4); h.path('masak', 5); return notYet(h, 'chef', 2, 'Pesanan dari rumah semakin banyak. Mungkin satu hari nanti, gerai sendiri.'); } },
      { label: 'Masak untuk keluarga sahaja', do: (h) => { h.stat('happy', 3); return notYet(h, 'chef', 5, 'Dapur di rumah sudah cukup untuk anda.'); } },
    ],
  }),
  step('chef', 2, {
    min: 21, max: 58, when: (s) => onJob(s, 'tukang-masak', 2),
    title: 'Tawaran menjadi chef restoran',
    text: 'Pemilik restoran terkenal merasa masakan anda dan mahu anda mengetuai dapurnya.',
    choices: [
      { label: 'Terima, ketuai dapur', do: (h) => { h.stat('happy', 8); h.stat('health', -2); return rise(h, 'chef', 2, 'Anda kini *chef restoran*, dengan sepuluh tukang masak di bawah anda.'); } },
      { label: 'Kekal di kedai sendiri', do: (h) => { h.stat('happy', 3); return notYet(h, 'chef', 4, 'Kedai kecil anda, resipi anda, peraturan anda.'); } },
      { label: 'Ikut kursus masakan dahulu', do: (h) => { h.money(-4000); h.stat('smarts', 3); h.path('masak', 8); return notYet(h, 'chef', 1, 'Anda belajar teknik baharu di akademi masakan.'); } },
    ],
  }),
  step('chef', 3, {
    min: 24, max: 65, when: (s) => onJob(s, 'chef', 2),
    title: 'Pertandingan masakan di televisyen',
    text: 'Rancangan pertandingan masakan di televisyen menjemput chef terbaik. Pemenangnya mendapat rancangan sendiri.',
    choices: [
      { label: 'Masak resipi warisan', do: (h, s) => { if (h.chance(0.35 + track(s, 'masak') / 200 + s.stats.looks / 500)) { h.stat('happy', 15); return rise(h, 'chef', 3, 'Juri terdiam pada suapan pertama. Anda menang dan kini *chef selebriti*.'); } h.stat('happy', -6); return notYet(h, 'chef', 2, 'Masakan anda terlalu masin pada hari itu. Tempat ketiga.'); } },
      { label: 'Masak hidangan gabungan moden', do: (h, s) => { h.stat('smarts', 1); if (h.chance(0.3 + track(s, 'masak') / 200 + s.stats.smarts / 400)) { h.stat('happy', 14); return rise(h, 'chef', 3, 'Kreativiti anda memukau juri. Anda kini *chef selebriti*.'); } h.stat('happy', -6); return notYet(h, 'chef', 2, 'Juri kata hidangan anda "terlalu berani". Tersingkir awal.'); } },
      { label: 'Tolak, dapur lebih tenang', do: (h) => { h.stat('happy', 3); return notYet(h, 'chef', 5, 'Kamera bukan untuk anda. Dapur restoran sudah cukup sibuk.'); } },
    ],
  }),

  // ---------- Saintis Terbilang ----------
  step('saintis', 1, {
    min: 23, max: 60, when: (s) => s.edu.degree,
    title: 'Idea ciptaan',
    text: 'Idea yang lama berlegar di kepala anda akhirnya menjadi prototaip yang berfungsi.',
    choices: [
      { label: 'Failkan paten, RM5,000', do: (h, s) => { h.money(-5000); if (h.chance(0.4 + track(s, 'cipta') / 200 + s.stats.smarts / 300)) { h.stat('happy', 10); h.stat('smarts', 3); return rise(h, 'saintis', 1, 'Paten anda diluluskan. Ciptaan itu kini milik anda secara sah.'); } h.stat('happy', -5); return notYet(h, 'saintis', 2, 'Orang lain sudah memfailkan idea yang hampir sama.'); } },
      { label: 'Kongsi secara terbuka', do: (h, s) => { h.karma(4); h.stat('smarts', 2); if (h.chance(0.35 + track(s, 'cipta') / 200)) { h.stat('happy', 6); return rise(h, 'saintis', 1, 'Reka bentuk terbuka anda digunakan di seluruh dunia, dengan nama anda padanya.'); } h.stat('happy', 2); return notYet(h, 'saintis', 2, 'Beberapa orang menggunakannya. Anda belajar daripada maklum balas mereka.'); } },
      { label: 'Lupakan, terlalu sibuk', do: (h) => { h.stat('happy', -2); return notYet(h, 'saintis', 4, 'Prototaip itu berhabuk di sudut stor.'); } },
    ],
  }),
  step('saintis', 2, {
    min: 25, max: 60, when: (s) => s.edu.degree,
    title: 'Tawaran institut penyelidikan',
    text: 'Sebuah institut penyelidikan negara menawarkan jawatan Penyelidik Kanan dan makmal sendiri.',
    choices: [
      { label: 'Terima tawaran itu', do: (h) => { h.stat('smarts', 3); h.stat('happy', 6); return rise(h, 'saintis', 2, 'Anda kini *Penyelidik Kanan*, dengan makmal dan pasukan sendiri.'); } },
      { label: 'Kekal di tempat sekarang', do: (h) => { h.stat('happy', 2); return notYet(h, 'saintis', 4, 'Kerja sekarang lebih stabil, fikir anda.'); } },
      { label: 'Bawa ciptaan ke syarikat pemula', do: (h) => { h.path('niaga', 10); h.money(-5000); h.stat('happy', 4); return notYet(h, 'saintis', 3, 'Anda cuba menjual ciptaan anda sebagai produk sendiri.'); } },
    ],
  }),
  step('saintis', 3, {
    min: 30, max: 70, when: (s) => onJob(s, 'penyelidik', 4),
    title: 'Penemuan besar',
    text: 'Kajian anda bertahun-tahun menghampiri penemuan yang boleh mengubah industri.',
    choices: [
      { label: 'Terbitkan dalam jurnal antarabangsa', do: (h, s) => { if (h.chance(0.35 + track(s, 'cipta') / 200 + s.stats.smarts / 300)) { h.stat('happy', 15); h.stat('smarts', 4); return rise(h, 'saintis', 3, 'Penemuan anda menggegarkan dunia sains. Anda menerima *Anugerah Merdeka*.'); } h.stat('happy', -6); return notYet(h, 'saintis', 2, 'Penilai jurnal menolak kertas anda. Data perlu diulang.'); } },
      { label: 'Bekerjasama dengan universiti luar negara', do: (h, s) => { h.stat('smarts', 2); if (h.chance(0.3 + track(s, 'cipta') / 200 + s.stats.smarts / 300)) { h.stat('happy', 12); return rise(h, 'saintis', 3, 'Kerjasama itu membuahkan penemuan bersejarah. Anda kini *saintis terbilang*.'); } h.stat('happy', -5); return notYet(h, 'saintis', 2, 'Rakan penyelidik itu menerbitkan hasil tanpa nama anda.'); } },
      { label: 'Jual kepada syarikat swasta', do: (h) => { h.money(h.int(20, 80) * 1000); h.karma(-4); h.stat('happy', 3); return notYet(h, 'saintis', 5, 'Sebuah syarikat membeli hasil kajian anda dengan harga lumayan.'); } },
    ],
  }),

  // ---------- Juara E-sukan ----------
  step('esukan', 1, {
    min: 14, max: 24,
    title: 'Ditinjau pasukan e-sukan',
    text: 'Pengurus sebuah pasukan e-sukan menghantar mesej: ranking anda dalam permainan itu antara yang terbaik di Malaysia.',
    choices: [
      { label: 'Sertai latihan pasukan', do: (h) => { h.stat('happy', 10); h.stat('health', -2); return rise(h, 'esukan', 1, 'Anda kini pemain simpanan sebuah pasukan e-sukan. Latihan setiap malam.'); } },
      { label: 'Tunggu tamat sekolah', do: (h) => { h.stat('smarts', 2); return notYet(h, 'esukan', 3, 'Pengurus pasukan berjanji akan menghubungi anda semula.'); } },
      { label: 'Berhenti main game', do: (h) => { h.stat('happy', -6); h.stat('health', 3); h.path('gamer', -15); return notYet(h, 'esukan', 8, 'Anda padam permainan itu. Tidur anda kembali normal.'); } },
    ],
  }),
  step('esukan', 2, {
    min: 18, max: 27,
    title: 'Kontrak pemain profesional',
    text: 'Pasukan menawarkan kontrak pemain profesional: gaji bulanan, rumah pasukan dan jelajah kejohanan.',
    choices: [
      { label: 'Tandatangan kontrak', do: (h) => { h.stat('happy', 10); h.stat('health', -3); return rise(h, 'esukan', 2, 'Anda kini *pemain e-sukan profesional*.'); } },
      { label: 'Main sambil belajar', do: (h) => { h.stat('smarts', 2); h.stat('happy', 2); return notYet(h, 'esukan', 2, 'Anda main pada hujung minggu sahaja buat masa ini.'); } },
      { label: 'Tolak, kerjaya biasa lebih stabil', do: (h) => { h.stat('happy', -4); h.path('gamer', -10); return notYet(h, 'esukan', 6, 'Anda memilih kerjaya biasa. Game kekal sebagai hobi.'); } },
    ],
  }),
  step('esukan', 3, {
    min: 19, max: 30, when: (s) => onJob(s, 'pro-gamer', 1),
    title: 'Kejohanan Dunia',
    text: 'Pasukan anda layak ke Kejohanan Dunia. Hadiah utamanya berjuta-juta.',
    choices: [
      { label: 'Main agresif', do: (h, s) => { if (h.chance(0.3 + track(s, 'gamer') / 200 + s.stats.smarts / 400)) { h.stat('happy', 18); h.money(h.int(100, 500) * 1000); return rise(h, 'esukan', 3, 'Juara Dunia! Pasukan anda mengangkat trofi di hadapan sejuta penonton dalam talian.'); } h.stat('happy', -10); return notYet(h, 'esukan', 1, 'Tersingkir di suku akhir. Satu kesilapan kecil, dan semuanya berakhir.'); } },
      { label: 'Main strategik', do: (h, s) => { if (h.chance(0.3 + track(s, 'gamer') / 220 + s.stats.smarts / 300)) { h.stat('happy', 16); h.money(h.int(100, 500) * 1000); return rise(h, 'esukan', 3, 'Strategi anda mengejutkan dunia. Anda *Juara Dunia E-sukan*.'); } h.stat('happy', -8); return notYet(h, 'esukan', 1, 'Lawan sudah membaca strategi anda. Tempat keempat.'); } },
      { label: 'Rehat, tangan sakit', do: (h) => { h.stat('health', 6); h.stat('happy', -6); return notYet(h, 'esukan', 2, 'Pergelangan tangan anda perlu rehat. Pasukan bertanding tanpa anda.'); } },
    ],
  }),
];

// ---------- prison ----------
const jailed = (s) => (s.jail ?? 0) > 0;

export const PRISON = [
  {
    id: 'penjara-lawatan', inJail: true, min: 16, max: 95, when: jailed,
    title: 'Hari lawatan',
    text: 'Nama anda dipanggil: ada pelawat di sebalik cermin tebal bilik lawatan.',
    choices: [
      { label: 'Minta maaf atas segalanya', do: (h) => { h.stat('happy', 6); h.karma(3); return 'Air mata jatuh di kedua-dua belah cermin. Keluarga anda masih di sini.'; } },
      { label: 'Diam, tak mampu bercakap', do: (h) => { h.stat('happy', -4); return 'Masa lawatan habis tanpa sepatah kata. Anda menyesal sepanjang malam.'; } },
      { label: 'Berjanji akan berubah', do: (h) => { h.stat('happy', 4); h.path('licik', -5); h.path('samseng', -5); return 'Anda berjanji, dan kali ini anda benar-benar maksudkannya.'; } },
    ],
  },
  {
    id: 'penjara-kelas', inJail: true, min: 16, max: 95, when: jailed,
    title: 'Kelas di dalam penjara',
    text: 'Penjara menawarkan kelas kemahiran: pertukangan, masakan, atau mengambil semula peperiksaan.',
    choices: [
      { label: 'Kelas pertukangan', do: (h) => { h.stat('smarts', 3); h.stat('happy', 2); return 'Kerusi pertama yang anda buat agak senget, tapi yang kelima cantik sekali.'; } },
      { label: 'Kelas masakan', do: (h) => { h.stat('happy', 3); h.path('masak', 10); return 'Anda belajar memasak untuk ratusan orang. Ada bakat yang tersembunyi rupanya.'; } },
      { label: 'Belajar untuk peperiksaan', do: (h) => { h.stat('smarts', 6); h.stat('happy', -1); return 'Malam-malam di sel anda habiskan dengan buku. Lulus dengan baik.'; } },
    ],
  },
  {
    id: 'penjara-geng', inJail: true, min: 16, max: 95, when: jailed,
    title: 'Tawaran perlindungan',
    text: 'Satu kumpulan banduan menawarkan perlindungan dan persaudaraan sepanjang anda di dalam.',
    choices: [
      { label: 'Sertai persaudaraan baharu', do: (h) => { h.path('samseng', 10); h.karma(-4); h.stat('happy', 2); return 'Tiada siapa berani mengganggu anda lagi. Tapi harganya akan dibayar kemudian.'; } },
      { label: 'Tolak, jaga diri sendiri', do: (h) => { if (h.chance(0.4)) { h.stat('health', -10); return 'Mereka menunggu anda di bilik mandi. Seminggu di klinik penjara.'; } h.stat('happy', -2); return 'Anda tunduk dan menjauhkan diri. Mereka akhirnya bosan.'; } },
      { label: 'Lapor kepada warden', do: (h) => { h.karma(3); if (h.chance(0.3)) { h.stat('health', -6); return 'Ada yang tahu anda melapor. Anda dicederakan semasa riadah.'; } h.stat('happy', 2); return 'Warden memindahkan ketua geng itu ke blok lain.'; } },
    ],
  },
];

// ---------- the consequences, year by year (kesan.js shape) ----------

const jobIn = (s, ...ids) => !jailed(s) && ids.includes(s.job?.id);
const crimeJob = (s) => jobIn(s, ...CRIME_JOBS);

export const TAKDIR_KESAN = [
  // The dark paths: the police catch up, sooner the longer it goes on.
  {
    id: 'ditangkap', min: 16,
    when: (s) => !jailed(s) && (crimeJob(s) || ((s.fate?.scammer ?? 0) + (s.fate?.samseng ?? 0) >= 1 && Math.max(track(s, 'licik'), track(s, 'samseng')) >= 30)),
    chance: (s) => (crimeJob(s) ? Math.min(0.6, 0.12 + 0.05 * s.job.years) : 0.05),
    do: (h, s) => {
      const boss = ['ketua-sindiket', 'tauke-geng'].includes(s.job?.id);
      const what = ['scammer', 'ketua-sindiket'].includes(s.job?.id) || (s.fate?.scammer ?? 0) > (s.fate?.samseng ?? 0) ? 'penipuan dalam talian' : 'kegiatan kongsi gelap';
      const years = boss ? h.int(5, 10) : crimeJob(s) ? h.int(2, 8) : h.int(1, 3);
      h.karma(-25);
      h.stat('happy', -10);
      h.jail(years);
      h.log(`Polis menyerbu pada waktu subuh. Anda *ditangkap* kerana ${what}, dan mahkamah menjatuhkan hukuman *${years} tahun penjara*. Separuh wang anda dirampas.`, 'sedih');
    },
  },
  {
    id: 'pergaduhan-geng', min: 16, when: (s) => jobIn(s, 'samseng', 'tauke-geng'), chance: 0.03,
    do: (h) => { h.stat('health', -30); h.fatal('Maut dalam pergaduhan antara kongsi gelap.'); },
  },
  // Power: an official or a politician with a crooked streak meets the anti-corruption commission.
  {
    id: 'sprm', min: 21, when: (s) => !jailed(s) && Boolean(s.job) && (GOV_TOP.includes(s.job.id) || govJob(s)) && track(s, 'licik') >= 40, chance: 0.1,
    do: (h, s) => {
      const post = s.job.title;
      const years = h.int(2, 5);
      h.stat('happy', -15);
      h.karma(-20);
      h.jail(years);
      h.log(`Pegawai SPRM datang ke pejabat. Anda didakwa menerima rasuah semasa menjadi *${post}*: *${years} tahun penjara* dan jawatan dilucutkan.`, 'sedih');
    },
  },
  {
    id: 'bisnes-gagal', min: 18, when: (s) => jobIn(s, 'usahawan', 'tauke'), chance: (s) => Math.max(0.02, 0.08 - track(s, 'niaga') / 2000),
    do: (h) => {
      const lost = h.int(30, 120) * 1000;
      h.money(-lost);
      h.habit('debt', 20);
      h.stat('happy', -12);
      h.loseJob();
      h.log(`Ekonomi merudum dan pelanggan menghilang. Syarikat anda *gulung tikar*, rugi ${h.rm(lost)}.`, 'sedih');
    },
  },
  {
    id: 'gosip-artis', min: 16, when: (s) => jobIn(s, 'penyanyi', 'popstar'), chance: 0.1,
    do: (h, s) => {
      h.stat('happy', -8);
      if (s.karma < 35) {
        h.loseJob();
        h.log('Skandal anda menjadi tajuk utama. Syarikat rakaman *memutuskan kontrak*, dan konsert dibatalkan.', 'sedih');
      } else h.log('Portal hiburan menyebarkan gosip tentang anda. Ia tidak benar, tapi ia tetap menyakitkan.', 'sedih');
    },
  },
  {
    id: 'dibatalkan-netizen', min: 13, when: (s) => (s.followers ?? 0) >= 10000 && !jailed(s), chance: (s) => (s.karma < 40 ? 0.15 : 0.05),
    do: (h, s) => {
      h.follow(-Math.round(s.followers / 2));
      h.stat('happy', -10);
      if (jobIn(s, 'pempengaruh', 'selebriti') && s.followers < 50000) h.loseJob();
      h.log('Satu hantaran lama anda digali semula. Netizen *membatalkan* anda: separuh pengikut hilang dalam seminggu.', 'sedih');
    },
  },
  {
    id: 'pengikut-bertambah', when: (s) => (s.followers ?? 0) > 0 && !jailed(s),
    do: (h, s) => { h.follow(Math.round(s.followers * (jobIn(s, 'pempengaruh', 'selebriti') ? 0.25 : 0.03) + track(s, 'tular') * 10)); },
  },
  {
    id: 'cedera-atlet', min: 16, when: (s) => jobIn(s, 'atlet', 'olimpian'), chance: 0.06,
    do: (h) => {
      h.stat('health', -15);
      h.stat('happy', -12);
      h.loseJob();
      h.log('Ligamen lutut anda putus semasa latihan. Doktor kata kerjaya sukan anda *sudah berakhir*.', 'sedih');
    },
  },
  {
    id: 'atlet-bersara', min: 34, when: (s) => jobIn(s, 'atlet', 'olimpian'),
    do: (h) => {
      h.stat('happy', 4);
      h.post('jurulatih');
      h.log('Badan tidak sepantas dulu. Anda bersara sebagai atlet dan dilantik sebagai *Jurulatih Kebangsaan*.', 'baik');
    },
  },
  {
    id: 'skandal-pendakwah', min: 20, when: (s) => jobIn(s, 'pendakwah', 'tokoh') && s.karma < 45, chance: 0.25,
    do: (h, s) => {
      h.stat('happy', -15);
      h.loseJob();
      if (s.followers) h.follow(-Math.round(s.followers / 2));
      h.log('Perbuatan anda di belakang tabir terbongkar. Rancangan anda *digantung* dan jemaah berpaling.', 'sedih');
    },
  },
  {
    id: 'letih-doktor', min: 22, when: (s) => jobIn(s, 'houseman', 'doktor', 'pakar'), chance: 0.35,
    do: (h) => {
      h.stat('health', -3);
      h.stat('happy', -3);
      h.log(h.pick(['Syif 30 jam lagi. Anda tertidur di dalam kereta di tempat letak kereta hospital.', 'Wad penuh, katil di koridor. Anda pulang lewat malam, terlalu letih untuk makan.']));
    },
  },
  {
    id: 'saman-doktor', min: 28, when: (s) => jobIn(s, 'pakar') && s.stats.smarts < 70, chance: 0.06,
    do: (h) => {
      const rm = h.int(50, 150) * 1000;
      h.money(-rm);
      h.stat('happy', -10);
      h.log(`Seorang pesakit menyaman anda atas kecuaian perubatan. Penyelesaian di luar mahkamah: *${h.rm(rm)}*.`, 'sedih');
    },
  },
  {
    id: 'keracunan', min: 18, when: (s) => jobIn(s, 'tukang-masak', 'chef', 'chef-tv'), chance: 0.04,
    do: (h, s) => {
      const rm = h.int(5, 20) * 1000;
      h.money(-rm);
      h.stat('happy', -10);
      if (s.job.id === 'tukang-masak' && h.chance(0.3)) h.loseJob();
      h.log(`Beberapa pelanggan *keracunan makanan*. Pejabat kesihatan menutup dapur anda dua minggu; rugi ${h.rm(rm)}.`, 'sedih');
    },
  },
  {
    id: 'geran-gagal', min: 25, when: (s) => jobIn(s, 'penyelidik', 'saintis'), chance: 0.08,
    do: (h) => {
      const rm = h.int(5, 20) * 1000;
      h.money(-rm);
      h.stat('happy', -6);
      h.log(`Permohonan geran penyelidikan anda ditolak. Anda menampung pembantu makmal dengan wang sendiri, ${h.rm(rm)}.`, 'sedih');
    },
  },
  {
    id: 'mata-gamer', min: 15, when: (s) => jobIn(s, 'pro-gamer', 'juara-esukan'), chance: 0.5,
    do: (h) => { h.stat('health', -3); h.habit('fitness', -5); },
  },
  {
    id: 'gamer-bersara', min: 29, when: (s) => jobIn(s, 'pro-gamer', 'juara-esukan'), chance: 0.4,
    do: (h) => {
      h.stat('happy', -4);
      h.loseJob();
      h.log('Refleks anda tidak sepantas pemain remaja lagi. Anda *bersara* daripada e-sukan.');
    },
  },
];
