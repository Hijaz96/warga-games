// Hikayat Warga: the events that come up in a year and ask the player to choose. Each has an
// id (kept in a saved life while it waits for an answer), the ages it can happen at, an optional
// `when` (the life it fits), an optional `weight` (a rare event: the share of years it can come),
// an optional `sure` (a milestone: it comes once in every life it fits, in a year of its window;
// life.js sureEvent), and three or four choices whose `do` changes the life (always one of the stats: happiness,
// health, smarts or looks) and says what happened. The `title`, the `text` and a choice's
// `label` may be (s) => words, when they depend on who is in the life (children, a partner,
// brothers and sisters): an event never speaks of someone the life does not have.
//
// An event whose words have the mother or father in them (mak, ibu, ayah, bapa) says so in
// `parents`: 'ibu', 'bapa', 'both' or 'any' (either, for "mak ayah"). It comes only while they are
// alive (a legacy life may start without its late mother). A passing mention is better reworded
// ("keluarga"), so the event stays for every child; the plug-ins test holds every event to this.
//
// The changes go through the helpers life.js passes in (h): h.stat(key, delta), h.money(delta),
// h.karma(delta), h.chance(p), h.int(a, b), h.habit(key, delta) and more (see helpers in
// life.js; the same helpers serve aktiviti.js and kesan.js). Text marks bold with *stars*.

import { JOBS } from './data.js';
import { TAKDIR_EVENTS, PRISON } from './takdir.js';

// The first years (1 to 4): a toddler's life, the Malay ways of welcoming a child (Melayu only),
// and the government's help for babies and small children: free immunisation at the Klinik
// Kesihatan, a preschool (TASKA KEMAS, PASTI, or a private Montessori chain), Sumbangan Tunai Rahmah (STR) for B40 homes, KKM's food basket for
// underweight children (PPKZM), and SSPN education savings (paid out at 18, life.js).
const TODDLER = [
  {
    id: 'akikah', min: 1, max: 1, when: (s) => s.eth === 'melayu',
    title: 'Majlis akikah dan cukur jambul',
    text: 'Keluarga buat kenduri akikah. Saudara-mara berselawat dan bergilir-gilir menggunting sedikit rambut anda di atas dulang berisi bunga rampai.',
    choices: [
      { label: 'Menangis sepanjang majlis', do: (h) => { h.stat('happy', -2); return 'Nenek kata suara anda kuat, nanti jadi pemidato.'; } },
      { label: 'Tidur lena atas riba atuk', do: (h) => { h.stat('happy', 4); h.stat('looks', 2); return 'Semua orang puji anda budak baik.'; } },
      { label: 'Tarik janggut tok imam', do: (h) => { h.stat('happy', 5); h.stat('smarts', 1); return 'Semua orang ketawa. Tok imam kata anda budak cerdik dan berani.'; } },
    ],
  },
  {
    id: 'imunisasi', min: 1, max: 2,
    title: 'Suntikan imunisasi',
    text: 'Anda dibawa ke Klinik Kesihatan untuk suntikan imunisasi percuma di bawah Program Imunisasi Kebangsaan. Jururawat cop buku rekod kesihatan anda.',
    choices: [
      { label: 'Menangis sekuat hati', do: (h) => { h.stat('health', 6); h.stat('happy', -2); return 'Satu klinik dengar. Jururawat hadiahkan pelekat bintang.'; } },
      { label: 'Tahan, tak menangis langsung', do: (h) => { h.stat('health', 6); h.stat('happy', 2); h.karma(1); return 'Jururawat kagum: "Beraninya!" Badan pun dilindungi daripada penyakit.'; } },
      { label: 'Ketawa tengok badut di klinik', do: (h) => { h.stat('health', 6); h.stat('happy', 5); return 'Jururawat pakai hidung badut. Anda tak sedar pun bila jarum dicucuk.'; } },
    ],
  },
  {
    id: 'langkah-pertama', parents: 'both', min: 1, max: 1,
    title: 'Langkah pertama',
    text: 'Anda berdiri sendiri buat pertama kali di ruang tamu. Ayah cepat-cepat keluarkan telefon untuk merakam.',
    choices: [
      { label: 'Melangkah ke arah mak', do: (h) => { h.stat('happy', 6); return 'Tiga langkah, terus jatuh dalam pelukan mak. Videonya dikongsi dalam kumpulan keluarga.'; } },
      { label: 'Berlari terus ke pintu', do: (h) => { h.stat('health', 3); h.stat('happy', 2); return 'Belum pandai berjalan, dah pandai lari! Rumah kena pasang pagar kecil.'; } },
      { label: 'Duduk semula dan bertepuk tangan', do: (h) => { h.stat('happy', 4); h.stat('smarts', 2); return 'Anda tepuk tangan untuk diri sendiri. Satu rumah ketawa melihat gelagat anda.'; } },
    ],
  },
  {
    id: 'buaian', min: 1, max: 2, when: (s) => s.eth === 'melayu',
    title: 'Buaian kain nenek',
    text: 'Di kampung, nenek tidurkan anda dalam buaian kain yang tergantung pada spring, sambil mendodoikan lagu lama.',
    choices: [
      { label: 'Lena sampai petang', do: (h) => { h.stat('happy', 5); h.stat('health', 2); return 'Tidur paling lena seumur hidup.'; } },
      { label: 'Merengek nak keluar', do: (h) => { h.stat('happy', -1); return 'Nenek dukung anda tengok ayam di halaman.'; } },
      { label: 'Dengar dodoi sampai habis', do: (h) => { h.stat('happy', 4); h.stat('smarts', 2); return 'Lagu dodoi lama itu melekat di kepala. Bertahun-tahun kemudian anda masih ingat iramanya.'; } },
    ],
  },
  {
    id: 'raya-kampung', min: 1, max: 4, when: (s) => s.eth === 'melayu',
    title: 'Raya di kampung',
    text: 'Pagi raya di kampung. Anda pakai baju Melayu sedondon dan semua saudara-mara berebut nak dukung.',
    choices: [
      { label: 'Senyum pada semua orang', do: (h) => { h.stat('happy', 6); h.stat('looks', 3); return 'Gambar anda jadi kegemaran semua mak cik.'; } },
      { label: 'Menangis bila nampak orang ramai', do: (h) => { h.stat('happy', -2); return 'Anda menyorok di belakang kain batik nenek sampai petang.'; } },
      { label: 'Simpan sampul raya dalam poket', do: (h) => { const rm = h.int(20, 60); h.money(rm); h.stat('happy', 5); return `Poket baju Melayu penuh sampul, *RM ${rm}*. Semua orang ketawa melihat anda tak mahu lepaskannya.`; } },
    ],
  },
  {
    // Where a toddler starts learning: the parents choose. The child carries on there into
    // tadika at 5 (life.js). Melayu homes may pick an Islamic preschool; other homes a
    // secular chain. Fees are the family's.
    id: 'taska', min: 2, max: 4, when: (s) => s.eth === 'melayu' && !s.edu.preschool,
    title: 'Pilih prasekolah',
    text: 'Keluarga berbincang: di mana anda patut mula belajar sebelum masuk sekolah?',
    choices: [
      { label: 'TASKA KEMAS dekat rumah', do: (h) => { h.preschool('TASKA KEMAS'); h.stat('smarts', 2); h.stat('happy', 3); return 'Yuran berpatutan, cikgu penyayang. Balik rumah anda nyanyi lagu ABC.'; } },
      { label: 'PASTI di taman', do: (h) => { h.preschool('PASTI'); h.stat('smarts', 2); h.karma(3); return 'Anda belajar doa makan, huruf jawi dan lagu nasyid.'; } },
      { label: 'Little Caliph', do: (h) => { h.preschool('Little Caliph'); h.stat('smarts', 4); h.stat('happy', 2); return 'Tadika Islamik Montessori: belajar sambil bermain dengan alatan Montessori.'; } },
      { label: 'Brainy Bunch', do: (h) => { h.preschool('Brainy Bunch'); h.stat('smarts', 4); h.stat('happy', 2); return 'Montessori Islamik dwibahasa. Anda pandai bilang hingga 20 dalam bahasa Inggeris!'; } },
    ],
  },
  {
    id: 'taska-lain', min: 2, max: 4, when: (s) => s.eth !== 'melayu' && !s.edu.preschool,
    title: 'Pilih prasekolah',
    text: 'Keluarga berbincang: di mana anda patut mula belajar sebelum masuk sekolah?',
    choices: [
      { label: 'TASKA KEMAS dekat rumah', do: (h) => { h.preschool('TASKA KEMAS'); h.stat('smarts', 2); h.stat('happy', 3); return 'Yuran berpatutan, cikgu penyayang. Balik rumah anda nyanyi lagu ABC.'; } },
      { label: 'Q-dees', do: (h) => { h.preschool('Q-dees'); h.stat('smarts', 4); h.stat('happy', 2); return 'Belajar membaca melalui fonik dan permainan. Anda kenal semua huruf!'; } },
      { label: 'Smart Reader Kids', do: (h) => { h.preschool('Smart Reader Kids'); h.stat('smarts', 4); h.stat('happy', 2); return 'Anda mula membaca buku cerita pendek dalam bahasa Inggeris.'; } },
    ],
  },
  {
    id: 'str', parents: 'ibu', min: 1, max: 4, when: (s) => s.cls === 'B40',
    title: 'Bantuan tunai kerajaan',
    text: 'Sumbangan Tunai Rahmah (STR) masuk ke akaun mak. Mak fikir apa yang paling anda perlukan.',
    choices: [
      { label: 'Susu dan lampin', do: (h) => { h.stat('health', 5); return 'Stok susu dan lampin cukup untuk beberapa bulan.'; } },
      { label: 'Buku cerita bergambar', do: (h) => { h.stat('smarts', 4); h.stat('happy', 3); return 'Setiap malam mak bacakan satu cerita sebelum tidur.'; } },
      { label: 'Simpan untuk kecemasan', do: (h) => { h.stat('health', 3); h.stat('happy', 1); return 'Mak simpan sebahagian untuk bil klinik. Bila anda demam bulan depan, duitnya sudah ada.'; } },
    ],
  },
  {
    id: 'bakul-makanan', min: 1, max: 4, when: (s) => s.cls === 'B40' && s.stats.health < 80,
    title: 'Bakul makanan dari klinik',
    text: 'Berat badan anda kurang ketika diperiksa. Klinik Kesihatan masukkan anda dalam Program Pemulihan Kanak-kanak Kekurangan Zat Makanan dan beri bakul makanan setiap bulan.',
    choices: [
      { label: 'Habiskan semua makanan', do: (h) => { h.stat('health', 10); return 'Pipi makin tembam. Doktor puas hati di pemeriksaan seterusnya.'; } },
      { label: 'Memilih makanan', do: (h) => { h.stat('health', 4); return 'Sayur terpaksa dikisar halus dalam bubur.'; } },
      { label: 'Makan sambil bermain', do: (h) => { h.stat('health', 2); h.stat('happy', 4); return 'Separuh tumpah, separuh masuk perut. Berat badan naik sedikit demi sedikit.'; } },
    ],
  },
  {
    id: 'sspn', parents: 'any', min: 1, max: 4,
    title: 'Akaun simpanan pendidikan',
    text: 'Jiran cerita tentang SSPN, Skim Simpanan Pendidikan Nasional, untuk simpan duit belajar anak.',
    choices: [
      { label: 'Mak ayah buka akaun SSPN', do: (h, s) => { h.stat('smarts', 2); h.stat('happy', 1); s.sspn = true; return 'Setiap bulan mak ayah simpan sedikit untuk pendidikan anda. *Dibayar bila anda 18 tahun.*'; } },
      { label: 'Belum mampu menyimpan', do: (h) => { h.stat('happy', -1); return 'Mak ayah utamakan belanja rumah dulu.'; } },
      { label: 'Isi tabung ayam setiap minggu', do: (h) => { const rm = h.int(50, 150); h.money(rm); h.stat('smarts', 1); h.stat('happy', 2); return `Syiling demi syiling masuk tabung ayam. Setahun kemudian, *RM ${rm}* untuk buku anda.`; } },
    ],
  },
  {
    id: 'syiling', parents: 'ibu', min: 1, max: 3,
    title: 'Syiling di lantai',
    text: 'Anda jumpa syiling 20 sen berkilat di bawah sofa.',
    choices: [
      { label: 'Masukkan dalam mulut', do: (h) => { h.stat('health', -6); return 'Mak menjerit dan cepat-cepat keluarkan. Nasib baik tak tertelan!'; } },
      { label: 'Serahkan pada mak', do: (h) => { h.stat('smarts', 2); h.karma(2); return 'Mak bagi anda simpan dalam tabung ayam.'; } },
      { label: 'Masukkan dalam tabung', do: (h) => { h.stat('smarts', 2); h.stat('happy', 3); return 'Ting! Anda masukkan syiling itu ke dalam tabung ayam. Mak bertepuk tangan bangga.'; } },
    ],
  },
  {
    // Toddlers and children (1 to 12) and the animals around them: a neighbour's cat, a stray dog.
    id: 'cakar-kucing', parents: 'ibu', min: 1, max: 12,
    title: 'Dicakar kucing',
    text: 'Anda tarik ekor kucing jiran yang sedang tidur. Dia terkejut dan mencakar tangan anda.',
    choices: [
      { label: 'Menangis cari mak', do: (h) => { h.stat('health', -2); h.stat('happy', -2); return 'Mak cuci luka dan sapu ubat. Esoknya sudah baik.'; } },
      { label: 'Cuba tarik ekornya lagi', do: (h) => { h.stat('health', -6); h.stat('happy', -3); h.stat('smarts', 1); return 'Kena cakar *dua kali*! Barulah anda faham: jangan kacau kucing tidur.'; } },
      { label: 'Usap kucing itu perlahan-lahan', do: (h) => { h.karma(2); h.stat('happy', 4); h.stat('health', -1); return 'Kucing itu mendengkur dan menggesel kaki anda. Kawan baharu!'; } },
    ],
  },
  {
    id: 'gigit-anjing', parents: 'ibu', min: 2, max: 12,
    title: 'Digigit anjing',
    text: 'Seekor anjing liar menyalak dan mengejar anda di lorong belakang rumah, lalu menggigit betis anda.',
    choices: [
      { label: 'Beritahu mak, terus ke klinik', do: (h) => { h.stat('health', -5); h.stat('happy', -4); return 'Doktor cuci luka dan beri suntikan. Pihak berkuasa tempatan datang menangkap anjing itu.'; } },
      { label: 'Sorok luka, takut kena marah', do: (h) => { h.stat('happy', -4); if (h.chance(0.5)) { h.stat('health', -16); return 'Luka itu bengkak dan bernanah. Akhirnya anda dikejarkan ke *hospital*.'; } h.stat('health', -6); return 'Luka sembuh sendiri, tapi anda takut lalu lorong itu berbulan-bulan.'; } },
      { label: 'Basuh luka dengan sabun dan air', do: (h) => { h.stat('health', -4); h.stat('smarts', 3); return 'Anda ingat pesan cikgu: basuh luka lama-lama dengan sabun. Kemudian terus ke klinik untuk suntikan.'; } },
    ],
  },
  {
    id: 'nasi-lemak-pertama', parents: 'bapa', min: 2, max: 4,
    title: 'Rasa sambal pertama',
    text: 'Ayah suakan sedikit nasi lemak berlauk sambal. Anda pandang lama-lama.',
    choices: [
      { label: 'Telan juga', do: (h) => { h.stat('happy', 3); return 'Muka merah, air mata meleleh, tapi minta lagi!'; } },
      { label: 'Tolak, nak telur sahaja', do: (h) => { h.stat('health', 1); return 'Ayah habiskan sambal itu sendiri.'; } },
      { label: 'Minta kuah kacang sahaja', do: (h) => { h.stat('happy', 3); h.stat('health', 1); return 'Kuah kacang di atas nasi putih. Ayah ketawa: "Belum masanya lagi."'; } },
    ],
  },
];

/** A found kitten or puppy can come only one year in ten, and only to a home without a pet. */
const FOUND_PET = 0.1;
const petCount = (s) => s.family.filter((p) => p.species && p.alive).length;

const hasSibling = (s) => s.family.some((p) => p.alive && ['Abang', 'Kakak', 'Adik'].includes(p.role));

// Growing up (5 to 17): quarrels at home and at school, the pull of friends (pengaruh rakan
// sebaya), and the first rejections (a boarding school, a team, a crush). Melayu children also
// have their first full day of fasting and their circumcision.
const GROWING_UP = [
  // ----- conflict -----
  {
    id: 'rebut-tv', parents: 'ibu', min: 5, max: 14, when: hasSibling,
    title: 'Berebut alat kawalan jauh',
    text: 'Kartun kegemaran anda bermula, tapi adik-beradik mahu tonton rancangan lain. Alat kawalan jauh jadi rebutan.',
    choices: [
      { label: 'Mengalah', do: (h) => { h.karma(3); h.stat('happy', -2); return 'Anda beri laluan. Mak bisik, "Pandai anak mak bertolak ansur."'; } },
      { label: 'Rebut sampai menang', do: (h) => { h.karma(-3); if (h.chance(0.5)) { h.stat('happy', -5); return 'Mak datang, TV ditutup. *Dua-dua kena denda* sapu halaman.'; } h.stat('happy', 4); return 'Anda menang, tapi adik-beradik merajuk sampai malam.'; } },
      { label: 'Ajak semua main di luar', do: (h) => { h.stat('health', 4); h.stat('happy', 3); h.karma(2); return 'TV ditutup. Petang itu semua bermain galah panjang di halaman.'; } },
    ],
  },
  {
    id: 'gaduh-kawan', min: 7, max: 12,
    title: 'Bergaduh dengan kawan baik',
    text: 'Kawan baik anda tuduh anda ambil pemadam wanginya. Satu kelas mula berpihak.',
    choices: [
      { label: 'Ajak berbincang dan minta maaf', do: (h) => { h.stat('happy', 5); h.karma(3); return 'Rupanya pemadam itu jatuh bawah meja. Esoknya berkongsi bekal semula.'; } },
      { label: 'Tak bertegur seminggu', do: (h) => { h.stat('happy', -5); return 'Seminggu makan seorang di kantin. Sunyi rupanya.'; } },
      { label: 'Cari pemadam itu bersama-sama', do: (h) => { h.stat('smarts', 3); h.stat('happy', 4); h.karma(2); return 'Pemadam itu rupanya jatuh ke dalam beg orang lain. Kawan baik anda minta maaf.'; } },
    ],
  },
  {
    id: 'buli', min: 8, max: 16,
    title: 'Dibuli di sekolah',
    text: 'Sekumpulan pelajar senior asyik minta duit belanja anda dan mengejek anda di koridor.',
    choices: [
      { label: 'Lapor kepada guru disiplin', do: (h) => { h.stat('happy', 4); h.karma(2); h.remember('pembuli', 0.6); return 'Guru disiplin ambil tindakan. Mereka *digantung sekolah* dan tak kacau anda lagi.'; } },
      { label: 'Lawan balik', do: (h) => { h.stat('health', -6); h.remember('pembuli', 0.6); if (h.chance(0.5)) { h.stat('happy', 6); return 'Mereka terkejut dan berundur. Tapi lebam di pipi ambil seminggu untuk hilang.'; } h.stat('happy', -6); h.karma(-2); return 'Pergaduhan dilihat cikgu. *Semua dipanggil ke bilik disiplin*, termasuk anda.'; } },
      { label: 'Diam dan ikut sahaja', do: (h) => { h.money(-30); h.stat('happy', -10); h.stat('smarts', -2); h.remember('pembuli', 0.6); return 'Duit belanja habis setiap hari. Anda mula takut ke sekolah.'; } },
    ],
  },
  {
    id: 'mak-ayah-bertengkar', parents: 'both', min: 6, max: 16,
    title: 'Mak ayah bertengkar',
    text: 'Malam ini suara mak dan ayah tinggi di dapur, bertengkar pasal duit belanja rumah.',
    choices: [
      { label: 'Masuk bilik, pakai fon telinga', do: (h) => { h.stat('happy', -6); return 'Anda pura-pura tak dengar, tapi susah nak tidur malam itu.'; } },
      { label: 'Buat kad kecil untuk mereka', do: (h) => { h.stat('happy', 3); h.karma(3); return 'Kad "Sayang mak, sayang ayah" buat mereka tersenyum. Mereka berbaik semula.'; } },
      { label: 'Pergi peluk mereka', do: (h) => { h.stat('happy', 2); h.karma(3); return 'Suara terhenti. Mak dan ayah terdiam, kemudian memeluk anda kembali.'; } },
    ],
  },
  {
    id: 'kerja-rumah', min: 8, max: 15,
    title: 'Lupa buat kerja rumah',
    text: 'Cikgu Matematik kutip buku latihan. Anda baru teringat semalam anda terlupa langsung.',
    choices: [
      { label: 'Mengaku salah', do: (h) => { h.karma(3); h.stat('smarts', 2); return 'Cikgu tegur, tapi hargai kejujuran anda. Anda siapkan waktu rehat.'; } },
      { label: 'Kata buku tertinggal', do: (h) => { h.karma(-3); if (h.chance(0.5)) { h.stat('happy', -6); return 'Cikgu nampak buku itu dalam beg anda. *Kantoi*, kena berdiri di luar kelas.'; } h.stat('happy', 2); return 'Cikgu percaya. Lega, tapi rasa bersalah.'; } },
      { label: 'Siapkan cepat-cepat waktu rehat', do: (h) => { h.stat('smarts', 1); h.stat('happy', -2); h.stat('health', -1); return 'Anda menulis laju di kantin. Tulisan cakar ayam, tapi sempat dihantar.'; } },
    ],
  },
  {
    id: 'ditahan-pengawas', parents: 'any', min: 13, max: 17,
    title: 'Ditahan pengawas',
    text: 'Pagi ini pengawas buat pemeriksaan di pintu pagar. Rambut anda terlalu panjang dan stokin anda berwarna.',
    choices: [
      { label: 'Terima dan betulkan esok', do: (h) => { h.karma(2); h.stat('looks', -1); return 'Anda potong rambut ikut peraturan. Nama tak masuk buku disiplin.'; } },
      { label: 'Bertekak dengan pengawas', do: (h) => { h.karma(-4); h.stat('happy', -4); return 'Nama anda masuk *buku hitam* dan mak ayah dipanggil ke sekolah.'; } },
      { label: 'Minta diberi peluang', do: (h) => { h.stat('happy', 1); h.stat('looks', 2); h.karma(1); return 'Pengawas beri amaran lisan sahaja. Esoknya anda bergunting rambut dan nampak lebih kemas.'; } },
    ],
  },
  {
    id: 'pilihan-mak-ayah', parents: 'any', min: 15, max: 17,
    title: 'Bertelagah tentang masa depan',
    text: 'Mak ayah mahu anda jadi doktor. Anda pula bercita-cita dalam bidang lain dan mula meninggikan suara.',
    choices: [
      { label: 'Ikut kehendak mak ayah', do: (h) => { h.stat('smarts', 3); h.stat('happy', -4); return 'Anda tambah kelas tuisyen sains. Mak ayah lega, hati anda berat.'; } },
      { label: 'Terangkan impian dengan tenang', do: (h) => { h.stat('happy', 5); h.karma(2); return 'Lama berbincang. Akhirnya mak ayah kata, "Asalkan anak bersungguh-sungguh."'; } },
      { label: 'Minta pendapat kaunselor kerjaya', do: (h) => { h.stat('smarts', 4); h.stat('happy', 3); return 'Kaunselor tunjukkan kerjaya yang menggabungkan minat anda dengan harapan keluarga.'; } },
    ],
  },
  // ----- pengaruh rakan sebaya -----
  {
    id: 'vape', parents: 'any', min: 13, max: 17,
    title: 'Vape di belakang tandas',
    text: 'Waktu rehat, kawan-kawan berkumpul di belakang tandas dan hulurkan vape. "Cubalah, semua orang buat."',
    choices: [
      { label: 'Cuba sekali', do: (h) => { h.habit('lung', 10); if (h.chance(0.3)) h.smoke(true); h.stat('health', -5); h.karma(-3); if (h.chance(0.4)) { h.stat('happy', -8); return 'Guru disiplin serbu. Anda *dikenakan tindakan* dan mak ayah dipanggil.'; } h.stat('happy', 3); return 'Batuk-batuk, tapi kawan-kawan bersorak. Anda rasa diterima, dan risau.'; } },
      { label: 'Tolak dan beredar', do: (h) => { h.stat('health', 1); h.karma(3); h.stat('happy', -2); return 'Mereka gelar anda *skema*. Biarlah, paru-paru anda selamat.'; } },
      { label: 'Laporkan kepada guru disiplin', do: (h) => { h.karma(5); h.stat('happy', -3); h.stat('smarts', 1); return 'Guru disiplin merampas vape itu. Ada kawan yang tak bertegur dengan anda seminggu.'; } },
    ],
  },
  {
    id: 'lumba-haram', parents: 'any', min: 15, max: 17,
    title: 'Malam minggu penuh adrenalin',
    text: 'Kawan-kawan mengajak anda membonceng motor ke jalan besar untuk menyaksikan dan menyertai perlumbaan malam ini.',
    choices: [
      { label: 'Ikut keseronokan malam ini', do: (h) => { h.path('samseng', 6); h.karma(-4); if (h.chance(0.25)) { h.stat('health', -25); h.stat('happy', -10); return 'Motor terbabas di selekoh. Anda *patah tangan* dan bermalam di wad.'; } if (h.chance(0.3)) { h.stat('happy', -8); return 'Polis buat sekatan. Mak ayah dipanggil ke balai pukul 2 pagi.'; } h.stat('happy', 6); return 'Laju dan mendebarkan. Nasib baik balik dengan selamat.'; } },
      { label: 'Tak nak, tidur rumah', do: (h) => { h.stat('health', 1); h.karma(2); return 'Esoknya dengar cerita ada yang kemalangan. Anda bersyukur.'; } },
      { label: 'Tengok dari jauh sahaja', do: (h) => { if (h.chance(0.2)) { h.stat('health', -10); h.stat('happy', -5); return 'Sebuah motosikal hilang kawalan dan *merempuh penonton* di tepi jalan. Anda tercedera.'; } h.stat('happy', 3); return 'Bunyi ekzos membingitkan. Polis datang, dan anda sempat lari pulang.'; } },
    ],
  },
  {
    id: 'kasut-jenama', parents: 'ibu', min: 12, max: 17,
    title: 'Kasut jenama',
    text: 'Kawan-kawan sekelas semua pakai kasut jenama mahal. Mereka mula mengejek kasut sekolah anda.',
    choices: [
      { label: 'Desak mak ayah belikan', do: (h, s) => { if (s.cls === 'B40') { h.stat('happy', -4); h.karma(-2); return 'Mak diam lama. Malamnya anda nampak mak kira duit di dapur. Anda rasa bersalah.'; } h.money(-350); h.stat('happy', 6); h.stat('looks', 2); return 'Kasut baharu *RM350*. Seminggu rasa hebat, lepas tu biasa sahaja.'; } },
      { label: 'Pakai kasut sendiri dengan bangga', do: (h) => { h.karma(3); h.stat('happy', -1); return 'Lama-lama mereka berhenti mengejek. Kawan sebenar tak kisah kasut.'; } },
      { label: 'Kumpul duit belanja, beli sendiri', do: (h) => { h.habit('saving', 6); h.stat('smarts', 2); h.stat('happy', 4); return 'Tiga bulan tak beli air di kantin. Kasut yang dibeli dengan duit sendiri terasa lebih bermakna.'; } },
    ],
  },
  {
    id: 'tiru-jawapan', min: 10, max: 17,
    title: 'Kawan minta tiru jawapan',
    text: 'Dalam peperiksaan pertengahan tahun, kawan di sebelah berbisik minta anda alihkan kertas sedikit.',
    choices: [
      { label: 'Alihkan kertas', do: (h) => { h.karma(-4); if (h.chance(0.3)) { h.stat('happy', -8); return 'Pengawas peperiksaan nampak. *Kertas berdua dibatalkan.*'; } h.stat('happy', 2); return 'Kawan dapat markah sama dengan anda. Dia belanja air sirap.'; } },
      { label: 'Tutup kertas', do: (h) => { h.karma(3); h.stat('happy', -2); return 'Kawan merajuk dua hari, kemudian minta anda ajar dia ulang kaji.'; } },
      { label: 'Ajar dia selepas peperiksaan', do: (h) => { h.karma(3); h.stat('smarts', 2); h.stat('happy', -1); return 'Kawan merajuk sekejap, tapi petang itu anda ajar topik yang dia tak faham. Peperiksaan akhir, dia lulus sendiri.'; } },
    ],
  },
  {
    id: 'cabaran-viral', min: 12, max: 17,
    title: 'Cabaran viral',
    text: 'Satu cabaran berbahaya sedang tular. Kawan-kawan cabar anda buat dan rakam untuk media sosial.',
    choices: [
      { label: 'Sahut cabaran', do: (h) => { h.path('tular', 12); if (h.chance(0.4)) { h.stat('health', -12); h.stat('happy', -4); return 'Anda tergelincir dan terseliuh. Video itu tular, tapi bukan sebab yang baik.'; } h.stat('happy', 6); h.stat('looks', 2); return 'Video anda dapat *50 ribu tontonan*. Keluarga tak tahu, dan lebih baik begitu.'; } },
      { label: 'Rakam video menari sahaja', do: (h) => { h.path('tular', 8); h.path('seni', 4); h.stat('happy', 3); return 'Tarian anda comel. Selamat, dan tetap dapat banyak tanda suka.'; } },
      { label: 'Laporkan video cabaran itu', do: (h) => { h.karma(3); h.stat('smarts', 2); h.stat('happy', -1); return 'Video itu diturunkan selepas ramai melapor. Ada kawan kata anda "skema".'; } },
    ],
  },
  {
    id: 'masuk-geng', min: 13, max: 17,
    title: 'Dipelawa menyertai geng',
    text: 'Geng paling hebat di sekolah mengajak anda menyertai mereka. Kata mereka, ahli geng sentiasa dilindungi dan dihormati.',
    choices: [
      { label: 'Sertai mereka', do: (h) => { h.path('samseng', 15); h.habit('lung', 8); h.stat('happy', 5); h.stat('smarts', -4); h.karma(-6); if (h.chance(0.3)) { h.stat('health', -10); return 'Geng anda bergaduh dengan geng sekolah lain. Anda *cedera* dan digantung sekolah.'; } return 'Rasa hebat berjalan di koridor, tapi kerja sekolah makin terabai.'; } },
      { label: 'Kekal dengan kawan lama', do: (h) => { h.stat('smarts', 2); h.karma(2); return 'Kawan lama mungkin tak hebat, tapi mereka ikhlas.'; } },
      { label: 'Laporkan geng kepada guru', do: (h) => { h.karma(4); h.stat('happy', -3); if (h.chance(0.3)) { h.stat('health', -6); return 'Geng itu tahu siapa yang melapor. Anda ditolak di tangga.'; } h.stat('smarts', 1); return 'Guru disiplin bertindak, dan kawasan sekolah jadi lebih selamat.'; } },
    ],
  },
  {
    id: 'kumpulan-belajar', min: 15, max: 17,
    title: 'Kawan ajak study group',
    text: 'Pelajar terbaik kelas ajak anda sertai kumpulan ulang kaji di perpustakaan setiap petang.',
    choices: [
      { label: 'Sertai mereka', do: (h) => { h.stat('smarts', 6); h.stat('happy', 2); return 'Belajar berkumpulan lebih seronok. Kawan baik pun mula rajin.'; } },
      { label: 'Lebih suka belajar sendiri', do: (h) => { h.stat('smarts', 3); return 'Anda ulang kaji sendiri di rumah, ikut rentak anda.'; } },
      { label: 'Ajak mereka belajar di rumah', do: (h) => { h.money(-30); h.stat('smarts', 5); h.stat('happy', 5); return 'Ulang kaji berselang goreng pisang. Semua orang dapat markah lebih baik.'; } },
    ],
  },
  // ----- rejection -----
  {
    id: 'tolak-mrsm', min: 12, max: 12, when: (s) => s.stats.smarts < 78,
    title: 'Permohonan MRSM tidak berjaya',
    text: 'Anda semak keputusan permohonan ke Maktab Rendah Sains MARA dan sekolah berasrama penuh. Tertulis: *Maaf, permohonan anda tidak berjaya.*',
    choices: [
      { label: 'Kecewa, tapi terus berusaha', do: (h, s) => { s.edu.mrsmNo = true; h.stat('smarts', 3); h.stat('happy', -1); return 'Cikgu kelas kata, "Sekolah harian pun boleh berjaya." Anda tanam azam.'; } },
      { label: 'Merajuk seminggu', do: (h, s) => { s.edu.mrsmNo = true; h.stat('happy', -6); return 'Anda kurung diri dalam bilik. Kawan-kawan yang dapat buat anda cemburu.'; } },
      { label: 'Jadi pelajar terbaik sekolah harian', do: (h, s) => { s.edu.mrsmNo = true; h.stat('smarts', 6); h.stat('happy', -5); h.stat('health', -2); return 'Anda buktikan sekolah harian pun boleh melahirkan pelajar cemerlang.'; } },
    ],
  },
  {
    id: 'tak-terpilih', min: 10, max: 17,
    title: 'Tak terpilih wakil sekolah',
    text: 'Senarai pemain pasukan sekolah ditampal di papan kenyataan. Nama anda tiada.',
    choices: [
      { label: 'Berlatih lebih keras', do: (h) => { h.path('sukan', 8); h.stat('health', 5); if (h.chance(0.5)) { h.stat('happy', 6); return 'Jurulatih nampak usaha anda. Anda dipanggil jadi *pemain simpanan*!'; } h.stat('happy', -2); return 'Belum terpilih, tapi stamina anda jauh lebih baik.'; } },
      { label: 'Cuba kelab lain', do: (h) => { h.path('cipta', 8); h.stat('smarts', 3); h.stat('happy', 3); return 'Anda masuk Kelab Robotik. Rupanya anda berbakat!'; } },
      { label: 'Jadi pengurus pasukan', do: (h) => { h.path('pimpin', 10); h.stat('smarts', 3); h.stat('happy', 4); h.karma(2); return 'Anda uruskan jadual dan air minuman pasukan. Jurulatih kata anda penting walaupun di luar padang.'; } },
    ],
  },
  {
    id: 'luah-perasaan', min: 14, max: 17,
    title: 'Luah perasaan',
    text: 'Sudah setahun anda minat seseorang dalam kelas. Kawan-kawan desak anda berterus terang.',
    choices: [
      { label: 'Luahkan juga', do: (h, s) => { if (h.chance(0.25 + s.stats.looks / 200)) { h.stat('happy', 10); return 'Dia senyum dan kata, "Saya pun." Dunia rasa indah!'; } h.stat('happy', -10); return 'Dia *menolak* dengan baik. Malunya sampai ke tulang, tapi anda belajar berani.'; } },
      { label: 'Simpan dalam hati', do: (h) => { h.stat('happy', -2); h.stat('smarts', 2); return 'Anda tulis dalam diari dan teruskan fokus pada SPM.'; } },
      { label: 'Tulis surat tanpa nama', do: (h) => { h.stat('smarts', 1); if (h.chance(0.5)) { h.stat('happy', 6); return 'Dia tersenyum membaca surat itu dan menyimpannya dalam buku.'; } h.stat('happy', -4); return 'Surat itu dibaca kuat-kuat di depan kelas. Malunya!'; } },
    ],
  },
  // ----- growing up Melayu -----
  {
    id: 'puasa-penuh', parents: 'ibu', min: 7, max: 10, when: (s) => s.eth === 'melayu',
    title: 'Puasa penuh pertama',
    text: 'Ramadan tahun ini anda berazam puasa penuh. Mak janji upah seringgit sehari. Pukul 3 petang, perut mula berbunyi.',
    choices: [
      { label: 'Tahan sampai maghrib', do: (h) => { h.money(30); h.stat('happy', 6); return 'Puasa penuh sebulan! Dapat upah *RM30* dan kuih pilihan sendiri waktu berbuka.'; } },
      { label: 'Curi minum dalam bilik air', do: (h) => { h.karma(-3); h.stat('happy', 2); return 'Mak perasan bibir anda basah. Mak senyum sahaja: "Esok cuba lagi."'; } },
      { label: 'Tidur sampai asar', do: (h) => { h.stat('happy', 2); h.stat('smarts', -1); return 'Bangun-bangun sudah hampir maghrib. Puasa penuh, tapi mak kata itu "puasa tidur".'; } },
    ],
  },
  {
    id: 'berkhatan', sure: true, min: 7, max: 12, when: (s) => s.eth === 'melayu' && s.gender === 'L',
    title: 'Majlis berkhatan',
    text: 'Masjid anjurkan majlis berkhatan beramai-ramai cuti sekolah ini. Keluarga sudah daftarkan nama anda.',
    choices: [
      { label: 'Pergi dengan berani', do: (h) => { h.stat('health', 3); h.stat('happy', 4); h.money(100); return 'Sekejap sahaja! Saudara-mara datang melawat dan hulur *RM100*.'; } },
      { label: 'Sembunyi bawah katil', do: (h) => { h.stat('happy', -2); return 'Atuk jumpa anda dalam lima minit. Pergi juga akhirnya, sambil tersengih malu.'; } },
      { label: 'Minta ditemani sepupu', do: (h) => { h.stat('happy', 3); h.stat('health', 2); return 'Sepupu menggenggam tangan anda. Selesai dalam sekelip mata, dan semua orang memuji anda.'; } },
    ],
  },
];

const inSchool = (s) => s.edu.stage === 'menengah';

// The teen years (13 to 19) as they are today: scams that use young people's bank accounts
// (akaun keldai), online gambling ads, buy-now-pay-later, game top-ups on a parent's card,
// homework done by AI and deepfakes of classmates, cyberbullying and strangers online, SPM stress,
// haze closing schools, students skipping SPM for gig work, the first vote at 18 (Undi18), and
// the pull of screens, skincare trends and sweet drinks. No brands: "a MOBA game", "short videos".
const TEEN = [
  {
    id: 'akaun-keldai', min: 16, max: 19,
    title: 'Peluang duit mudah',
    text: 'Seorang kenalan di media sosial menawarkan *RM300* hanya untuk meminjamkan akaun bank dan kad ATM anda selama seminggu, bagi menerima bayaran perniagaannya.',
    choices: [
      { label: 'Terima, rezeki mudah', do: (h) => { h.path('licik', 15); h.karma(-10); if (h.chance(0.7)) { h.stat('happy', -15); return 'Akaun anda digunakan untuk *menipu mangsa*. Polis datang ke rumah: anda disiasat sebagai *akaun keldai* dan akaun dibekukan.'; } h.money(300); h.remember('akaun-keldai', 0.8); return 'Dapat RM300, tapi setiap kali telefon berbunyi, jantung anda berdegup kencang.'; } },
      { label: 'Tolak dan sekat dia', do: (h) => { h.karma(4); h.stat('smarts', 2); return 'Anda kongsi amaran itu dalam kumpulan kelas. Seorang kawan hampir tertipu, nasib baik baca.'; } },
      { label: 'Lapor kepada bank dan polis', do: (h) => { h.karma(5); h.stat('smarts', 3); return 'Polis kata akaun keldai digunakan sindiket penipuan. Laporan anda membantu siasatan.'; } },
    ],
  },
  {
    id: 'top-up-game', parents: 'ibu', min: 13, max: 17,
    title: 'Top-up permainan guna kad mak',
    text: 'Acara terhad dalam permainan MOBA kegemaran anda tamat malam ini. Kad bank mak masih tersimpan dalam telefon.',
    choices: [
      { label: 'Top-up "sikit sahaja"', do: (h) => { h.karma(-5); const rm = h.int(150, 600); h.stat('happy', -6); return `"Sikit" jadi *RM${rm}*. Mak nampak penyata bank. Telefon anda dirampas sebulan.`; } },
      { label: 'Tunggu acara seterusnya', do: (h) => { h.karma(2); h.stat('happy', -1); return 'Kawan-kawan tunjuk kulit watak baharu. Anda tahan hati.'; } },
      { label: 'Minta izin dulu', do: (h) => { h.karma(2); h.stat('happy', 2); h.stat('smarts', 1); return 'Mak benarkan RM10, dengan syarat kerja rumah siap. Adil.'; } },
    ],
  },
  {
    id: 'ai-kerja-sekolah', min: 13, max: 17, when: inSchool,
    title: 'Kerja kursus siap dengan AI',
    text: 'Kerja kursus Sejarah perlu dihantar esok. Kawan kata AI boleh tuliskan semuanya dalam seminit.',
    choices: [
      { label: 'Salin terus jawapan AI', do: (h) => { if (h.chance(0.5)) { h.stat('happy', -6); h.karma(-3); return 'Cikgu perasan gaya bahasa yang terlalu sempurna. *Kena buat semula* dari awal.'; } h.stat('smarts', -2); return 'Lulus, tapi waktu kuiz anda langsung tak tahu jawapannya.'; } },
      { label: 'Guna AI untuk faham, tulis sendiri', do: (h) => { h.stat('smarts', 5); return 'Anda tanya AI untuk terangkan topik, kemudian tulis dengan ayat sendiri. Cikgu puji.'; } },
      { label: 'Minta cikgu lanjutkan tarikh', do: (h) => { h.stat('smarts', 3); h.stat('happy', -1); h.karma(1); return 'Cikgu beri dua hari lagi. Anda siapkan sendiri dengan baik.'; } },
    ],
  },
  {
    id: 'deepfake', parents: 'any', min: 13, max: 17,
    title: 'Gambar palsu rakan sekelas',
    text: 'Satu gambar rakan sekelas yang diubah dengan AI tersebar dalam kumpulan sembang. Semua orang ketawa dan kongsi.',
    choices: [
      { label: 'Kongsi juga, kelakar', do: (h) => { h.karma(-8); if (h.chance(0.4)) { h.stat('happy', -8); return 'Sekolah siasat. Nama anda antara yang berkongsi, dan mak ayah dipanggil.'; } return 'Gambar itu makin tular. Rakan itu tak datang sekolah seminggu.'; } },
      { label: 'Lapor kepada cikgu, sokong dia', do: (h) => { h.karma(8); h.stat('happy', 3); return 'Gambar itu dipadam. Rakan sekelas itu ucap terima kasih dengan mata berkaca.'; } },
      { label: 'Padam dan tegur dalam kumpulan', do: (h) => { h.karma(6); h.stat('happy', -1); h.stat('smarts', 1); return 'Anda tulis: "Ini palsu dan menyakitkan." Beberapa orang ikut memadamnya.'; } },
    ],
  },
  {
    id: 'buli-siber', min: 13, max: 19,
    title: 'Dikecam di media sosial',
    text: 'Video anda tersilap cakap tular. Ruang komen penuh kecaman orang yang anda tak kenal.',
    choices: [
      { label: 'Balas semua komen', do: (h) => { h.stat('happy', -10); return 'Makin dibalas, makin ramai datang. Tiga malam anda tak boleh tidur.'; } },
      { label: 'Tutup komen, cerita kepada keluarga', do: (h) => { h.stat('happy', 2); h.stat('smarts', 1); return 'Keluarga temankan anda. Seminggu kemudian, semua orang dah lupa.'; } },
      { label: 'Minta maaf secara terbuka', do: (h) => { h.karma(3); h.stat('happy', 2); h.stat('smarts', 2); return 'Permohonan maaf yang ikhlas meredakan kemarahan. Ramai mula membela anda.'; } },
    ],
  },
  {
    id: 'kenalan-maya', parents: 'any', min: 13, max: 17,
    title: 'Kenalan dalam talian',
    text: 'Seseorang yang mengaku sebaya anda rajin bersembang dalam permainan dalam talian. Kini dia minta gambar peribadi dan ajak berjumpa tanpa pengetahuan keluarga.',
    choices: [
      { label: 'Sekat dan beritahu mak ayah', do: (h) => { h.karma(4); h.stat('smarts', 2); return 'Mak ayah buat laporan. Akaun itu rupanya milik orang dewasa yang sudah dikesan polis.'; } },
      { label: 'Terus bersembang', do: (h) => { h.stat('happy', -12); return 'Dia mula *mengugut*. Anda akhirnya berterus terang dengan keluarga, yang terus bawa anda ke balai polis.'; } },
      { label: 'Laporkan akaun itu', do: (h) => { h.karma(4); h.stat('smarts', 3); return 'Akaun itu disekat. Rupa-rupanya dia orang dewasa yang menyamar sebagai remaja.'; } },
    ],
  },
  {
    id: 'stres-spm', sure: true, min: 16, max: 16, when: inSchool,
    title: 'Tertekan menjelang SPM',
    text: 'Tuisyen setiap malam, latih tubi setiap hujung minggu. Dada rasa sesak dan anda selalu menangis seorang diri.',
    choices: [
      { label: 'Jumpa kaunselor sekolah', do: (h) => { h.stat('happy', 8); h.stat('health', 3); return 'Kaunselor ajar cara urus masa dan rehat. Rupanya ramai kawan rasa yang sama.'; } },
      { label: 'Pendam dan belajar lagi', do: (h) => { h.stat('smarts', 3); h.stat('happy', -10); h.stat('health', -5); return 'Markah naik sedikit, tapi badan anda mula jatuh sakit.'; } },
      { label: 'Rehat sehari, keluar bersukan', do: (h) => { h.habit('fitness', 3); h.stat('health', 5); h.stat('happy', 6); h.stat('smarts', 1); return 'Badan berpeluh, fikiran lega. Malam itu anda tidur lena dan belajar lebih fokus esoknya.'; } },
    ],
  },
  {
    id: 'tak-ambil-spm', min: 15, max: 16, when: inSchool,
    title: '"Buat apa ambil SPM?"',
    text: 'Kawan-kawan berhenti datang sekolah. Mereka hantar barang dan jual di media sosial, dapat ratusan ringgit seminggu. "SPM tak penting," kata mereka.',
    choices: [
      { label: 'Ponteng untuk buat duit', do: (h) => { h.path('niaga', 6); h.money(h.int(400, 900)); h.stat('happy', 4); h.stat('smarts', -8); return 'Poket penuh, tapi kelas makin jauh ketinggalan. Cikgu kelas datang ke rumah.'; } },
      { label: 'Habiskan SPM dulu', do: (h) => { h.stat('smarts', 4); h.karma(2); return 'Anda pujuk seorang kawan kembali ke sekolah. Kalian ulang kaji bersama.'; } },
      { label: 'Berniaga hujung minggu sahaja', do: (h) => { h.path('niaga', 12); h.money(300); h.stat('smarts', 2); h.stat('happy', 3); return 'Hari biasa ke sekolah, hujung minggu berniaga. Duit poket ada, SPM pun selamat.'; } },
    ],
  },
  {
    id: 'jerebu', min: 13, max: 17, when: inSchool,
    title: 'Jerebu, sekolah ditutup',
    text: 'Indeks Pencemaran Udara melepasi 200. Sekolah ditutup dan kelas beralih ke dalam talian (PdPR).',
    choices: [
      { label: 'Ikuti PdPR dengan disiplin', do: (h) => { h.stat('smarts', 3); h.stat('health', -2); return 'Kamera dibuka, kerja dihantar tepat masa. Cikgu puji anda di depan kelas maya.'; } },
      { label: 'Log masuk, kemudian tidur', do: (h) => { h.habit('lung', 3); h.stat('happy', 3); h.stat('smarts', -3); h.stat('health', -2); return 'Cikgu panggil nama anda tiga kali. Hanya senyap yang menjawab.'; } },
      { label: 'Belajar bersama kawan dalam talian', do: (h) => { h.stat('smarts', 4); h.stat('happy', 3); return 'Kumpulan belajar maya setiap malam. Jerebu di luar, semangat di dalam.'; } },
    ],
  },
  {
    id: 'skrin-lewat', min: 13, max: 19,
    title: 'Tatal video sampai subuh',
    text: 'Niat nak tengok satu video pendek sebelum tidur. Sedar-sedar, langit di luar sudah cerah.',
    choices: [
      { label: 'Pasang had masa skrin', do: (h) => { h.stat('health', 4); h.stat('smarts', 2); h.stat('happy', -1); return 'Minggu pertama susah. Lepas itu tidur lena dan tak mengantuk dalam kelas.'; } },
      { label: '"Satu video lagi..."', do: (h) => { h.stat('health', -5); h.stat('smarts', -2); h.stat('happy', 2); return 'Mata panda, terlelap dalam kelas Matematik.'; } },
      { label: 'Letak telefon di luar bilik', do: (h) => { h.stat('health', 5); h.stat('smarts', 2); h.stat('happy', -1); return 'Malam pertama susah. Minggu kedua, anda tidur awal dan bangun segar.'; } },
    ],
  },
  {
    id: 'rutin-kulit', min: 12, max: 17,
    title: 'Trend penjagaan kulit',
    text: 'Pempengaruh kegemaran anda tunjuk rutin penjagaan kulit sepuluh langkah. Kawan-kawan sekelas semua dah beli.',
    choices: [
      { label: 'Beli set penuh', do: (h) => { h.path('tular', 6); h.money(-280); if (h.chance(0.4)) { h.stat('looks', -3); h.stat('happy', -4); return 'Kulit muda anda tak tahan bahan kuat. *Naik ruam*, kena jumpa doktor.'; } h.stat('looks', 2); h.stat('happy', 3); return 'Rasa macam pempengaruh! Walaupun kulit memang dah elok.'; } },
      { label: 'Cukup cuci muka dan pelindung matahari', do: (h) => { h.stat('looks', 2); h.karma(1); return 'Mudah, murah, dan doktor kulit pun setuju.'; } },
      { label: 'Tanya doktor di klinik', do: (h) => { h.money(-50); h.stat('looks', 3); h.stat('smarts', 2); return 'Doktor kata kulit remaja tak perlu sepuluh langkah. Jimat dan berkesan.'; } },
    ],
  },
  {
    id: 'minuman-manis', min: 13, max: 19,
    title: 'Air manis setiap hari',
    text: 'Teh ais pagi, minuman boba petang, air tin malam. Doktor sekolah kata gula darah anda sudah di sempadan.',
    choices: [
      { label: 'Tukar kepada air kosong', do: (h) => { h.habit('sugar', -15); h.stat('health', 6); h.stat('happy', -2); return 'Seminggu pertama rindu manis. Sebulan kemudian, badan lebih bertenaga.'; } },
      { label: 'Muda lagi, tak apa', do: (h) => { h.habit('sugar', 18); h.stat('health', -6); h.stat('happy', 2); return 'Sedap, tapi berat badan naik dan selalu mengantuk.'; } },
      { label: 'Kurangkan kepada sekali sehari', do: (h) => { h.habit('sugar', -5); h.stat('health', 2); h.stat('happy', 1); return 'Langkah kecil. Bulan depan, bacaan gula darah mula turun.'; } },
    ],
  },
  {
    id: 'tiket-konsert', min: 15, max: 19,
    title: 'Tiket konsert habis dijual',
    text: 'Artis K-pop kegemaran anda buat konsert di Kuala Lumpur. Tiket habis dalam dua minit, tetapi ada orang jual semula di media sosial dengan harga tiga kali ganda.',
    choices: [
      { label: 'Beli daripada penjual itu', do: (h) => { h.money(-600); if (h.chance(0.5)) { h.stat('happy', -10); return 'Tiket itu *palsu*. Penjual hilang bersama RM600 anda.'; } h.stat('happy', 12); return 'Tiket tulen! Malam paling indah, suara hilang tiga hari.'; } },
      { label: 'Tonton siaran langsung bersama kawan', do: (h) => { h.stat('happy', 5); return 'Menjerit di ruang tamu kawan pun tetap seronok.'; } },
      { label: 'Menabung untuk konsert akan datang', do: (h) => { h.habit('saving', 6); h.stat('happy', -2); h.stat('smarts', 1); return 'Tabung "konsert" dibuka. Tahun depan, anda beli tiket rasmi.'; } },
    ],
  },
  {
    id: 'kerja-sambilan', min: 16, max: 19,
    title: 'Kerja sambilan cuti sekolah',
    text: 'Kedai minuman di pusat beli-belah cari pekerja sambilan untuk cuti sekolah, RM8 sejam.',
    choices: [
      { label: 'Mohon kerja', do: (h) => { const rm = h.int(900, 1500); h.money(rm); h.stat('happy', 2); h.stat('health', -2); return `Kaki lenguh berdiri, tapi gaji pertama *RM${rm}* rasa sangat bermakna.`; } },
      { label: 'Rehat sepanjang cuti', do: (h) => { h.stat('happy', 5); return 'Cuti dihabiskan dengan tidur dan berjalan dengan kawan.'; } },
      { label: 'Jadi sukarelawan di rumah kebajikan', do: (h) => { h.karma(8); h.stat('happy', 5); h.stat('smarts', 2); return 'Cuti sekolah yang bermakna. Adik-adik di rumah kebajikan menunggu anda setiap pagi.'; } },
    ],
  },
  {
    id: 'jual-online', min: 15, max: 19,
    title: 'Jual secara langsung',
    text: 'Anda nampak remaja lain jana pendapatan dengan jual barang secara siaran langsung. Anda ada idea jual kerepek buatan nenek.',
    choices: [
      { label: 'Cuba jual secara langsung', do: (h, s) => { h.path('niaga', 10); h.path('tular', 6); if (h.chance(0.3 + s.stats.looks / 300)) { const rm = h.int(500, 2000); h.money(rm); h.stat('happy', 8); return `Kerepek nenek *laku keras*! Untung RM${rm} sebulan.`; } h.stat('happy', -3); return 'Siaran pertama hanya tiga penonton: sepupu, nenek dan kawan baik. Tapi anda belajar banyak.'; } },
      { label: 'Fokus belajar dulu', do: (h) => { h.stat('smarts', 3); return 'Idea itu anda simpan dalam buku nota untuk masa depan.'; } },
      { label: 'Jual di sekolah dahulu', do: (h) => { h.path('niaga', 12); const rm = h.int(60, 120); h.money(rm); h.stat('smarts', 2); h.stat('happy', 3); return `Kerepek habis dijual waktu rehat, untung *RM ${rm}*. Langkah pertama seorang usahawan!`; } },
    ],
  },
  {
    id: 'telefon-baharu', parents: 'any', min: 14, max: 19,
    title: 'Telefon model terbaru',
    text: 'Telefon model terbaru baru dilancarkan. Semua kawan dah tukar, telefon anda pula retak skrinnya.',
    choices: [
      { label: 'Beli guna "beli sekarang, bayar kemudian"', do: (h, s) => { if (s.age < 18) { h.stat('happy', -3); h.karma(-2); return 'Aplikasi tolak sebab umur bawah 18. Anda merajuk dengan mak ayah sebab tak mahu tolong.'; } h.money(-1800); h.habit('debt', 20); h.stat('happy', 6); h.stat('looks', 1); return 'Ansuran nampak kecil, tapi tiga aplikasi berbeza dan *RM1,800* setahun. Gaji habis ke situ.'; } },
      { label: 'Tukar skrin sahaja', do: (h) => { h.stat('smarts', 2); h.money(-150); h.habit('saving', 3); h.karma(1); return 'RM150, telefon macam baharu. Bijak berbelanja!'; } },
      { label: 'Beli telefon terpakai', do: (h) => { h.money(-400); h.stat('happy', 4); h.stat('smarts', 1); return 'Telefon terpakai yang masih elok, separuh harga. Bijak!'; } },
    ],
  },
  {
    id: 'judi-online', min: 16, max: 19,
    title: 'Iklan judi dalam talian',
    text: 'Iklan "menang RM5,000 dengan modal RM10" muncul di setiap video yang anda tonton. Kawan sekelas kata dia dah menang.',
    choices: [
      { label: 'Cuba RM10 sahaja', do: (h) => { h.habit('debt', 15); h.karma(-5); const lost = h.int(200, 800); h.money(-lost); h.stat('happy', -8); return `Menang RM50 pertama, kemudian kalah dan kalah. Bila sedar, *RM${lost}* sudah lesap.`; } },
      { label: 'Lapor iklan dan abaikan', do: (h) => { h.stat('smarts', 2); h.karma(3); return 'Kawan itu akhirnya mengaku, dia sebenarnya sudah berhutang.'; } },
      { label: 'Ingatkan kawan tentang bahayanya', do: (h) => { h.karma(4); h.stat('smarts', 2); h.stat('happy', -1); return 'Kawan anda ketawa, tapi sebulan kemudian dia mengaku sudah rugi beratus ringgit.'; } },
    ],
  },
  {
    id: 'esukan', min: 13, max: 19,
    title: 'Kejohanan e-sukan',
    text: 'Pasukan permainan MOBA anda layak ke kejohanan e-sukan peringkat negeri. Tarikhnya seminggu sebelum peperiksaan.',
    choices: [
      { label: 'Bertanding', do: (h) => { h.path('gamer', 15); h.stat('smarts', -2); if (h.chance(0.35)) { h.money(500); h.stat('happy', 12); return 'Pasukan anda *juara negeri*! Hadiah RM500 seorang.'; } h.stat('happy', 3); return 'Tewas di separuh akhir, tapi dapat kenal ramai pemain hebat.'; } },
      { label: 'Tarik diri, ulang kaji', do: (h) => { h.stat('smarts', 4); h.stat('happy', -3); return 'Kawan sepasukan kecewa, tapi markah peperiksaan anda membanggakan.'; } },
      { label: 'Bertanding, ulang kaji dalam bas', do: (h) => { h.path('gamer', 8); h.stat('smarts', 2); h.stat('happy', 6); h.stat('health', -3); return 'Tidur tak cukup, tapi pasukan anda masuk separuh akhir dan peperiksaan pun lulus.'; } },
    ],
  },
  {
    id: 'undi-pertama', min: 18, max: 21,
    title: 'Mengundi kali pertama',
    text: 'Sejak Undi18, nama anda terus didaftarkan sebagai pengundi. Hari mengundi jatuh pada hari bekerja, dan anda perlu balik ke kampung.',
    choices: [
      { label: 'Balik dan mengundi', do: (h) => { h.money(-120); h.karma(4); h.stat('happy', 5); return 'Jari bertanda dakwat ungu. Gambarnya anda kongsi dengan bangga.'; } },
      { label: 'Tak sempat, malas balik', do: (h) => { h.stat('happy', -1); return 'Malam itu anda ikuti keputusan di televisyen, rasa macam terlepas sesuatu.'; } },
      { label: 'Tumpang kereta kawan sekampung', do: (h) => { h.money(-30); h.stat('happy', 5); h.karma(3); return 'Berkongsi minyak, berkongsi cerita. Jari bertanda dakwat, rasa bangga jadi rakyat.'; } },
    ],
  },
];

const mate = (s) => s.family.find((p) => p.id === 'pasangan' && p.alive);
const single = (s) => !mate(s);
/** Since when someone has known you: the campus only for one who went to university. */
const since = (s) => (s.edu.course ? 'sejak di kampus' : 'sejak zaman sekolah');
const dating = (s) => Boolean(mate(s)) && !mate(s).married;
const married = (s) => Boolean(mate(s)?.married);
/** Years together (a partner from an older save counts as long enough). */
const together = (s) => s.age - (mate(s)?.since ?? 0);

// Love (from 18): being matched by the family, dating, jealousy and temptation, a long-distance
// love, the wedding (big, modest or simple), marriage's quarrels (money, in-laws, a forgotten
// anniversary), a marriage in trouble, and an ex who comes back. A partner whose bond runs low
// may leave on their own (life.js), and a divorce costs court fees.
const LOVE = [
  {
    id: 'dijodohkan', parents: 'ibu', min: 22, max: 40, when: single,
    title: 'Mak carikan jodoh',
    text: 'Setiap kali balik kampung, soalan sama: "Bila nak kahwin?" Kali ini mak sudah ada calon, anak kawan lamanya.',
    choices: [
      { label: 'Setuju berkenalan', do: (h) => { if (h.chance(0.6)) { const p = h.meet(); return `Anda berkenalan dengan *${p.name}*, seorang ${p.job}. Rupanya serasi! Mak tersenyum lebar.`; } h.stat('happy', -2); return 'Pertemuan itu janggal dan senyap. Mak kata, "Tak apa, ada lagi."'; } },
      { label: 'Tolak, nak cari sendiri', do: (h) => { h.stat('happy', 1); return 'Mak merajuk dua hari, kemudian tanya lagi raya nanti.'; } },
      { label: 'Minta masa setahun lagi', do: (h) => { h.stat('happy', 2); h.stat('smarts', 1); return 'Mak mengeluh, tapi akur: "Jangan lama sangat."'; } },
    ],
  },
  {
    id: 'ulang-tahun-cinta', min: 18, max: 60, when: dating,
    title: 'Ulang tahun bercinta',
    text: 'Hari ini ulang tahun anda bercinta. Kekasih anda nampak menunggu sesuatu yang istimewa.',
    choices: [
      { label: 'Makan malam mewah (RM300)', do: (h) => { h.money(-300); h.bond(10); h.stat('happy', 5); return 'Lilin, muzik perlahan dan pemandangan bandar. Dia simpan resit itu sebagai kenangan.'; } },
      { label: 'Piknik ringkas di tasik', do: (h) => { h.money(-30); h.bond(7); h.stat('happy', 4); return 'Nasi lemak bungkus dan angin petang. Sederhana, tapi bermakna.'; } },
      { label: 'Tulis surat tangan', do: (h) => { h.bond(6); h.stat('happy', 3); h.stat('smarts', 1); return 'Surat tiga muka dengan tulisan tangan. Dia menyimpannya dalam dompet.'; } },
    ],
  },
  {
    id: 'jumpa-keluarga-dia', min: 18, max: 45, when: (s) => dating(s) && together(s) <= 2,
    title: 'Berjumpa keluarga dia',
    text: 'Kekasih ajak anda makan malam bersama keluarganya buat pertama kali. Ayahnya terkenal garang.',
    choices: [
      { label: 'Bawa buah tangan, berbudi bahasa', do: (h) => { h.money(-80); h.bond(8); h.stat('happy', 3); return 'Ayahnya akhirnya tersenyum dan tanya, "Bila nak datang lagi?"'; } },
      { label: 'Datang tangan kosong, asyik main telefon', do: (h) => { h.stat('happy', -4); h.stat('looks', -2); h.bond(-12); return 'Suasana dingin. Dalam kereta, kekasih anda diam sepanjang jalan.'; } },
      { label: 'Tolong di dapur selepas makan', do: (h) => { h.bond(8); h.karma(3); h.stat('happy', 3); return 'Ayahnya yang garang tersenyum kecil melihat anda membasuh pinggan.'; } },
    ],
  },
  {
    id: 'cemburu', min: 18, max: 65, when: (s) => Boolean(mate(s)),
    title: 'Cemburu',
    text: (s) => `Pasangan anda ternampak mesej mesra daripada ${s.job ? 'rakan sekerja' : 'seorang kenalan lama'} dalam telefon anda dan terus bermasam muka.`,
    choices: [
      { label: 'Tunjuk semua mesej, berterus terang', do: (h) => { h.stat('happy', 3); h.bond(6); h.karma(2); return 'Salah faham selesai. Malamnya kalian ketawa mengenangkannya.'; } },
      { label: 'Marah balik, itu privasi!', do: (h) => { h.bond(-14); h.stat('happy', -4); return 'Pertengkaran besar. Tiga hari tak bertegur.'; } },
      { label: 'Bincang esok bila tenang', do: (h) => { h.bond(4); h.stat('happy', 1); h.stat('smarts', 2); return 'Malam itu sunyi. Esoknya, berbual dengan kepala sejuk menyelesaikan banyak salah faham.'; } },
    ],
  },
  {
    id: 'godaan', min: 20, max: 65, when: (s) => Boolean(mate(s)),
    title: 'Godaan',
    text: 'Seseorang dari masa lalu mula menghantar mesej menggoda setiap malam. "Jom jumpa, sekali sahaja."',
    choices: [
      { label: 'Layan sahaja', do: (h) => { h.karma(-10); if (h.chance(0.45)) { h.bond(-40); if (h.chance(0.5)) return `Pasangan anda terjumpa mesej itu. ${h.split('dia')}`; return 'Pasangan anda terjumpa mesej itu. Hatinya hancur, tapi dia beri peluang terakhir.'; } h.stat('happy', 2); return 'Tiada siapa tahu, tapi anda tak senang duduk setiap kali telefon berbunyi.'; } },
      { label: 'Sekat terus', do: (h) => { h.stat('happy', 3); h.karma(4); h.bond(3); return 'Anda sekat nombor itu dan pulang awal membawa bunga.'; } },
      { label: 'Ceritakan kepada pasangan', do: (h) => { h.karma(5); h.bond(6); h.stat('happy', 2); return 'Pasangan anda terharu dengan kejujuran anda. Nombor itu disekat bersama-sama.'; } },
    ],
  },
  {
    id: 'jarak-jauh', min: 20, max: 40, when: dating,
    title: 'Cinta jarak jauh',
    text: 'Kekasih anda dapat tawaran kerja di Sabah. Dia tanya, "Kita boleh bertahan, kan?"',
    choices: [
      { label: 'Teruskan, panggilan video setiap malam', do: (h) => { h.stat('happy', -2); h.bond(-8); if (h.chance(0.65)) { h.bond(10); h.money(-600); return 'Tiket kapal terbang murah jadi sahabat baik. Cinta anda makin kuat.'; } return `Lama-lama panggilan makin pendek. ${h.split('dia')}`; } },
      { label: 'Putus secara baik', do: (h) => `Kalian berpelukan di lapangan terbang. ${h.split('anda')}` },
      { label: 'Ikut dia berpindah', do: (h) => { h.money(-2000); h.bond(12); h.stat('happy', 3); return 'Anda berpindah dan bekerja dari jauh. Kos pindah mahal, tapi kalian bersama.'; } },
    ],
  },
  {
    id: 'langsung', min: 21, max: 50, when: (s) => dating(s) && together(s) >= 1,
    title: 'Bila nak langsung?',
    text: 'Sudah lama bercinta, keluarga kedua-dua belah pihak mula bertanya. Sudah tiba masanya?',
    choices: [
      { label: 'Kenduri besar-besaran (RM25,000)', do: (h, s) => { if (s.money < 25000) h.habit('debt', 30); const said = h.wed(25000); h.stat('happy', 6); h.stat('looks', 2); return `${said} ${s.eth === 'melayu' ? 'Merisik, bertunang, hantaran berdulang-dulang dan kenduri dua hari.' : 'Majlis makan malam sepuluh meja.'} Gambar pelamin tular dalam keluarga.`; } },
      { label: 'Majlis sederhana (RM8,000)', do: (h) => `${h.wed(8000)} Majlis sederhana, tetamu kenyang dan gembira.` },
      { label: 'Majlis ringkas (RM2,000)', do: (h) => { h.karma(2); return `${h.wed(2000)} Hanya keluarga terdekat. Duit yang jimat untuk deposit rumah.`; } },
      { label: 'Belum bersedia', do: (h) => { h.stat('happy', -4); h.bond(-12); if (h.chance(0.25)) return `Dia sudah lama menunggu. ${h.split('dia')}`; return 'Dia kecewa, tapi sanggup tunggu sedikit lagi.'; } },
    ],
  },
  {
    // A proposal (19 to 29), by whoever is the other side: a man proposes to a woman, a woman to
    // a man. Dating: the partner asks. Single: someone comes to ask (for a Melayu woman, the
    // man's family comes with sirih junjung to meminang; a man is asked by a woman who speaks first).
    id: 'dilamar', min: 19, max: 29, when: dating,
    title: (s) => (s.gender === 'P' ? 'Dia melamar anda' : 'Dia yang melamar dulu'),
    text: (s) => (s.gender === 'P'
      ? `Makan malam di tepi pantai. Tiba-tiba ${mate(s).name} melutut dengan sebentuk cincin: "Sudikah awak menjadi isteri saya?"`
      : `${mate(s).name} menggenggam tangan anda dan tersenyum: "Saya tak nak tunggu lagi. Kalau awak tak tanya, biar saya yang tanya. Sudi jadi suami saya?"`),
    choices: [
      { label: 'Terima, majlis sederhana (RM4,000)', do: (h) => { const said = h.wed(4000); h.stat('looks', 2); return `${said} Lamaran di tepi pantai itu jadi cerita kegemaran keluarga.`; } },
      { label: 'Terima, bertunang dulu setahun', do: (h) => { h.bond(10); h.stat('happy', 10); h.stat('smarts', 1); return 'Cincin tersarung di jari. Kalian bertunang dan mula merancang perkahwinan bersama.'; } },
      { label: 'Minta masa untuk berfikir', do: (h) => { h.bond(-6); h.stat('happy', -1); h.stat('smarts', 2); return 'Dia kecewa sedikit, tapi mengangguk: "Saya tunggu."'; } },
      { label: 'Tolak dengan baik', do: (h) => { h.stat('happy', -4); h.karma(1); return `Anda belum bersedia untuk berkahwin. ${h.split('anda')}`; } },
    ],
  },
  {
    id: 'dipinang', min: 19, max: 29, when: single,
    title: (s) => (s.gender === 'P' ? (s.eth === 'melayu' ? 'Rombongan meminang' : 'Dilamar kawan lama') : 'Seorang gadis melamar anda'),
    text: (s) => (s.gender === 'P'
      ? (s.eth === 'melayu'
        ? `Sebuah rombongan datang membawa sirih junjung. Keluarga seorang jejaka yang mengenali anda ${since(s)} datang *meminang*.`
        : `Kawan lama anda ${since(s)} tiba-tiba berterus terang: "Saya dah lama suka awak. Sudi berkahwin dengan saya?"`)
      : `Seorang gadis yang anda kenal ${since(s)} berterus terang: "Saya tak nak tunggu awak mula dulu. Sudi jadi suami saya?"`),
    choices: [
      { label: 'Terima lamaran itu', do: (h) => { const p = h.meet(); const said = h.wed(4000); return `Anda menerima ${p.name}, seorang ${p.job}. ${said}`; } },
      { label: 'Berkenalan dulu', do: (h) => { const p = h.meet(); h.stat('happy', 6); return `Anda dan *${p.name}*, seorang ${p.job}, mula berkenalan dengan restu keluarga.`; } },
      { label: 'Minta pendapat keluarga', do: (h) => { h.stat('smarts', 2); if (h.chance(0.5)) { const p = h.meet(); h.stat('happy', 4); return `Keluarga suka budi bahasanya. Anda setuju berkenalan dengan *${p.name}*.`; } h.stat('happy', -1); return 'Keluarga rasa terlalu awal. Anda menolak dengan baik.'; } },
      { label: 'Tolak dengan sopan', do: (h) => { h.stat('happy', -2); h.karma(1); return 'Anda belum bersedia. Pihak sana menerima keputusan anda dengan baik.'; } },
    ],
  },
  {
    id: 'gaduh-duit', min: 22, max: 65, when: married,
    title: 'Gaduh pasal duit',
    text: (s) => `Bil kad kredit sampai. Pasangan anda tanya ke mana duit ${s.job ? 'gaji' : 'belanja'} habis bulan ini.`,
    choices: [
      { label: 'Duduk dan buat bajet bersama', do: (h) => { h.bond(6); h.stat('smarts', 1); return 'Satu buku tiga lajur: wajib, simpanan, seronok. Rumah tangga lebih aman.'; } },
      { label: 'Salahkan dia', do: (h) => { h.bond(-14); h.stat('happy', -4); return 'Pinggan tak pecah, tapi hati masing-masing retak sedikit.'; } },
      { label: 'Hadiri sesi kewangan AKPK', do: (h) => { h.habit('saving', 5); h.bond(6); h.stat('smarts', 3); return 'Sesi percuma di AKPK membuka mata. Kalian mula menyimpan bersama.'; } },
    ],
  },
  {
    id: 'mentua', min: 22, max: 65, when: married,
    title: 'Mentua datang tinggal',
    text: 'Mak mentua datang tinggal sebulan. Setiap hari ada sahaja yang ditegur: masakan, susunan rumah, cara mendidik anak.',
    choices: [
      { label: 'Layan dengan sabar', do: (h) => { h.bond(8); h.stat('happy', -3); h.karma(2); return 'Hari terakhir, mak mentua peluk anda dan bisik, "Terima kasih jaga anak mak."'; } },
      { label: 'Bertekak dengan mentua', do: (h) => { h.bond(-15); h.stat('happy', -4); return 'Pasangan anda tersepit di tengah. Suasana rumah tegang berminggu-minggu.'; } },
      { label: 'Bawa mentua bersiar-siar', do: (h) => { h.money(-200); h.bond(8); h.stat('happy', 3); return 'Sehari di pasar tani dan kedai kain. Mentua mula memuji menantunya.'; } },
    ],
  },
  {
    id: 'ulang-tahun-kahwin', min: 22, max: 85, when: married,
    title: 'Ulang tahun perkahwinan',
    text: 'Esok ulang tahun perkahwinan anda. Kerja pula sedang bertimbun.',
    choices: [
      { label: 'Sambut di hotel (RM600)', do: (h) => { h.money(-600); h.bond(12); h.stat('happy', 6); return 'Makan malam dan bermalam di hotel tepi pantai. Rasa macam bulan madu semula.'; } },
      { label: 'Sibuk, sambut lain kali', do: (h) => { h.stat('happy', -4); h.bond(-10); return 'Pasangan anda masak makanan kegemaran anda dan tunggu. Anda pulang pukul 11 malam.'; } },
      { label: 'Masak makan malam sendiri', do: (h) => { h.money(-60); h.bond(10); h.stat('happy', 6); return 'Masakan tak sesedap restoran, tapi dia terharu anda yang memasak.'; } },
    ],
  },
  {
    id: 'krisis-rumah-tangga', min: 22, max: 75, when: (s) => married(s) && mate(s).bond < 55,
    title: 'Rumah tangga bergolak',
    text: 'Sudah lama kalian tidak berbual dengan mesra. Pasangan anda kata, "Saya penat. Kita perlu bincang."',
    choices: [
      { label: 'Jumpa kaunselor perkahwinan (RM500)', do: (h) => { h.money(-500); h.bond(25); h.stat('happy', 4); return 'Sesi demi sesi, kalian belajar mendengar semula. Masih ada sayang.'; } },
      { label: 'Diam, buat hal sendiri', do: (h) => { h.bond(-15); h.stat('happy', -5); return 'Rumah jadi sunyi. Dua orang, dua dunia.'; } },
      { label: 'Failkan cerai', do: (h) => h.split('anda') },
    ],
  },
  {
    id: 'bekas-kembali', min: 20, max: 65, when: (s) => single(s) && Boolean(s.ex),
    title: 'Bekas kekasih kembali',
    text: 'Anda terserempak dengan bekas pasangan di kedai kopi. Dia kata dia sudah berubah dan rindukan anda.',
    choices: [
      { label: 'Beri peluang kedua', do: (h) => { const p = h.reunite(); return `Anda dan *${p.name}* bersama semula. Kali ini, kalian lebih berhati-hati.`; } },
      { label: 'Tutup buku lama', do: (h, s) => { s.ex = null; h.stat('happy', 3); return 'Anda doakan dia bahagia dan melangkah pergi dengan tenang.'; } },
      { label: 'Kekal berkawan sahaja', do: (h) => { h.stat('happy', 2); h.stat('smarts', 1); h.karma(2); return 'Secawan kopi, bersalam dan berpisah. Kisah lama berakhir dengan baik.'; } },
    ],
  },
  // ----- a partner making a fuss (buat hal, merajuk) -----
  {
    id: 'raya-kampung-siapa', parents: 'any', min: 22, max: 75, when: married,
    title: 'Raya di kampung siapa?',
    text: 'Musim perayaan tiba. Pasangan anda tarik muka: "Tahun lepas dah balik kampung awak. Tahun ni kampung saya, kan?"',
    choices: [
      { label: 'Kampung dia dulu', do: (h) => { h.bond(8); h.stat('happy', -2); return 'Keluarga anda faham, cuma suara di telefon kedengaran sayu.'; } },
      { label: 'Kampung saya, macam biasa', do: (h) => { h.stat('happy', -2); h.bond(-12); return 'Sepanjang perjalanan enam jam, dia diam memandang tingkap.'; } },
      { label: 'Pagi kampung saya, petang kampung dia', do: (h) => { h.money(-300); h.bond(3); h.stat('health', -3); return 'Dua kampung sehari, lapan jam memandu. Penat, tapi dua-dua pihak gembira.'; } },
    ],
  },
  {
    id: 'tak-balas-mesej', min: 18, max: 70, when: (s) => Boolean(mate(s)),
    title: '"Kenapa tak balas mesej?"',
    text: 'Seharian anda sibuk dan terlupa membalas mesej. Malam ini pasangan anda menjawab sepatah-sepatah: "Okey." "Tak apa." "Suka hati."',
    choices: [
      { label: 'Pujuk dengan makanan kegemaran dia', do: (h) => { h.stat('happy', 3); h.money(-50); h.bond(6); return 'Sebungkus makanan kegemaran dan satu pelukan. Senyuman dia kembali.'; } },
      { label: (s) => (s.job ? 'Terangkan anda sibuk bekerja' : 'Terangkan anda sibuk seharian'), do: (h) => { h.stat('happy', -1); if (h.chance(0.6)) { h.bond(2); return 'Dia faham, dan minta satu mesej ringkas sahaja lain kali.'; } h.bond(-6); return '"Sibuk sangat sampai tak boleh taip satu perkataan?" Malam itu sunyi.'; } },
      { label: 'Biarkan, nanti okeylah', do: (h) => { h.stat('happy', -3); h.bond(-8); return 'Tiga hari dia merajuk. Rupanya "tak apa" bukan bermaksud tak apa.'; } },
    ],
  },
  {
    id: 'asyik-telefon', min: 18, max: 70, when: (s) => Boolean(mate(s)),
    title: 'Asyik main telefon',
    text: 'Waktu makan malam, mata anda tak lekang dari skrin. Pasangan anda letak sudu dengan kuat: "Cakaplah dengan telefon tu."',
    choices: [
      { label: 'Simpan telefon, berbual', do: (h) => { h.bond(7); h.stat('happy', 2); return 'Kalian berbual sampai lewat malam, macam zaman bercinta dulu.'; } },
      { label: '"Satu perlawanan lagi..."', do: (h) => { h.stat('happy', -3); h.bond(-10); return 'Bila perlawanan tamat, pinggan sudah dibasuh dan pintu bilik sudah dikunci.'; } },
      { label: 'Matikan notifikasi waktu makan', do: (h) => { h.bond(8); h.stat('happy', 4); h.stat('smarts', 1); return 'Peraturan baharu: tiada telefon di meja makan. Perbualan kembali.'; } },
    ],
  },
  {
    id: 'kerja-rumah-tangga', min: 22, max: 75, when: married,
    title: 'Siapa basuh pinggan?',
    text: 'Pinggan bertimbun di singki, kain belum berlipat. Pasangan anda mengeluh, "Kenapa semua saya yang buat?"',
    choices: [
      { label: 'Bahagi kerja rumah dengan adil', do: (h) => { h.bond(8); h.stat('health', 1); return 'Jadual kerja rumah ditampal di peti sejuk. Rumah kemas, hati pun tenang.'; } },
      { label: 'Penat kerja, esok-esok', do: (h) => { h.bond(-10); h.stat('happy', 2); return 'Esoknya pinggan masih di situ, dan dia tidur membelakangi anda.'; } },
      { label: 'Langgan khidmat pembersihan', do: (h) => { h.money(-1200); h.bond(6); h.stat('happy', 4); return 'Seminggu sekali rumah dibersihkan. Tiada lagi perang pinggan.'; } },
    ],
  },
  {
    id: 'lepak-kawan', min: 18, max: 65, when: (s) => Boolean(mate(s)),
    title: 'Lepak sampai tengah malam',
    text: 'Anda tengok perlawanan bola dengan kawan-kawan di kedai mamak sampai pukul satu pagi. Telefon penuh panggilan tidak berjawab.',
    choices: [
      { label: 'Minta maaf, janji balik awal', do: (h) => { h.stat('happy', -1); h.stat('health', -1); h.bond(4); return 'Dia masih masam, tapi pagi esok nasi lemak tetap terhidang.'; } },
      { label: '"Kawan pun penting!"', do: (h) => { h.bond(-9); h.stat('happy', 3); return 'Kawan-kawan sokong anda. Di rumah, sokongan itu tak bermakna apa-apa.'; } },
      { label: 'Ajak dia tengok bola bersama', do: (h) => { h.bond(7); h.stat('happy', 5); return 'Perlawanan seterusnya, dia ikut ke kedai mamak dan bersorak lebih kuat daripada anda.'; } },
    ],
  },
  {
    id: 'hadiah-mahal', min: 20, max: 65, when: (s) => Boolean(mate(s)),
    title: 'Hadiah macam orang lain',
    text: 'Kawan pasangan anda dapat beg tangan berjenama dan gambarnya tular dalam kumpulan sembang. Pasangan anda mula berbunyi-bunyi.',
    choices: [
      { label: 'Belikan juga (RM1,500)', do: (h) => { h.money(-1500); h.bond(10); h.stat('happy', 3); return 'Dia menjerit kegembiraan. Akaun bank anda pula menangis senyap.'; } },
      { label: 'Hadiah buatan sendiri', do: (h) => { h.stat('smarts', 1); h.stat('happy', 1); if (h.chance(0.5)) { h.bond(8); return 'Album gambar kenangan kalian buat dia menangis terharu.'; } h.bond(-5); return '"Comel," katanya, dengan senyuman yang sangat nipis.'; } },
      { label: 'Tak perlu membazir', do: (h) => { h.stat('happy', -3); h.bond(-8); h.karma(1); return 'Anda betul dari segi kewangan. Dari segi lain, anda tidur di sofa.'; } },
    ],
  },
  {
    id: 'lupa-hari-jadi', min: 18, max: 80, when: (s) => Boolean(mate(s)),
    title: 'Lupa hari jadi pasangan',
    text: 'Pukul 11 malam, anda baru perasan ucapan hari jadi untuk pasangan anda di media sosial. Daripada orang lain.',
    choices: [
      { label: 'Kejutan saat akhir (RM200)', do: (h) => { h.stat('happy', 2); h.money(-200); h.bond(3); return 'Kek dari kedai 24 jam dan lilin nombor yang salah. Dia ketawa juga akhirnya.'; } },
      { label: 'Mengaku lupa, minta maaf', do: (h) => { h.stat('happy', -2); h.bond(-4); h.karma(1); return 'Dia hargai kejujuran anda. Tapi cerita ini akan diungkit sepuluh tahun lagi.'; } },
      { label: 'Rancang percutian hujung minggu', do: (h) => { h.money(-800); h.bond(12); h.stat('happy', 6); return 'Terlewat sehari, tapi percutian ke Melaka menebus segalanya.'; } },
    ],
  },
  {
    id: 'merajuk', min: 18, max: 80, when: (s) => Boolean(mate(s)) && mate(s).bond < 75,
    title: 'Dia merajuk',
    text: 'Pasangan anda diam sejak pagi. Bila ditanya, jawabnya, "Saya okey." Anda tahu, dia tidak okey.',
    choices: [
      { label: 'Tanya baik-baik sampai dia bercerita', do: (h) => { h.bond(8); h.stat('happy', -1); return 'Rupanya dia rasa tidak dihargai. Malam itu kalian berbual dari hati ke hati.'; } },
      { label: 'Belanja makan sedap', do: (h) => { h.stat('happy', 3); h.money(-120); h.bond(5); return 'Perut kenyang, rajuk pun reda. Untuk sementara.'; } },
      { label: 'Diam balik', do: (h) => { h.bond(-10); h.stat('happy', -3); return 'Dua orang merajuk dalam satu rumah. Seminggu suasana macam perang dingin.'; } },
    ],
  },
  {
    id: 'cemburu-like', min: 18, max: 60, when: (s) => Boolean(mate(s)),
    title: '"Kenapa like gambar dia?"',
    text: 'Pasangan anda terjumpa anda menekan "suka" pada gambar bekas rakan sekelas yang cantik. Telefon anda dihulur semula dengan muka masam.',
    choices: [
      { label: 'Nyahikut terus', do: (h) => { h.bond(4); h.stat('happy', -1); return 'Masalah selesai dengan satu sentuhan. Dia senyum puas.'; } },
      { label: '"Kawan lama sahaja!"', do: (h) => { h.stat('happy', -2); if (h.chance(0.5)) { h.bond(1); return 'Selepas diperiksa, dia percaya. Kali ini.'; } h.bond(-7); return '"Kawan lama" jadi topik setiap pertengkaran selepas itu.'; } },
      { label: 'Ketawa dan peluk dia', do: (h) => { if (h.chance(0.5)) { h.bond(3); h.stat('happy', 3); return 'Dia cuba bermasam muka, tapi akhirnya tersenyum juga.'; } h.bond(-3); h.stat('happy', -3); return 'Dia tak rasa itu kelakar. Dua hari tidak bertegur.'; } },
    ],
  },
];

const hasVehicle = (s) => s.owned.vehicles.length > 0;
const hasMotorcycle = (s) => s.owned.vehicles.some((v) => v.id === 'kapcai');
/** Even the safe choice is not quite safe: a small chance `p` it costs the life. True if it did. */
const unlucky = (h, p, cause) => {
  if (!h.chance(p)) return false;
  h.fatal(cause);
  return true;
};
/** A misfortune can come only one year in four (`weight`), about twice in a life. */
const MISHAP = 0.25;

// Misfortune: things that happen to people in Malaysia, where the choice can make it worse or
// cost the life itself (h.fatal): the reckless choice now and then, the safe one only rarely
// (`unlucky`). A motorcycle in a downpour (for a rider), a road bully, a snatch thief (ragut), an
// armed robbery at the ATM, a fight with a knife at the pasar malam, a house fire at night, a
// break-in during balik kampung, a stolen car, food poisoning after a kenduri, and an old
// person's fall in the bathroom.
const MISFORTUNE = [
  {
    id: 'hujan-motosikal', min: 18, max: 70, weight: MISHAP, when: hasMotorcycle,
    title: 'Hujan lebat di jalan pulang',
    text: 'Anda menunggang motosikal pulang ketika hujan tiba-tiba mencurah. Penunggang lain berhenti berteduh di bawah jejantas.',
    choices: [
      { label: 'Berteduh di bawah jejantas', do: (h) => { if (h.chance(0.15)) { h.stat('health', -20); if (h.chance(0.1)) h.fatal('Dirempuh kereta ketika berteduh di bawah jejantas.'); return 'Sebuah kereta hilang kawalan dan merempuh penunggang yang berteduh. Anda *cedera teruk*.'; } h.stat('happy', -1); return 'Basah sedikit, lambat sejam, tapi selamat sampai.'; } },
      { label: 'Redah perlahan-lahan', do: (h) => { if (h.chance(0.2)) { h.stat('health', -15); if (h.chance(0.1)) h.fatal('Kemalangan motosikal ketika hujan lebat.'); return 'Tayar tergelincir di selekoh. Anda *terjatuh* dan luka-luka.'; } h.stat('health', -1); return 'Lencun sampai ke rumah, tapi selamat. Esoknya selesema.'; } },
      { label: 'Singgah di kedai mamak sampai reda', do: (h) => { h.money(-10); if (unlucky(h, 0.003, 'Kemalangan motosikal di jalan licin selepas hujan.')) return 'Hujan reda, tapi jalan masih licin. Dalam perjalanan pulang, motosikal anda *tergelincir*.'; h.stat('happy', 2); return 'Teh tarik panas sambil tengok hujan. Pilihan paling bijak hari ini.'; } },
    ],
  },
  {
    id: 'buli-jalan-raya', min: 18, max: 75, weight: MISHAP, when: hasVehicle,
    title: 'Buli jalan raya',
    text: 'Sebuah kereta mengekori rapat, memotong dan menghalang kereta anda. Pemandunya turun sambil menjerit dan mengetuk cermin.',
    choices: [
      { label: 'Kunci pintu, rakam, telefon polis', do: (h) => { h.karma(2); if (unlucky(h, 0.005, 'Diserang dalam kejadian buli jalan raya.')) return 'Dia memecahkan cermin dengan batang besi dan *menyerang anda* sebelum polis tiba.'; h.stat('happy', -3); return 'Video anda *tular*. Pemandu itu ditahan dan didakwa di mahkamah.'; } },
      { label: 'Turun dan bertekak', do: (h) => { h.stat('happy', -4); h.karma(-3); if (h.chance(0.4)) { h.stat('health', -20); if (h.chance(0.08)) h.fatal('Dipukul dalam kejadian buli jalan raya.'); return 'Dia menumbuk anda bertubi-tubi sebelum orang ramai meleraikan. Anda *dimasukkan ke wad*.'; } return 'Selepas beberapa minit menjerit, dia beredar. Tangan anda masih menggigil.'; } },
      { label: 'Pandu terus ke balai polis', do: (h) => { h.stat('smarts', 3); h.stat('happy', -2); h.karma(1); return 'Pemandu itu memecut pergi sebaik nampak papan tanda balai polis.'; } },
    ],
  },
  {
    id: 'ragut', min: 18, max: 85, weight: MISHAP,
    title: 'Diragut',
    text: 'Di tepi jalan, sebuah motosikal datang dari belakang. Pembonceng menyentap beg anda dengan kuat.',
    choices: [
      { label: 'Lepaskan beg', do: (h) => { const rm = h.int(200, 800); h.money(-rm); if (unlucky(h, 0.005, 'Terjatuh dan kepala terhantuk ketika diragut.')) return 'Sentapan itu kuat. Anda *terjatuh dan kepala terhantuk* di bahu jalan.'; h.stat('happy', -6); return `Beg berisi *RM${rm}*, kad pengenalan dan telefon hilang. Seminggu beratur buat semula dokumen.`; } },
      { label: 'Tarik balik sekuat hati', do: (h) => { if (h.chance(0.4)) { h.stat('happy', 3); return 'Beg terlepas dari tangan peragut. Orang ramai bersorak, anda terduduk menggigil.'; } h.stat('health', -18); h.money(-h.int(200, 800)); if (h.chance(0.05)) h.fatal('Terseret dan cedera parah ketika diragut.'); return 'Anda *terseret* beberapa meter. Beg hilang, siku dan lutut berbalut.'; } },
      { label: 'Jerit minta tolong', do: (h) => { if (h.chance(0.5)) { h.stat('happy', 2); h.karma(1); return 'Orang ramai mengejar dan menahan peragut itu. Beg anda dipulangkan!'; } const rm = h.int(200, 800); h.money(-rm); h.stat('happy', -8); return `Mereka memecut pergi bersama beg anda. Kerugian *RM${rm}*.`; } },
    ],
  },
  {
    id: 'samun-atm', min: 18, max: 85, weight: MISHAP,
    title: 'Disamun di mesin ATM',
    text: 'Lewat malam di mesin ATM, seorang lelaki bertopi keledar menekan pisau ke rusuk anda. "Keluarkan semua!"',
    choices: [
      { label: 'Ikut sahaja arahannya', do: (h) => { const rm = h.int(500, 2000); h.money(-rm); if (unlucky(h, 0.01, 'Ditikam ketika disamun di mesin ATM.')) return `Selepas merampas *RM${rm}*, dia tetap *menikam* anda sebelum melarikan diri.`; h.stat('happy', -10); return `*RM${rm}* dibawa lari. Anda selamat, tapi tak berani ke ATM malam-malam lagi.`; } },
      { label: 'Melawan', do: (h) => { if (h.chance(0.3)) { h.stat('happy', 5); h.karma(2); return 'Anda menepis pisau dan menjerit. Dia lari. Polis puji keberanian anda, tapi minta jangan buat lagi.'; } h.stat('health', -35); if (h.chance(0.1)) h.fatal('Ditikam ketika disamun di mesin ATM.'); return 'Anda *ditikam* di rusuk. Pengawal keselamatan menghubungi ambulans.'; } },
      { label: 'Berpura-pura patuh, tekan loceng kecemasan', do: (h) => { if (h.chance(0.5)) { h.stat('happy', -6); return 'Pengawal keselamatan datang berlari dan perompak itu lari.'; } h.money(-500); h.stat('health', -10); h.stat('happy', -12); if (unlucky(h, 0.01, 'Ditikam ketika disamun di mesin ATM.')) return 'Perompak itu perasan dan *menikam* anda sebelum melarikan diri.'; return 'Perompak itu perasan. Anda ditolak jatuh dan wang dirampas.'; } },
    ],
  },
  {
    id: 'pergaduhan-pasar-malam', min: 18, max: 60, weight: MISHAP,
    title: 'Pergaduhan di pasar malam',
    text: 'Kawan anda bertengkar dengan sekumpulan lelaki pasal tempat letak motosikal. Tiba-tiba seorang mengeluarkan pisau.',
    choices: [
      { label: 'Masuk leraikan', do: (h) => { h.stat('happy', -3); if (h.chance(0.3)) { h.stat('health', -35); if (h.chance(0.15)) h.fatal('Ditikam ketika meleraikan pergaduhan.'); return 'Dalam kekecohan, anda *ditikam* di lengan dan perut.'; } h.karma(5); return 'Anda berjaya menolak kawan anda keluar dari kekecohan. Nyaris!'; } },
      { label: 'Tarik kawan pergi, telefon polis', do: (h) => { h.karma(2); if (unlucky(h, 0.01, 'Ditikam ketika cuba beredar dari pergaduhan.')) return 'Ketika anda menarik kawan pergi, salah seorang mengejar dan *menikam* anda dari belakang.'; h.stat('happy', -2); return 'Kawan anda marah dipaksa beredar. Esoknya dia ucap terima kasih.'; } },
      { label: 'Rakam video sebagai bukti', do: (h) => { h.stat('happy', -4); if (h.chance(0.3)) { h.stat('health', -8); return 'Seorang ternampak anda merakam dan menyerang. Lengan anda luka.'; } h.karma(3); h.stat('smarts', 1); return 'Video itu membantu polis mengecam suspek.'; } },
    ],
  },
  {
    id: 'kebakaran-rumah', min: 10, max: 90, weight: MISHAP,
    title: 'Rumah terbakar',
    text: 'Tengah malam, bau asap dari dapur. Litar pintas! Api cepat merebak ke ruang tamu.',
    choices: [
      { label: 'Keluarkan semua orang dahulu', do: (h) => { const rm = h.int(5000, 20000); h.money(-rm); h.damageHome(0.4); if (unlucky(h, 0.02, 'Sesak nafas akibat asap kebakaran rumah.')) return 'Anda pastikan semua orang keluar, dan anda yang terakhir. Asap tebal sudah terlalu banyak *disedut*.'; h.stat('health', -5); h.stat('happy', -12); h.karma(5); return `Semua selamat. Rumah dan barang bernilai *RM${rm}* musnah. Jiran-jiran hulur pakaian dan makanan.`; } },
      { label: 'Selamatkan barang berharga', do: (h) => { const rm = h.int(2000, 8000); h.money(-rm); h.damageHome(0.4); if (h.chance(0.3)) { h.stat('health', -30); if (h.chance(0.2)) h.fatal('Terperangkap dalam kebakaran rumah.'); return 'Asap tebal mengaburi mata. Bomba menarik anda keluar, *melecur dan sesak nafas*.'; } h.stat('happy', -8); return 'Anda sempat bawa keluar dokumen dan barang kemas. Bahaya, tapi berbaloi kali ini.'; } },
      { label: 'Cuba padam dengan alat pemadam api', do: (h) => { if (h.chance(0.6)) { h.money(-h.int(500, 2000)); h.damageHome(0.05); h.stat('health', -3); h.stat('smarts', 2); return 'Api di dapur berjaya dipadam sebelum merebak. Hanya kabinet yang hangus.'; } h.money(-h.int(5000, 20000)); h.damageHome(0.4); h.stat('health', -12); if (unlucky(h, 0.02, 'Terperangkap dalam kebakaran rumah.')) return 'Api terlalu marak dan asap menyesakkan. Anda tidak sempat keluar.'; return 'Api terlalu marak. Anda lari keluar dengan *luka melecur*.'; } },
    ],
  },
  {
    id: 'pecah-rumah', min: 22, max: 90, weight: MISHAP,
    title: 'Rumah dipecah masuk',
    text: 'Pulang dari kampung selepas cuti perayaan, pintu rumah terbuka. Barang kemas, televisyen dan komputer riba hilang.',
    choices: [
      { label: 'Lapor polis', do: (h) => { const rm = h.int(2000, 6000); h.money(-rm); h.stat('happy', -6); if (h.chance(0.2)) { h.money(Math.round(rm / 2)); return `Kerugian *RM${rm}*. Sebulan kemudian, polis tangkap sindiket itu dan sebahagian barang dipulangkan.`; } return `Kerugian *RM${rm}*. Laporan dibuat, tapi barang tak pernah ditemui.`; } },
      { label: 'Lapor polis, pasang CCTV dan grill', do: (h) => { const rm = h.int(2000, 6000); h.money(-rm - 2500); h.stat('happy', -3); return `Kerugian *RM${rm}*, ditambah RM2,500 untuk CCTV dan grill baharu. Tidur lebih lena selepas ini.`; } },
      { label: 'Semak CCTV jiran', do: (h) => { const rm = h.int(2000, 6000); h.money(-rm); h.stat('smarts', 2); if (h.chance(0.35)) { h.money(Math.round(rm * 0.7)); h.stat('happy', 2); return 'Rakaman CCTV jiran membantu polis menangkap pencuri. Sebahagian besar barang dipulangkan.'; } h.stat('happy', -6); return `Rakaman kabur. Kerugian *RM${rm}*.`; } },
    ],
  },
  {
    id: 'kereta-dicuri', min: 18, max: 85, weight: MISHAP, when: hasVehicle,
    title: 'Kenderaan dicuri',
    text: 'Pagi ini, tempat letak kenderaan anda kosong. Hanya serpihan kaca di atas jalan.',
    choices: [
      { label: 'Lapor polis dan tunggu', do: (h) => { h.karma(1); if (h.chance(0.55)) { h.stat('happy', -3); return 'Dua minggu kemudian, polis jumpa kenderaan anda di sempadan. Rosak sedikit, tapi kembali!'; } const v = h.loseVehicle(); h.stat('happy', -10); return `${v ? `*${v.name}* anda` : 'Kenderaan anda'} tidak pernah dijumpai. Sindiket itu dipercayai menyeludupnya ke luar negara.`; } },
      { label: 'Tuntut insurans', do: (h) => { const v = h.loseVehicle(); const paid = v ? Math.round(v.value * 0.7) : 0; h.money(paid); h.stat('happy', -6); return `Insurans membayar *RM${paid.toLocaleString('en-MY')}*, tujuh puluh peratus nilai ${v ? v.name : 'kenderaan'} anda.`; } },
      { label: 'Semak penjejak GPS', do: (h) => { h.stat('smarts', 2); if (h.chance(0.45)) { h.stat('happy', 5); return 'Penjejak GPS menunjukkan kenderaan anda di sebuah bengkel. Polis menyerbu dan memulangkannya.'; } const v = h.loseVehicle(); h.stat('happy', -10); return `Penjejak sudah dicabut. ${v ? v.name : 'Kenderaan'} anda hilang tanpa jejak.`; } },
    ],
  },
  {
    id: 'keracunan-makanan', min: 5, max: 90, weight: MISHAP,
    title: 'Keracunan makanan',
    text: 'Selepas makan di kenduri, perut memulas dan anda muntah-muntah. Rupanya ramai tetamu lain pun sama.',
    choices: [
      { label: 'Terus ke klinik', do: (h) => { h.money(-50); if (unlucky(h, 0.002, 'Komplikasi keracunan makanan.')) return 'Doktor rujuk anda ke hospital. Racun itu lebih teruk daripada yang disangka.'; h.stat('health', -5); return 'Doktor beri ubat dan air garam. Dua hari, anda pulih.'; } },
      { label: 'Minum air garam, tunggu di rumah', do: (h) => { if (h.chance(0.3)) { h.stat('health', -20); if (h.chance(0.05)) h.fatal('Komplikasi keracunan makanan.'); return 'Badan makin lemah. Anda akhirnya *dimasukkan ke wad* kerana kekurangan air.'; } h.stat('health', -8); return 'Tiga hari terlantar, tapi pulih sendiri.'; } },
      { label: 'Minum larutan ORS dan rehat', do: (h) => { h.money(-15); h.stat('health', -5); h.stat('smarts', 1); return 'Larutan garam penghidratan dari farmasi dan tidur panjang. Dua hari kemudian, anda pulih.'; } },
    ],
  },
  {
    id: 'jatuh-bilik-air', min: 60, max: 100, weight: MISHAP,
    title: 'Tergelincir di bilik air',
    text: 'Lantai bilik air licin. Anda terjatuh dan pinggul terasa sangat sakit.',
    choices: [
      { label: 'Terus ke hospital', do: (h, s) => { h.money(-200); if (unlucky(h, 0.02, 'Komplikasi pembedahan selepas terjatuh di bilik air.')) return 'Doktor sahkan pinggul patah. Pembedahan dijalankan, tetapi timbul *komplikasi*.'; h.stat('health', -10); return `Doktor sahkan retak halus. ${kidsOf(s).length ? 'Anak-anak' : 'Anda upah tukang untuk'} pasang pemegang dan lantai anti-gelincir.`; } },
      { label: 'Panggil tukang urut sahaja', do: (h) => { if (h.chance(0.4)) { h.stat('health', -25); if (h.chance(0.12)) h.fatal('Komplikasi selepas terjatuh di bilik air.'); return 'Sakit makin teruk. Rupanya *tulang pinggul patah*, dan rawatan terlewat.'; } h.stat('health', -8); return 'Selepas beberapa kali urut, anda boleh berjalan semula perlahan-lahan.'; } },
      { label: 'Telefon talian kecemasan 999', do: (h) => { h.stat('health', -10); h.stat('smarts', 2); return 'Ambulans sampai. X-ray menunjukkan retak halus, dan fisioterapi membantu anda berjalan semula.'; } },
    ],
  },
];

const hasHome = (s) => s.owned.homes.length > 0;

// Weather and the road: a gamble every time. Whatever is chosen, the dice still roll: a tree in
// a storm may fall on the car or on the player, a flash flood may stall the engine or sweep the
// car away, a pothole may throw the rider, lightning may strike the field, a slope may slide, a
// waterfall may bring kepala air. The careful choice lowers the odds; it never makes them zero.
const HAZARDS = [
  {
    id: 'ribut-pokok-kereta', min: 18, max: 85, weight: MISHAP, when: hasVehicle,
    title: 'Ribut petang',
    text: (s) => `Langit gelap, angin menderu. Kenderaan anda diletak di bawah pokok angsana besar ${s.job ? 'di luar tempat kerja' : 'di tepi jalan'}.`,
    choices: [
      { label: 'Berlari alihkan ke kawasan lapang', do: (h) => { if (h.chance(0.1)) { h.stat('health', -20); if (h.chance(0.12)) h.fatal('Dihempap dahan pokok ketika ribut.'); return 'Ketika anda berlari keluar, *dahan besar patah dan menghempap* anda.'; } h.stat('happy', 4); return 'Sempat! Lima minit kemudian, dahan besar jatuh tepat di tempat asal kenderaan anda.'; } },
      { label: (s) => (s.job ? 'Biarkan, tunggu di tempat kerja' : 'Biarkan, berteduh di kedai'), do: (h) => { if (h.chance(0.12)) { const v = h.loseVehicle(); h.stat('happy', -12); return `*Pokok tumbang* menghempap ${v ? v.name : 'kenderaan'} anda sampai *remuk*. Tidak boleh dibaiki lagi.`; } if (h.chance(0.25)) { const v = h.damageVehicle(0.4); h.stat('happy', -6); return `Dahan pokok jatuh atas ${v ? v.name : 'kenderaan'} anda. Bumbung kemik, cermin pecah: nilainya jatuh 40%.`; } h.stat('happy', 1); return 'Ribut reda. Hanya daun-daun kering bertaburan atas kenderaan anda.'; } },
      { label: 'Minta pengawal alihkan', do: (h) => { h.money(-50); h.karma(1); if (h.chance(0.06)) { const v = h.damageVehicle(0.4); h.stat('happy', -6); return `Dahan kecil jatuh sebelum sempat dialihkan. ${v ? v.name : 'Kenderaan'} anda kemek.`; } h.stat('happy', 2); return 'Pengawal alihkan kenderaan ke tempat selamat. Anda belanja dia makan tengah hari.'; } },
    ],
  },
  {
    id: 'angin-kencang', min: 10, max: 85, weight: MISHAP,
    title: 'Angin kencang di jalan pulang',
    text: 'Anda berjalan pulang ketika ribut tiba-tiba melanda. Pokok-pokok tepi jalan meliuk dan zink rumah berdekatan berbunyi kuat.',
    choices: [
      { label: 'Berlari pulang secepat mungkin', do: (h) => { if (h.chance(0.08)) { h.stat('health', -25); if (h.chance(0.15)) h.fatal('Dihempap pokok tumbang ketika ribut.'); return 'Sebatang pokok *tumbang* dan menghempap anda di bahu jalan.'; } h.stat('health', -2); return 'Lencun dan tercungap-cungap, tapi sampai juga di rumah.'; } },
      { label: 'Berteduh di perhentian bas', do: (h) => { h.stat('happy', -1); if (h.chance(0.06)) { h.stat('health', -15); if (h.chance(0.1)) h.fatal('Dihentam kepingan zink yang diterbangkan ribut.'); return 'Kepingan zink diterbangkan angin dan *menghentam* perhentian bas itu.'; } return 'Bumbung perhentian bas bergegar, tapi bertahan sampai ribut reda.'; } },
      { label: 'Masuk kedai berdekatan dan tunggu', do: (h) => { h.stat('happy', 1); h.money(-15); if (unlucky(h, 0.003, 'Bumbung kedai runtuh ketika ribut.')) return 'Bumbung kedai yang usang *runtuh* ditiup angin.'; return 'Anda minum air sirap sambil menunggu. Di luar, sebatang pokok tumbang melintang jalan.'; } },
    ],
  },
  {
    id: 'banjir-kilat-jalan', min: 18, max: 85, weight: MISHAP, when: hasVehicle,
    title: 'Banjir kilat di jalan',
    text: 'Hujan lebat sejam. Jalan di depan sudah dinaiki air separas tayar, dan beberapa kenderaan cuba meredah.',
    choices: [
      { label: 'Redah perlahan-lahan', do: (h) => { h.stat('happy', -2); if (h.chance(0.05)) { h.stat('health', -30); if (h.chance(0.35)) h.fatal('Kenderaan dihanyutkan banjir kilat.'); h.loseVehicle(); return 'Arus tiba-tiba deras. Kenderaan anda *dihanyutkan* dan anda terpaksa memecahkan cermin untuk keluar.'; } if (h.chance(0.35)) { const rm = h.int(2000, 6000); h.money(-rm); return `Enjin *mati* di tengah air. Kos baik pulih *RM${rm}*.`; } h.stat('happy', 3); return 'Perlahan-lahan, anda berjaya melepasinya. Jantung masih berdegup kencang.'; } },
      { label: 'Patah balik, cari jalan lain', do: (h) => { h.stat('happy', -2); if (unlucky(h, 0.002, 'Kemalangan di jalan licin ketika banjir kilat.')) return 'Di jalan lain yang licin, kenderaan anda *terbabas*.'; return 'Sejam lewat sampai ke rumah, tapi kenderaan dan nyawa selamat.'; } },
      { label: 'Berhenti di tempat tinggi, tunggu surut', do: (h) => { h.stat('happy', -3); h.stat('health', -1); return 'Tiga jam menunggu di stesen minyak di atas bukit. Air surut, dan kenderaan selamat.'; } },
    ],
  },
  {
    id: 'mengantuk-memandu', min: 18, max: 80, weight: MISHAP, when: hasVehicle,
    title: 'Mengantuk di lebuh raya',
    text: 'Pukul 2 pagi, memandu balik kampung. Mata semakin berat, kepala terangguk-angguk. R&R seterusnya 5 kilometer lagi.',
    choices: [
      { label: 'Teruskan, kampung dah dekat', do: (h) => { h.stat('health', -2); if (h.chance(0.12)) { h.stat('health', -30); const v = h.damageVehicle(0.6); if (h.chance(0.2)) h.fatal('Terlelap ketika memandu di lebuh raya.'); return `Anda *terlelap sesaat*. ${v ? v.name : 'Kenderaan'} anda merempuh penghadang jalan.`; } return 'Sampai di kampung jam 4 pagi. Keluarga sudah menunggu di tangga.'; } },
      { label: 'Berhenti tidur di R&R', do: (h) => { h.stat('health', 2); if (unlucky(h, 0.002, 'Kemalangan di lebuh raya pada waktu subuh.')) return 'Selepas tidur sejam, anda sambung memandu, tapi sebuah lori *hilang kawalan* di depan.'; return 'Tidur sejam di R&R. Sampai di kampung dengan segar.'; } },
      { label: 'Lelap sekejap di bahu jalan', do: (h) => { if (h.chance(0.08)) { h.stat('health', -20); if (h.chance(0.15)) h.fatal('Dirempuh lori ketika berhenti di bahu jalan.'); return 'Sebuah lori hilang arah dan *merempuh* kenderaan anda di bahu jalan.'; } h.stat('health', 1); h.stat('happy', -1); return 'Lima belas minit dengan lampu kecemasan menyala. Segar semula, tapi bahu jalan bukan tempat selamat.'; } },
    ],
  },
  {
    id: 'lubang-jalan', min: 18, max: 75, weight: MISHAP, when: hasMotorcycle,
    title: 'Lubang di jalan gelap',
    text: 'Malam, lampu jalan rosak. Tiba-tiba ternampak lubang besar di depan motosikal anda.',
    choices: [
      { label: 'Elak mengejut', do: (h) => { h.stat('happy', -2); if (h.chance(0.2)) { h.stat('health', -18); h.damageVehicle(0.3, 'kapcai'); if (h.chance(0.08)) h.fatal('Terbabas ketika mengelak lubang di jalan.'); return 'Motosikal anda *terbabas* ke bahu jalan.'; } return 'Nyaris! Anda berjaya mengelak.'; } },
      { label: 'Brek perlahan, lalu juga', do: (h) => { h.stat('happy', -1); if (h.chance(0.3)) { h.money(-300); return 'Tayar terhentak kuat. Sport rim bengkok, *RM300* di bengkel.'; } if (unlucky(h, 0.003, 'Tercampak dari motosikal selepas melanggar lubang di jalan.')) return 'Lubang itu lebih dalam daripada sangkaan. Anda *tercampak* dari motosikal.'; return 'Terhentak sedikit, tapi selamat. Anda lapor lubang itu kepada majlis perbandaran.'; } },
      { label: 'Turun dan tolak motosikal', do: (h) => { h.stat('health', -1); h.stat('smarts', 2); if (unlucky(h, 0.002, 'Dilanggar kereta ketika menolak motosikal di jalan gelap.')) return 'Ketika menolak motosikal di bahu jalan yang gelap, sebuah kereta *tidak nampak* anda.'; return 'Lambat sedikit, tapi selamat. Anda laporkan lubang itu dalam aplikasi aduan majlis.'; } },
    ],
  },
  {
    id: 'kilat-padang', min: 12, max: 60, weight: MISHAP,
    title: 'Guruh di padang bola',
    text: 'Main bola sepak petang dengan kawan-kawan. Langit gelap, guruh berdentum, kilat sabung-menyabung. Tinggal sepuluh minit lagi.',
    choices: [
      { label: 'Teruskan main', do: (h) => { h.habit('fitness', 3); if (h.chance(0.03)) { if (h.chance(0.5)) h.fatal('Disambar petir di padang bola.'); h.stat('health', -25); return 'Kilat *menyambar* tiang gol berdekatan. Anda tercampak dan tidak sedarkan diri.'; } h.stat('happy', 4); h.stat('health', 2); return 'Gol kemenangan di minit terakhir! Kalian bersorak dalam hujan.'; } },
      { label: 'Berhenti dan berteduh', do: (h) => { h.stat('happy', -1); return 'Kawan-kawan merungut, tapi lima minit kemudian kilat menyambar tiang lampu padang.'; } },
      { label: 'Berteduh di bawah pokok', do: (h) => { if (h.chance(0.1)) { h.stat('health', -20); if (h.chance(0.3)) h.fatal('Disambar petir ketika berteduh di bawah pokok.'); return '*Petir menyambar* pokok itu. Anda tercampak dan pengsan.'; } h.stat('happy', -1); h.stat('health', -1); return 'Hujan reda. Nasib baik petir tak menyambar pokok itu. Rupa-rupanya pokok ialah tempat paling bahaya.'; } },
    ],
  },
  {
    id: 'cerun-retak', min: 25, max: 90, weight: MISHAP, when: hasHome,
    title: 'Cerun belakang rumah retak',
    text: 'Selepas hujan berminggu-minggu, retakan panjang muncul di cerun bukit belakang rumah. Air keruh mengalir dari celahnya.',
    choices: [
      { label: 'Pindah sementara, lapor majlis', do: (h) => { h.stat('happy', -3); h.money(-2000); if (h.chance(0.3)) { h.damageHome(0.6); return 'Seminggu kemudian, *tanah runtuh* menghempap separuh rumah. Tiada siapa di dalam.'; } return 'Majlis perbandaran bina tembok penahan. Anda pulang ke rumah sebulan kemudian.'; } },
      { label: 'Tunggu dan lihat dulu', do: (h) => { if (h.chance(0.25)) { h.damageHome(0.6); h.stat('health', -25); if (h.chance(0.15)) h.fatal('Tertimbus dalam tanah runtuh.'); return 'Tengah malam, *tanah runtuh* menghempap bilik tidur. Penduduk menggali anda keluar dari runtuhan.'; } h.stat('happy', -3); return 'Retakan itu berhenti merebak. Kali ini, nasib menyebelahi anda.'; } },
      { label: 'Upah jurutera periksa cerun', do: (h) => { h.money(-3000); h.stat('smarts', 3); if (h.chance(0.15)) { h.damageHome(0.3); h.stat('happy', -6); return 'Jurutera sahkan cerun tidak stabil. Sebahagian dapur terpaksa dirobohkan untuk tembok penahan.'; } h.stat('happy', 3); return 'Jurutera memasang paip saliran dan jaring cerun. Tidur lebih lena.'; } },
    ],
  },
  {
    id: 'kepala-air', min: 10, max: 65, weight: MISHAP,
    title: 'Berkelah di air terjun',
    text: 'Berkelah di air terjun. Tiba-tiba air bertukar keruh, daun-daun kering hanyut dan arus makin deras.',
    choices: [
      { label: 'Terus naik ke tebing tinggi', do: (h) => { if (unlucky(h, 0.003, 'Tergelincir dan lemas ketika menyelamatkan diri daripada kepala air.')) return 'Batu licin. Anda *tergelincir* ketika memanjat tebing.'; h.stat('happy', -1); return 'Seminit kemudian, *kepala air* datang menderu. Anda selamat di atas, menggigil melihatnya.'; } },
      { label: 'Mandi lima minit lagi', do: (h) => { if (h.chance(0.25)) { h.stat('health', -25); if (h.chance(0.3)) h.fatal('Dihanyutkan kepala air ketika berkelah.'); return '*Kepala air* datang menderu. Anda dihanyutkan dan tersangkut di celah batu.'; } h.stat('happy', 4); return 'Airnya sejuk dan segar. Rupanya cuma hujan di hulu, tak sampai ke sini.'; } },
      { label: 'Jerit amaran kepada pengunjung lain', do: (h) => { h.karma(8); h.stat('health', -2); h.stat('happy', 3); return 'Semua sempat naik ke tebing. Seminit kemudian, *kepala air* melanda tempat anda mandi tadi.'; } },
    ],
  },
];

const kidsOf = (s) => s.family.filter((p) => p.alive && p.role.startsWith('Anak'));
// Grown children marry and have children of their own (life.js childLife): `spouse` and `kids`.
const wedKid = (s) => kidsOf(s).some((k) => k.spouse);
const cucuOf = (s, age = 0) => kidsOf(s).flatMap((k) => (k.kids ?? []).filter((g) => k.age - g.born >= age));

/** What a will says, by faith and by who is left: a partner, children, or the family further out. */
function willText(s) {
  const wed = Boolean(mate(s)?.married);
  const kids = kidsOf(s).length > 0;
  const heirs = kids ? 'Urusan anak-anak nanti mudah.' : wed ? 'Pasangan anda tidak akan ditinggalkan dalam kesusahan.' : 'Harta anda tidak akan tersangkut tanpa waris yang jelas.';
  if (s.eth !== 'melayu') return `Wasiat ditandatangani di hadapan peguam. ${heirs}`;
  const hibah = wed ? 'Hibah untuk pasangan' : kids ? 'Hibah untuk anak-anak' : 'Hibah untuk saudara terdekat';
  return `${hibah}, wasiat sepertiga untuk amal, selebihnya ikut faraid. ${heirs}`;
}
const oldParent = (s) => s.family.some((p) => (p.id === 'bapa' || p.id === 'ibu') && p.alive && p.age >= 70);
const atUni = (s) => s.edu.stage === 'universiti' && !s.edu.pra;
const hasJob = (s) => Boolean(s.job);

// The stages of a Malaysian life, with the habits they leave behind (h.habit: sugar, lung, debt,
// fitness, saving; see HABITS in data.js): UASA at 12 (no more UPSR), pocket money and the
// canteen's canned drinks, a uniformed unit, the Form 4 stream, SPM night classes, the JPJ test,
// cigarettes at the mamak, teh tarik kaw, MDS orientation, industrial training and the final
// year project, the first car and the first house (on a loan, LPPSA for a civil servant), the
// taska fees, a child's SPM tuition, ageing parents (the sandwich years), umrah and haji, the
// surau or the community hall, the kebun, grandchildren, stories for them, and the wasiat.
const STAGES = [
  {
    id: 'uasa', sure: true, min: 11, max: 12, when: (s) => s.edu.stage === 'rendah',
    title: 'Pentaksiran akhir Tahun 6 (UASA)',
    text: 'UPSR sudah tiada, tapi UASA dan pentaksiran bilik darjah (PBD) tetap menentukan laporan anda untuk ke sekolah menengah.',
    choices: [
      { label: 'Ulang kaji bersungguh-sungguh', do: (h) => { h.stat('smarts', 4); h.stat('happy', -2); return 'Laporan PBD anda cemerlang. Cikgu cadangkan anda mohon MRSM.'; } },
      { label: 'Main sepanjang petang', do: (h) => { h.stat('happy', 4); h.stat('smarts', -2); h.habit('fitness', 3); return 'Zaman kanak-kanak hanya sekali. Keputusan sederhana pun tak apa.'; } },
      { label: 'Belajar sambil main kuiz dalam talian', do: (h) => { h.stat('smarts', 2); h.stat('happy', 2); return 'Kuiz demi kuiz, markah demi markah. Belajar rupanya boleh seronok.'; } },
    ],
  },
  {
    id: 'duit-belanja', parents: 'ibu', min: 13, max: 15, when: (s) => s.edu.stage === 'menengah',
    title: 'Duit belanja RM4 sehari',
    text: 'Mak bagi RM4 sehari. Di koperasi sekolah, air tin berkarbonat sejuk berbaris memanggil setiap waktu rehat.',
    choices: [
      { label: 'Air tin setiap rehat', do: (h) => { h.habit('sugar', 14); h.stat('happy', 3); return 'Sejuk dan manis. Setahun, beratus-ratus tin.'; } },
      { label: 'Bawa botol air kosong, simpan baki', do: (h) => { h.habit('saving', 8); h.habit('sugar', -5); h.money(200); h.stat('health', 1); return 'Setahun, tabung bertambah *RM200*. Mak tak percaya.'; } },
      { label: 'Kongsi makan dengan kawan', do: (h) => { h.stat('happy', 3); h.karma(2); return 'Nasi lemak sebungkus, dua sudu. Persahabatan paling manis tanpa gula.'; } },
    ],
  },
  {
    id: 'unit-beruniform', sure: true, min: 13, max: 14, when: (s) => s.edu.stage === 'menengah',
    title: 'Unit beruniform',
    text: 'Setiap pelajar Tingkatan 1 mesti sertai satu unit beruniform dan satu kelab.',
    choices: [
      { label: 'Kadet Polis atau KRS', do: (h) => { h.path('sukan', 6); h.habit('fitness', 14); h.stat('health', 3); h.stat('happy', -1); return 'Kawad kaki setiap Rabu di tengah panas. Badan makin tegap.'; } },
      { label: 'Pancaragam sekolah', do: (h) => { h.path('seni', 8); h.habit('fitness', 7); h.stat('happy', 4); return 'Anda bermain dram di perbarisan Hari Kebangsaan. Bangga!'; } },
      { label: 'Kelab buku dan debat', do: (h) => { h.path('pimpin', 8); h.path('tulis', 6); h.stat('smarts', 4); return 'Hujah anda makin tajam. Kawad? Cukuplah sekali-sekala.'; } },
    ],
  },
  {
    id: 'aliran-tingkatan-4', sure: true, min: 15, max: 16, when: (s) => s.edu.stage === 'menengah' && !s.edu.stream,
    title: 'Aliran Tingkatan 4',
    text: 'Borang pemilihan aliran di atas meja. Pilihan ini menentukan subjek SPM anda.',
    choices: [
      { label: 'Sains Tulen', do: (h, s) => { h.path('rawat', 6); h.path('cipta', 6); h.stream('sains'); if (s.stats.smarts < 55) { h.stat('happy', -6); return 'Fizik dan Matematik Tambahan rupanya sangat mencabar. Anda kena kerja lebih keras.'; } h.stat('smarts', 2); return 'Fizik, Kimia, Biologi, Matematik Tambahan. Laluan ke kejuruteraan dan perubatan.'; } },
      { label: 'Perakaunan', do: (h) => { h.path('niaga', 6); h.stat('smarts', 3); h.stream('akaun'); h.habit('saving', 4); return 'Prinsip Perakaunan, Ekonomi dan Perniagaan. Anda mula faham kira-kira duit.'; } },
      { label: 'Sastera', do: (h) => { h.path('tulis', 8); h.stream('sastera'); h.stat('happy', 3); return 'Geografi, Kesusasteraan dan Seni. Dunia terasa lebih luas.'; } },
    ],
  },
  {
    id: 'kelas-malam-spm', min: 16, max: 16, when: (s) => s.edu.stage === 'menengah',
    title: 'Kelas tambahan malam SPM',
    text: 'Sekolah adakan kelas tambahan malam dan majlis doa untuk calon SPM. Tuisyen swasta di bandar pula buka kelas intensif.',
    choices: [
      { label: 'Hadir kelas malam sekolah', do: (h) => { h.stat('smarts', 5); h.stat('health', -2); return 'Pulang pukul sepuluh malam setiap hari. Penat, tapi topik makin jelas.'; } },
      { label: 'Tuisyen intensif (RM800)', do: (h) => { h.money(-800); h.stat('smarts', 6); return 'Cikgu tuisyen ada "tip soalan". Keyakinan bertambah.'; } },
      { label: 'Ulang kaji sendiri', do: (h) => { h.stat('smarts', 2); h.stat('happy', 2); return 'Ikut rentak sendiri, dengan muzik perlahan di telinga.'; } },
    ],
  },
  {
    id: 'lesen-jpj', min: 17, max: 30, when: (s) => !s.license,
    title: 'Lesen memandu',
    text: 'Kawan-kawan sudah ada lesen. Sekolah memandu tawarkan pakej kelas dan ujian JPJ: bukit, parkir sisi dan jalan raya.',
    choices: [
      // Under 18 the family pays (takeLicense, LICENSE_COST in life.js).
      {
        label: (s) => (s.age >= 18 ? 'Ambil kelas dan ujian (RM1,800)' : 'Ambil kelas dan ujian (keluarga bayar)'),
        do: (h) => {
          const r = h.license();
          h.stat('smarts', 2);
          if (r.ok) return '*Lulus!* Bukit tak terundur, parkir sisi kemas. Lesen memandu di tangan.';
          if (r.msg.startsWith('Perlu')) return 'Yuran sekolah memandu *RM1,800* belum mampu dibayar. Tangguh dulu.';
          return 'Kereta terundur di bukit. *Gagal*, cuba lagi lain kali.';
        },
      },
      { label: 'Tangguh dulu', do: (h) => { h.stat('happy', -1); h.habit('saving', 2); return 'Naik bas dan tumpang kawan pun boleh.'; } },
      { label: 'Berlatih dengan saudara dulu', do: (h) => { h.stat('smarts', 2); h.stat('happy', 2); return 'Belajar memandu di jalan kampung dengan saudara. Bila masuk kelas nanti, lebih yakin.'; } },
    ],
  },
  {
    id: 'rokok-mamak', min: 18, max: 45, when: (s) => !s.smoker,
    title: 'Sebatang di kedai mamak',
    text: 'Lepak di kedai mamak selepas kerja. Kawan hulur kotak rokok: "Sebatang je, hilang stres."',
    choices: [
      { label: 'Ambil sebatang', do: (h) => { h.habit('lung', 10); h.stat('happy', 2); if (h.chance(0.5)) { h.smoke(true); return 'Sebatang jadi sekotak sehari. Anda kini *perokok*.'; } return 'Batuk-batuk, dan anda tak ambil lagi selepas itu.'; } },
      { label: 'Tolak, pesan teh o ais limau', do: (h) => { h.stat('health', 2); h.karma(1); return 'Kawan ketawa, tapi paru-paru anda berterima kasih.'; } },
      { label: 'Balik awal, tidur cukup', do: (h) => { h.stat('health', 4); h.stat('happy', 1); return 'Stres hilang dengan tidur lapan jam. Percuma dan tidak berasap.'; } },
    ],
  },
  {
    id: 'berhenti-merokok', min: 20, max: 85, when: (s) => s.smoker,
    title: 'Berhenti merokok?',
    text: 'Batuk pagi makin teruk. Klinik kesihatan ada program berhenti merokok percuma.',
    choices: [
      { label: 'Sertai program berhenti merokok', do: (h) => { if (h.chance(0.6)) { h.smoke(false); h.stat('health', 5); h.stat('happy', -3); return 'Tiga bulan paling susah. Kini anda *bebas rokok*, dan nafas lebih panjang.'; } h.stat('happy', -2); return 'Dua minggu bertahan, kemudian kalah semula. Cuba lagi lain kali.'; } },
      { label: 'Nanti-nantilah', do: (h) => { h.stat('health', -3); h.habit('lung', 4); return 'Sekotak sehari, seperti biasa.'; } },
      { label: 'Tukar ke vape', do: (h) => { h.money(-300); h.habit('lung', 2); h.stat('happy', 2); return 'Bau rokok hilang, tapi doktor kata vape bukan jalan keluar.'; } },
    ],
  },
  {
    id: 'teh-tarik-kaw', min: 18, max: 45,
    title: 'Teh tarik kaw gelas besar',
    text: 'Setiap pagi dan petang, teh tarik kaw gelas besar di kedai mamak. Pekat, manis, berbuih.',
    choices: [
      { label: 'Teruskan, itu nikmat hidup', do: (h) => { h.habit('sugar', 12); h.stat('happy', 3); return 'Dua gelas sehari, tujuh hari seminggu.'; } },
      { label: 'Tukar ke teh o kosong', do: (h) => { h.habit('sugar', -8); h.stat('happy', -1); return 'Pahit sedikit, tapi lama-lama terbiasa.'; } },
      { label: 'Kurang manis, gelas kecil', do: (h) => { h.habit('sugar', -3); h.stat('happy', 3); return 'Teh tarik kurang manis masih sedap. Kompromi yang bijak.'; } },
    ],
  },
  {
    id: 'mds', min: 17, max: 25, when: (s) => atUni(s) && s.edu.uitm && s.edu.year <= 1,
    title: 'Minggu Destini Siswa',
    text: 'Minggu pertama di kampus UiTM: Minggu Destini Siswa (MDS). Bangun subuh, berbaris, sorakan fakulti.',
    choices: [
      { label: 'Sertai dengan semangat', do: (h) => { h.habit('fitness', 4); h.stat('happy', 5); return 'Suara serak menjerit sorakan. Anda dapat ramai kawan baharu.'; } },
      { label: 'Senyap di belakang', do: (h) => { h.stat('happy', -2); return 'Penat dan rindu rumah. Tapi seminggu itu berlalu juga.'; } },
      { label: 'Jadi fasilitator pelajar', do: (h) => { h.stat('smarts', 3); h.stat('happy', 4); h.stat('looks', 1); h.karma(2); return 'Pensyarah kenal nama anda sejak minggu pertama.'; } },
    ],
  },
  {
    id: 'latihan-industri', min: 19, max: 30, when: (s) => atUni(s) && s.edu.year === s.edu.years - 1,
    title: 'Latihan industri',
    text: 'Semester akhir: latihan industri enam bulan. Dua tawaran di atas meja.',
    choices: [
      { label: 'Syarikat besar di KL, tanpa elaun', do: (h) => { h.money(-1500); h.stat('smarts', 5); return 'Sewa bilik dan tambang LRT sendiri, tapi pengalaman dan nama syarikat itu berharga.'; } },
      { label: 'Syarikat kecil dekat rumah, elaun RM800', do: (h) => { h.money(4800); h.stat('smarts', 2); h.habit('saving', 4); return 'Elaun cukup untuk simpan sedikit. Bos baik, kerja tak terlalu mencabar.'; } },
      { label: 'Agensi kerajaan, elaun RM500', do: (h) => { h.money(3000); h.stat('smarts', 3); h.stat('happy', 2); return 'Enam bulan di jabatan kerajaan. Elaun kecil, tapi anda faham cara sektor awam bekerja.'; } },
    ],
  },
  {
    id: 'projek-tahun-akhir', min: 19, max: 30, when: (s) => atUni(s) && s.edu.year >= 2 && s.edu.year >= s.edu.years - 1,
    title: 'Projek Tahun Akhir',
    text: 'Penyelia FYP mahu draf pertama minggu depan. Data belum dikumpul langsung.',
    choices: [
      { label: 'Siapkan sedikit setiap hari', do: (h) => { h.stat('smarts', 4); h.stat('happy', -2); return 'Perlahan tapi pasti. Pembentangan anda dipuji panel.'; } },
      { label: 'Kerja saat akhir', do: (h) => { if (h.chance(0.5)) { h.stat('happy', 3); return 'Tiga malam tak tidur, siap juga. Lulus, nyaris-nyaris.'; } h.stat('health', -4); h.stat('smarts', -2); return 'Panel minta pembetulan besar. Seminggu berjaga malam.'; } },
      { label: 'Minta bantuan senior', do: (h) => { h.stat('smarts', 3); h.stat('happy', 2); return 'Senior berkongsi cara analisis data. Draf pertama siap tepat pada masanya.'; } },
    ],
  },
  {
    id: 'kereta-pertama', min: 21, max: 40, when: (s) => s.license && hasJob(s) && !s.owned.vehicles.length,
    title: 'Kereta pertama',
    text: 'Gaji sudah masuk beberapa bulan. Jurujual kereta tawarkan pinjaman mudah, deposit 10% sahaja.',
    choices: [
      { label: 'Kereta kecil terpakai', do: (h) => { const r = h.loanBuy('vehicle', 'kecil'); h.stat('happy', r.ok ? 4 : -2); return r.ok ? 'Kecil, jimat minyak, ansuran ringan. Pilihan bijak.' : `${r.msg} Anda terus naik bas.`; } },
      { label: 'Hatchback baharu', do: (h) => { const r = h.loanBuy('vehicle', 'hatch'); h.stat('happy', r.ok ? 6 : -2); return r.ok ? 'Bau kereta baharu! Ansuran sederhana, gaya pun ada.' : `${r.msg} Anda terus naik bas.`; } },
      { label: 'Sedan sport idaman', do: (h) => { const r = h.loanBuy('vehicle', 'sedan'); h.stat('happy', r.ok ? 8 : -2); return r.ok ? 'Kereta idaman di garaj. Ansuran sembilan tahun pula menanti setiap bulan.' : `${r.msg} Mimpi itu terpaksa disimpan.`; } },
      { label: 'Naik pengangkutan awam', do: (h) => { h.stat('health', 2); h.habit('saving', 6); h.habit('fitness', 3); return 'LRT, bas dan berjalan kaki. Duit kereta masuk simpanan.'; } },
    ],
  },
  {
    id: 'rumah-pertama', min: 26, max: 50, when: (s) => hasJob(s) && !s.owned.homes.length,
    title: 'Rumah pertama',
    text: 'Sewa naik setiap tahun. Ejen hartanah tunjuk rumah dengan pinjaman 90%. Penjawat awam layak pinjaman LPPSA.',
    choices: [
      { label: 'Pangsapuri projek baharu', do: (h) => { const r = h.loanBuy('home', 'apt'); h.stat('happy', r.ok ? 8 : -2); return r.ok ? 'Kunci pangsapuri baharu di tangan! Rumah sendiri, walau kecil.' : `${r.msg} Anda terus menyewa.`; } },
      { label: 'Rumah teres subsale', do: (h) => { const r = h.loanBuy('home', 'teres'); h.stat('happy', r.ok ? 8 : -2); return r.ok ? 'Rumah teres lama, tapi halaman luas dan jiran baik.' : `${r.msg} Anda terus menyewa.`; } },
      { label: 'Rumah flat, lebih murah', do: (h) => { const r = h.loanBuy('home', 'flat'); return r.ok ? 'Tingkat empat, tiada lif. Tapi ansuran sangat ringan.' : `${r.msg} Anda terus menyewa.`; } },
      { label: 'Terus menyewa dan menyimpan', do: (h) => { h.stat('smarts', 1); h.stat('happy', -1); h.habit('saving', 4); return 'Belum masa lagi. Simpanan dulu.'; } },
    ],
  },
  {
    id: 'yuran-taska', min: 22, max: 55, when: (s) => kidsOf(s).some((k) => k.age >= 1 && k.age <= 4),
    title: 'Siapa jaga si kecil?',
    text: (s) => `${mate(s)?.married ? 'Anda dan pasangan sama-sama sibuk.' : 'Anda membesarkan si kecil seorang diri.'} Si kecil perlu dijaga waktu siang.`,
    choices: [
      { label: 'Taska swasta (RM9,000 setahun)', do: (h) => { h.money(-9000); h.stat('happy', 3); return 'Taska berhawa dingin dengan kamera litar tertutup. Tenang hati, berat poket.'; } },
      { label: 'TASKA KEMAS (RM1,200 setahun)', do: (h) => { h.stat('happy', 2); h.money(-1200); h.habit('saving', 3); return 'Cikgu-cikgu penyayang, yuran mampu milik.'; } },
      { label: 'Hantar ke rumah nenek', do: (h, s) => { if (s.family.some((p) => (p.id === 'bapa' || p.id === 'ibu') && p.alive)) { h.stat('happy', 2); h.karma(1); return 'Nenek gembira bukan main. Cucu pulang dengan perut kenyang.'; } h.money(-9000); return 'Nenek sudah tiada. Akhirnya, taska swasta juga.'; } },
    ],
  },
  {
    id: 'tuisyen-anak-spm', min: 35, max: 70, when: (s) => kidsOf(s).some((k) => k.age === 16 || k.age === 17),
    title: 'Anak calon SPM',
    text: 'Anak anda akan menduduki SPM. Pusat tuisyen terkenal buka kelas intensif.',
    choices: [
      { label: 'Daftar tuisyen (RM4,000)', do: (h, s) => { h.stat('happy', 2); h.money(-4000); for (const k of kidsOf(s)) if (k.age >= 16 && k.age <= 17) k.bond = Math.min(100, k.bond + 5); return 'Anak berterima kasih dan belajar bersungguh-sungguh.'; } },
      { label: 'Ajar sendiri setiap malam', do: (h, s) => { h.stat('happy', -2); h.stat('smarts', 2); for (const k of kidsOf(s)) if (k.age >= 16 && k.age <= 17) k.bond = Math.min(100, k.bond + 8); return 'Matematik Tambahan rupanya sudah lupa. Tapi masa bersama itu berharga.'; } },
      { label: 'Tuisyen dalam talian (RM600)', do: (h) => { h.money(-600); h.stat('happy', 2); h.stat('smarts', 1); return 'Kelas dalam talian murah dan fleksibel. Anak anda belajar mengikut rentaknya.'; } },
    ],
  },
  {
    id: 'mak-ayah-uzur', parents: 'any', min: 35, max: 70, when: oldParent,
    title: 'Mak ayah semakin uzur',
    text: (s) => `Mak ayah semakin uzur dan selalu keluar masuk hospital. ${kidsOf(s).some((k) => k.age < 18) ? 'Anak-anak anda sendiri pun masih perlukan perhatian.' : s.job ? 'Anda pula masih perlu bekerja.' : 'Anda sendiri pun semakin berusia.'}`,
    choices: [
      { label: 'Bawa tinggal bersama', do: (h) => { h.money(-3000); h.stat('happy', -4); h.karma(8); return 'Rumah sesak, jadual padat, tapi mak ayah dekat di mata. Itulah generasi sandwic.'; } },
      { label: 'Upah penjaga (RM18,000 setahun)', do: (h) => { h.stat('happy', -2); h.money(-18000); h.karma(3); return 'Penjaga yang baik, tapi mereka selalu tanya bila anda nak datang.'; } },
      {
        label: (s) => (hasSibling(s) ? 'Bergilir dengan adik-beradik' : s.job ? 'Jaga sendiri sambil bekerja' : 'Jaga sendiri'),
        do: (h, s) => {
          if (!hasSibling(s)) { h.stat('happy', -5); h.stat('health', -3); h.karma(6); return `Tiada adik-beradik untuk berkongsi beban. ${s.job ? 'Siang bekerja, malam di hospital.' : 'Siang dan malam di hospital.'} Penat, tapi tiada sesal.`; }
          h.karma(4); h.stat('happy', -1); return 'Jadual giliran dalam kumpulan sembang keluarga. Ada yang rajin, ada yang sibuk.';
        },
      },
    ],
  },
  {
    id: 'umrah-haji', min: 35, max: 80, when: (s) => s.eth === 'melayu',
    title: 'Ke Tanah Suci',
    text: 'Tabung Haji hantar surat: giliran haji anda hampir tiba. Agensi umrah pula ada pakej istimewa.',
    choices: [
      { label: 'Tunaikan haji (RM45,000)', do: (h, s) => { if (s.money < 45000) { h.stat('happy', -3); return 'Simpanan belum cukup. Giliran ditangguhkan. Mulakan simpanan Tabung Haji lebih awal.'; } h.money(-45000); h.stat('happy', 15); h.karma(8); return 'Empat puluh hari di Tanah Suci. Anda pulang sebagai *haji*, hati tenang.'; } },
      { label: 'Tunaikan umrah (RM9,000)', do: (h) => { h.money(-9000); h.stat('happy', 10); h.karma(4); return 'Dua minggu di Makkah dan Madinah. Pengalaman yang mengubah hati.'; } },
      { label: 'Simpan dulu di Tabung Haji', do: (h) => { h.stat('smarts', 1); h.habit('saving', 6); return 'Sedikit demi sedikit, lama-lama jadi bukit.'; } },
    ],
  },
  {
    id: 'percutian-keluarga', min: 35, max: 75, when: (s) => s.eth !== 'melayu' && kidsOf(s).length > 0,
    title: 'Percutian keluarga',
    text: 'Anak-anak semakin besar. Mereka mahu bercuti sekeluarga ke luar negara sebelum masing-masing sibuk.',
    choices: [
      { label: 'Bercuti ke luar negara (RM12,000)', do: (h, s) => { h.money(-12000); h.stat('happy', 12); for (const k of kidsOf(s)) k.bond = Math.min(100, k.bond + 6); return 'Gambar keluarga di menara terkenal itu jadi gambar paling disayangi.'; } },
      { label: 'Bercuti di tanah tinggi (RM2,000)', do: (h, s) => { h.money(-2000); h.stat('happy', 6); for (const k of kidsOf(s)) k.bond = Math.min(100, k.bond + 3); return 'Strawberi, kabus dan permainan papan di chalet. Sederhana tapi seronok.'; } },
      { label: 'Berkelah di pantai berdekatan (RM200)', do: (h) => { h.money(-200); h.stat('happy', 6); h.stat('health', 2); return 'Pantai yang sama sejak dulu. Ketawa tetap sama mahalnya.'; } },
    ],
  },
  {
    id: 'aktiviti-komuniti', min: 55, max: 90, when: (s) => s.retired,
    title: 'Aktiviti komuniti',
    text: 'Selepas bersara, jawatankuasa komuniti kejiranan mengajak anda membantu.',
    choices: [
      { label: 'Aktif dalam jawatankuasa', do: (h, s) => { h.stat('happy', 6); h.karma(4); h.habit('fitness', 3); return s.eth === 'melayu' ? 'Anda bantu urus kuliah dan gotong-royong di surau. Hidup rasa bermakna.' : 'Anda bantu urus aktiviti di rumah ibadat dan dewan komuniti. Hidup rasa bermakna.'; } },
      { label: 'Lebih suka di rumah', do: (h) => { h.stat('happy', -1); return 'Televisyen dan surat khabar menemani hari-hari anda.'; } },
      { label: 'Ajar kelas tuisyen percuma', do: (h) => { h.karma(8); h.stat('happy', 5); h.stat('smarts', 2); return 'Setiap petang, dewan komuniti penuh dengan murid. Ilmu dikongsi, hati pun puas.'; } },
    ],
  },
  {
    id: 'berkebun', min: 50, max: 90,
    title: 'Berkebun di halaman',
    text: 'Halaman rumah kosong. Jiran sebelah tawarkan anak benih cili, serai dan pisang.',
    choices: [
      { label: 'Mula berkebun', do: (h) => { h.habit('fitness', 5); h.stat('happy', 5); h.money(300); return 'Cili berbuah lebat. Jiran-jiran dapat sebungkus seorang.'; } },
      { label: 'Biar rumput tumbuh', do: (h) => { h.stat('happy', -1); return 'Halaman makin semak. Sekali-sekala, upah orang potong rumput.'; } },
      { label: 'Tanam pokok bunga', do: (h) => { h.stat('happy', 6); h.stat('health', 2); return 'Halaman berwarna-warni. Jiran-jiran berhenti untuk bergambar.'; } },
    ],
  },
  {
    id: 'jaga-cucu', min: 50, max: 90, when: (s) => cucuOf(s).length > 0,
    title: 'Cucu datang hujung minggu',
    text: (s) => (cucuOf(s).length > 1 ? 'Anak hantar cucu-cucu setiap hujung minggu. Rumah riuh semula.' : 'Anak hantar cucu setiap hujung minggu. Rumah riuh semula.'),
    choices: [
      { label: 'Layan sepenuh hati', do: (h) => { h.stat('happy', 8); h.stat('health', -2); h.habit('fitness', 2); return 'Kejar-kejar di halaman, cerita sebelum tidur. Penat yang paling manis.'; } },
      { label: 'Minta hantar ke taska', do: (h) => { h.stat('happy', 1); return 'Badan dah tak larat. Anak faham, walau sedikit kecewa.'; } },
      { label: 'Bawa mereka ke taman permainan', do: (h) => { h.habit('fitness', 3); h.stat('health', 3); h.stat('happy', 6); return 'Berlari mengejar cucu di taman. Penat, tapi hati muda kembali.'; } },
    ],
  },
  {
    id: 'kisah-zaman-muda', min: 75, max: 100, when: (s) => cucuOf(s, 5).length > 1, // grandchildren old enough to listen
    title: 'Cucu minta cerita',
    text: 'Cucu-cucu duduk mengelilingi anda: "Tok, ceritalah zaman muda dulu!"',
    choices: [
      { label: 'Cerita zaman kampus', do: (h) => { h.stat('happy', 6); return 'Kisah beratur di kafe, berjaga malam dan konvokesyen. Cucu ketawa terbahak-bahak.'; } },
      { label: 'Cerita Malaysia era 2020-an', do: (h) => { h.stat('happy', 6); h.stat('smarts', 1); return 'PKP, kelas dalam talian dan telefon pintar pertama. Bagi mereka, semua itu macam sejarah purba.'; } },
      { label: 'Cerita kisah cinta pertama', do: (h) => { h.stat('happy', 8); return 'Cucu-cucu menjerit malu dan ketawa. Kisah itu akan diceritakan semula di majlis mereka nanti.'; } },
    ],
  },
  {
    id: 'wasiat', min: 55, max: 100, when: (s) => !s.will,
    title: 'Merancang harta pusaka',
    text: (s) => `Kawan sebaya meninggal dunia, dan harta pusakanya tersangkut bertahun-tahun di mahkamah. ${kidsOf(s).length ? 'Anak-anak mula bertanya tentang wasiat.' : 'Anda mula terfikir: tanpa anak, siapa yang akan mewarisi harta anda?'}`,
    choices: [
      { label: 'Buat wasiat dan hibah (RM2,000)', do: (h, s) => { h.money(-2000); h.will(); h.stat('happy', 3); return willText(s); } },
      { label: 'Nanti dulu', do: (h, s) => { h.stat('happy', -1); return s.eth === 'melayu' ? 'Biarlah faraid tentukan nanti. Tapi tanpa dokumen, harta boleh tersangkut lama.' : 'Belum masa lagi, fikir anda.'; } },
      { label: 'Bincang dengan keluarga dulu', do: (h) => { h.stat('smarts', 2); h.stat('happy', 3); h.karma(2); return 'Semua duduk semeja dan berbincang. Tiada rahsia, tiada salah faham nanti.'; } },
    ],
  },
  {
    id: 'kudrat-lemah', min: 86, max: 100,
    title: 'Kudrat semakin lemah',
    text: 'Berjalan ke bilik air pun perlukan bantuan. Anda perlukan penjagaan setiap hari.',
    choices: [
      { label: (s) => (kidsOf(s).length ? 'Tinggal dengan anak' : 'Minta saudara-mara jaga'), do: (h, s) => { h.stat('happy', -2); if (!kidsOf(s).length) { h.money(-24000); return 'Saudara-mara sibuk dengan keluarga sendiri. Anda masuk pusat jagaan warga emas.'; } h.stat('happy', 5); return cucuOf(s).length ? 'Bilik di tingkat bawah rumah anak. Cucu-cucu datang menjenguk setiap hari.' : 'Bilik di tingkat bawah rumah anak. Setiap pagi ada suara yang menyapa.'; } },
      { label: 'Pusat jagaan warga emas (RM24,000 setahun)', do: (h) => { h.money(-24000); h.stat('happy', -3); h.stat('health', 4); return 'Jururawat terlatih dan kawan sebaya. Tapi rindu rumah tetap ada.'; } },
      { label: 'Tinggal dengan saudara', do: (h) => { h.money(-6000); h.stat('happy', 3); h.stat('health', 2); return 'Bilik kecil di rumah saudara, tapi setiap pagi ada suara yang menyapa.'; } },
    ],
  },
];

// Money trouble: Bank Negara's debt management agency (AKPK) offers a plan, and a loan shark
// (Ah Long) offers easy cash. What follows each is in kesan.js (akpk-bayar, ah-long).
const broke = (s) => s.money < 0 && !s.bankrupt;
const HUTANG = [
  {
    id: 'akpk', min: 18, max: 85, when: (s) => (s.money < -5000 || s.blacklist) && !s.akpk && !s.bankrupt,
    title: 'Kaunseling AKPK',
    text: 'Seorang kawan cadangkan Agensi Kaunseling dan Pengurusan Kredit (AKPK) di bawah Bank Negara. Kaunselor boleh susun semula hutang anda menjadi satu pelan bayaran bulanan.',
    choices: [
      { label: 'Sertai pelan AKPK', do: (h) => { const r = h.akpk(); h.stat('happy', 4); return `Kaunselor susun pelan bayaran. ${r.msg}. Tiada pinjaman baharu sehingga tamat, tetapi hidup lebih teratur.`; } },
      { label: 'Uruskan sendiri', do: (h) => { h.stat('happy', -1); return 'Anda yakin boleh selesaikan sendiri. Bil-bil terus bertimbun di atas meja.'; } },
      { label: 'Minta penstrukturan di bank', do: (h) => { h.habit('debt', -2); h.stat('smarts', 2); h.stat('happy', 1); return 'Bank tawarkan penstrukturan semula pinjaman. Ansuran lebih kecil, tapi tempohnya lebih panjang.'; } },
    ],
  },
  {
    id: 'ah-long', min: 18, max: 75, weight: 0.5, when: (s) => broke(s) && !s.along,
    title: 'Pinjaman segera, tanpa dokumen',
    text: 'Kad kecil terselit di cermin kereta: "PINJAMAN WANG SEGERA. Tiada CTOS, tiada dokumen. Lulus dalam 1 jam." Akaun bank anda sudah lama merah.',
    choices: [
      { label: 'Pinjam RM5,000', do: (h) => { h.borrowAlong(5000); h.stat('happy', 3); return 'Wang tunai di tangan dalam sejam. Lelaki bertatu itu senyum: "Setahun, bayar balik *RM10,000*."'; } },
      { label: 'Pinjam RM20,000', do: (h) => { h.borrowAlong(20000); h.stat('happy', 5); return 'Sampul tebal berisi RM20,000. Mereka ambil gambar IC dan rumah anda: "Setahun, *RM40,000*. Jangan lari."'; } },
      { label: 'Buang kad itu', do: (h) => { h.stat('smarts', 2); h.karma(2); return 'Anda tahu cerita Ah Long. Lebih baik ikat perut.'; } },
    ],
  },
];

// Crises, one set for each stage of life: what Malaysian families go through, old and new.
// The first years: an HFMD outbreak that shuts the taska, a febrile fit at midnight, measles
// back where children went unvaccinated. Childhood: the monsoon flood and the evacuation
// centre (PPS), a stranger at the school gate, a factory closing on the family's income. The
// teens: bullying in the asrama, weeks of feeling empty (Talian Kasih 15999), a vape pod laced
// with synthetic drugs. Young adults: a job abroad that is a scam compound, a degree with no
// job (gig work meanwhile), city rents, unpaid overtime. Adults: a layoff (AI and factories
// moving away; PERKESO's SIP), the cost of living (tariffs, the wider SST, buy-now-pay-later),
// a relative's voice cloned by AI. The middle years: chest pain on the stairs, the KWSP
// Akaun Fleksibel, land left undivided after the parents die. Old age: a stroke (the golden
// hour), a festival without the children, a partner who needs care.
// An employee with a boss: not a civil servant, a gig rider, one's own business, nor a future's
// post (takdir.js: an athlete, a minister, a singer, a syndicate), whose year is its own.
const employed = (s) => {
  const j = s.job && JOBS.find((x) => x.id === s.job.id);
  return Boolean(j) && !j.gov && !j.gig && !j.capital && !j.destiny;
};
/** Any post but a future's (a company's year-end bonus is not a minister's or a syndicate's). */
const ordinaryJob = (s) => Boolean(s.job) && !JOBS.find((x) => x.id === s.job.id)?.destiny;
const orphan = (s) => !s.family.some((p) => (p.id === 'ibu' || p.id === 'bapa') && p.alive);
const hasIll = (s, id) => (s.conditions ?? []).some((c) => c.id === id);
const FESTIVAL = { melayu: 'Pagi raya', cina: 'Malam Tahun Baharu Cina', india: 'Pagi Deepavali', borneo: 'Pagi Gawai' };
export const CRISIS = [
  // ---- the first years ----
  {
    id: 'hfmd', min: 1, max: 5,
    title: 'Wabak HFMD di taska',
    text: 'Ada ulser di mulut dan ruam di tapak tangan anda. Klinik sahkan *penyakit tangan, kaki dan mulut (HFMD)*. Taska ditutup seminggu kerana wabak.',
    choices: [
      { label: 'Berehat di rumah sampai sembuh', do: (h) => { h.stat('health', -3); h.stat('happy', -2); return 'Keluarga bergilir ambil cuti untuk menjaga anda. Seminggu makan bubur, kemudian sihat semula.'; } },
      { label: 'Hantar ke rumah nenek', do: (h) => { if (h.chance(0.4)) { h.stat('health', -6); h.karma(-2); return 'Nenek jaga anda, tapi sepupu pula berjangkit. Satu keluarga sibuk dua minggu.'; } h.stat('health', -3); h.stat('happy', 2); return 'Nenek jaga anda dengan penuh kasih sayang. Cepat sembuh.'; } },
      { label: 'Rawat dengan ubat tradisional', do: (h) => { h.stat('health', -6); h.stat('happy', -2); return 'Ulser makin pedih. Akhirnya keluarga bawa anda ke klinik juga.'; } },
    ],
  },
  {
    id: 'sawan-demam', min: 1, max: 5,
    title: 'Sawan ketika demam',
    text: 'Tengah malam, demam anda naik mendadak dan badan tiba-tiba kejang. Seisi rumah panik.',
    choices: [
      { label: 'Terus ke unit kecemasan', do: (h) => { h.stat('health', -3); return 'Doktor kata *sawan demam* biasa berlaku pada kanak-kanak dan tidak berbahaya jika cepat dirawat. Anda pulang pagi esoknya.'; } },
      { label: 'Sapu minyak, tunggu pagi', do: (h) => { if (h.chance(0.3)) { h.stat('health', -12); return 'Demam tak surut sampai pagi. Doktor menegur: kanak-kanak yang sawan mesti dibawa ke kecemasan segera.'; } h.stat('health', -5); return 'Demam surut menjelang subuh, tapi tiada siapa yang tidur malam itu.'; } },
      { label: 'Telefon 999 untuk ambulans', do: (h) => { h.stat('health', -2); h.stat('happy', -1); return 'Paramedik tiba dalam lima belas minit dan memantau anda ke hospital. Selamat.'; } },
    ],
  },
  {
    id: 'campak', min: 1, max: 6,
    title: 'Wabak campak di taman',
    text: 'Beberapa kanak-kanak di taman dijangkiti *campak*. Ada keluarga yang tidak memberi vaksin kerana percaya video di media sosial. Klinik Kesihatan buat kempen vaksin susulan.',
    choices: [
      { label: 'Pastikan vaksin MMR lengkap', do: (h) => { h.stat('health', 4); h.karma(2); return 'Jururawat semak buku rekod kesihatan dan beri dos susulan. Anda terlindung.'; } },
      { label: 'Percaya kata "pakar" media sosial', do: (h) => { h.stat('happy', -1); if (h.chance(0.35)) { h.stat('health', -18); h.stat('happy', -6); if (unlucky(h, 0.01, 'Komplikasi campak (radang paru-paru).')) return 'Anda dijangkiti campak. Demam tinggi dan ruam seluruh badan membawa kepada *radang paru-paru*.'; return 'Anda dijangkiti *campak*: demam tinggi, ruam seluruh badan, seminggu di wad.'; } h.karma(-3); return 'Kali ini anda terselamat. Doktor tetap menasihatkan vaksin.'; } },
      { label: 'Duduk di rumah sampai wabak reda', do: (h) => { h.stat('happy', -4); h.stat('health', 1); return 'Tiga minggu tak keluar rumah. Selamat, tapi bosan sangat.'; } },
    ],
  },
  // ---- childhood ----
  {
    id: 'banjir-pps', min: 5, max: 12,
    title: 'Banjir besar, berpindah ke PPS',
    text: 'Hujan monsun tak berhenti tiga hari. Air sungai melimpah dan keluarga anda dipindahkan ke *pusat pemindahan sementara* di dewan sekolah.',
    choices: [
      { label: 'Tolong sukarelawan agih makanan', do: (h) => { h.karma(6); h.stat('happy', 3); h.stat('health', -2); return 'Anda tolong edar bungkusan nasi dan air mineral. Pegawai JKM memuji anda.'; } },
      { label: 'Main dengan kanak-kanak lain', do: (h) => { h.stat('happy', 4); if (h.chance(0.3)) { h.stat('health', -6); return 'Seronok dapat kawan baharu, tapi anda *cirit-birit* kerana minum air yang tidak dimasak.'; } return 'Seronok dapat kawan baharu. Banjir terasa macam perkhemahan.'; } },
      { label: 'Risau memikirkan rumah', do: (h) => { h.stat('happy', -6); h.stat('smarts', -2); return 'Bila air surut, rumah penuh lumpur. Buku sekolah habis rosak.'; } },
    ],
  },
  {
    id: 'orang-asing', min: 6, max: 11,
    title: 'Orang asing di pintu pagar',
    text: 'Selepas sekolah, seorang lelaki yang tidak dikenali menghulur gula-gula dan ajak anda naik keretanya: "Keluarga suruh pak cik ambil."',
    choices: [
      { label: 'Lari ke pondok pengawal', do: (h) => { h.karma(2); h.stat('smarts', 3); h.stat('happy', -1); return 'Pengawal keselamatan menelefon polis. Lelaki itu rupanya dikehendaki kerana *cubaan menculik* kanak-kanak.'; } },
      { label: 'Tanya nama keluarga dulu', do: (h) => { h.stat('smarts', 1); if (h.chance(0.5)) return 'Dia tak dapat menjawab dan terus beredar. Anda bergegas masuk semula ke kawasan sekolah.'; h.stat('happy', -4); return 'Dia sebut nama yang betul, didengarnya daripada kawan anda tadi. Nasib baik cikgu bertugas ternampak dan menegur. Anda selamat.'; } },
      { label: 'Ikut sahaja', do: (h) => { h.stat('happy', -15); h.stat('health', -3); return 'Cikgu bertugas sempat menjerit dan lelaki itu memecut pergi. Anda menggigil sampai ke rumah.'; } },
    ],
  },
  {
    id: 'rezeki-keluarga', parents: 'any', min: 7, max: 15,
    title: 'Rezeki keluarga terjejas',
    text: 'Kilang tempat mak ayah bekerja ditutup dan pekerjanya diberhentikan. Belanja rumah perlu dikurangkan.',
    choices: [
      { label: 'Berhenti kelas tuisyen', do: (h) => { h.stat('smarts', -3); h.karma(3); h.stat('happy', -2); return 'Anda belajar sendiri dengan nota dan video percuma di internet.'; } },
      { label: 'Jual kuih di sekolah', do: (h) => { const rm = h.int(80, 200); h.money(rm); h.karma(3); h.stat('smarts', 1); return `Karipap yang dibungkus pagi-pagi laris di kelas. Anda bantu keluarga *RM ${rm}*.`; } },
      { label: 'Tetap minta kasut baharu', do: (h) => { h.stat('happy', 3); h.karma(-4); return 'Keluarga terpaksa berhutang untuk kasut baharu anda.'; } },
    ],
  },
  // ---- the teens ----
  {
    id: 'buli-asrama', min: 13, max: 17,
    title: 'Buli di asrama',
    text: 'Tengah malam di asrama, anda nampak sekumpulan pelajar senior memukul seorang pelajar junior di bilik air. Mereka memberi amaran: "Siapa cakap, dia yang kena."',
    choices: [
      { label: 'Laporkan kepada warden', do: (h) => { h.karma(10); if (h.chance(0.4)) { h.stat('health', -6); h.stat('happy', -4); return 'Pembuli dikenakan tindakan disiplin dan kes dilaporkan kepada polis. Beberapa senior memulaukan anda, tapi junior itu selamat.'; } h.stat('happy', 4); return 'Pembuli digantung sekolah. Junior itu datang mengucapkan terima kasih.'; } },
      { label: 'Rakam video sebagai bukti', do: (h) => { h.stat('smarts', 2); if (h.chance(0.5)) { h.karma(6); return 'Video itu jadi bukti di balai polis. Pihak sekolah tak boleh lagi menutup kes ini.'; } h.karma(-2); h.stat('happy', -4); return 'Video itu tersebar tanpa izin dan *tular*. Mangsa makin malu untuk ke sekolah.'; } },
      { label: 'Diam, jangan masuk campur', do: (h) => { h.karma(-8); h.stat('happy', -6); return 'Malam itu anda tak boleh tidur. Esoknya, junior itu dihantar ke hospital.'; } },
    ],
  },
  {
    id: 'kemurungan', min: 14, max: 19,
    title: 'Rasa kosong berminggu-minggu',
    text: 'Sudah berminggu-minggu anda rasa kosong. Susah tidur, tak lalu makan, dan hilang minat pada semua benda.',
    choices: [
      { label: 'Jumpa kaunselor', do: (h) => { h.stat('happy', 8); h.stat('health', 3); return 'Kaunselor mendengar tanpa menghakimi dan merujuk anda ke klinik. Perlahan-lahan, hari terasa lebih ringan.'; } },
      { label: 'Hubungi talian sokongan', do: (h) => { h.stat('happy', 6); return 'Suara di hujung talian *Talian Kasih 15999* menemani anda sampai tenang. Anda tahu anda tidak keseorangan.'; } },
      { label: 'Pendam sendiri', do: (h) => { h.stat('happy', -10); h.stat('health', -4); h.stat('smarts', -3); return 'Anda senyum di depan semua orang, tapi markah merosot dan badan makin lemah.'; } },
    ],
  },
  {
    id: 'pod-dadah', min: 15, max: 19,
    title: 'Pod vape "istimewa"',
    text: 'Di parti hari jadi kawan, seseorang menghulur pod vape: "Ni perisa special, ada campuran. Sedut sikit, terus khayal!"',
    choices: [
      { label: 'Tolak dan balik awal', do: (h) => { h.karma(3); h.stat('happy', -1); return 'Kawan-kawan mengejek anda "skema". Esoknya, dua orang dikejarkan ke hospital.'; } },
      { label: 'Cuba sedikit', do: (h) => { h.habit('lung', 8); h.stat('health', -12); if (h.chance(0.3)) h.record(); if (unlucky(h, 0.02, 'Keracunan dadah sintetik dalam pod vape.')) return 'Kepala berpusing, jantung berdegup kencang dan anda rebah. Pod itu mengandungi *dadah sintetik*.'; return 'Kepala berpusing dan jantung berdegup kencang. Anda tersedar di *unit kecemasan*. Pod itu mengandungi dadah sintetik.'; } },
      { label: 'Laporkan kepada polis', do: (h) => { h.karma(6); h.stat('happy', -3); return 'Polis merampas pod-pod itu. Nama anda dirahsiakan.'; } },
    ],
  },
  // ---- young adults ----
  {
    id: 'kerja-luar-negara', min: 18, max: 35, weight: 0.5,
    title: 'Tawaran kerja di luar negara',
    text: 'Iklan di media sosial: kerja khidmat pelanggan di sebuah negara Asia Tenggara, gaji *RM8,000* sebulan, tiket kapal terbang dan penginapan ditanggung. Tiada pengalaman diperlukan.',
    choices: [
      { label: 'Semak dengan Jabatan Tenaga Kerja', do: (h) => { h.stat('smarts', 4); return 'Agensi itu tidak berdaftar. Ia sindiket *penipuan pekerjaan* yang memaksa mangsa menipu orang lain dalam talian.'; } },
      { label: 'Terima dan terbang', do: (h) => { h.loseJob(); h.money(-3000); h.stat('health', -20); h.stat('happy', -25); if (unlucky(h, 0.02, 'Dipukul di kem sindiket penipuan di luar negara.')) return 'Pasport dirampas sebaik tiba. Anda dikurung di kem sindiket dan dipukul kerana gagal mencapai sasaran.'; return 'Pasport dirampas sebaik tiba. Berbulan-bulan anda dikurung dan dipaksa menipu orang dalam talian, sehingga diselamatkan melalui *Kedutaan Malaysia*.'; } },
      { label: 'Laporkan iklan itu kepada polis', do: (h) => { h.karma(5); h.stat('smarts', 3); return 'Polis memasukkan iklan itu dalam senarai amaran. Mungkin seseorang terselamat.'; } },
    ],
  },
  {
    id: 'graduan-gig', min: 21, max: 30, when: (s) => s.edu.degree && s.edu.stage === 'tamat' && !s.job,
    title: 'Ijazah di tangan, kerja tiada',
    text: 'Setahun selepas konvokesyen, beratus permohonan kerja tidak berjawab. Ramai rakan sekursus kini menjadi penghantar makanan.',
    choices: [
      { label: 'Jadi penghantar makanan dulu', do: (h) => { const rm = h.int(8000, 14000); h.money(rm); h.stat('happy', -2); h.stat('health', -2); return `Hujan dan panas atas motosikal, *${h.rm(rm)}* setahun. Cukup makan, tapi ijazah tergantung di dinding.`; } },
      { label: 'Ambil kursus kemahiran TVET', do: (h) => { h.money(-500); h.stat('smarts', 6); h.stat('happy', 2); return 'Anda belajar kemahiran baharu yang dicari industri. Lebih banyak panggilan temu duga.'; } },
      { label: 'Tunggu kerja yang setaraf', do: (h) => { h.money(-2000); h.stat('happy', -6); return 'Simpanan makin susut, dan saudara-mara mula bertanya bila nak kerja.'; } },
    ],
  },
  {
    id: 'sewa-mahal', min: 20, max: 35, when: (s) => !hasHome(s),
    title: 'Sewa bilik naik lagi',
    text: 'Tuan rumah menaikkan sewa bilik di Lembah Klang kepada RM900 sebulan. Hampir separuh gaji habis untuk sewa dan tambang.',
    choices: [
      { label: 'Pindah ke pinggir bandar', do: (h) => { h.money(1500); h.stat('happy', -2); h.stat('health', -1); return 'Sejam perjalanan setiap hala dengan LRT dan bas, tapi jimat *RM1,500* setahun.'; } },
      { label: 'Kongsi bilik', do: (h) => { h.money(2500); h.stat('happy', -4); return 'Bilik sempit dan tiada privasi, tapi poket lega *RM2,500* setahun.'; } },
      { label: 'Bayar sahaja', do: (h) => { h.stat('happy', -3); h.money(-2400); h.habit('saving', -4); return 'Gaji habis sebelum hujung bulan. Mi segera jadi menu tetap.'; } },
    ],
  },
  {
    id: 'kerja-lebih-masa', min: 20, max: 55, when: employed,
    title: 'Kerja tanpa henti',
    text: 'Bos menyuruh anda bekerja hujung minggu dan membalas mesej sampai tengah malam, tanpa elaun lebih masa. Semua rakan sekerja keletihan.',
    choices: [
      { label: 'Adu kepada Jabatan Tenaga Kerja', do: (h, s) => { h.stat('smarts', 1); h.karma(4); if (h.chance(0.5)) { const rm = Math.round((s.job?.salary ?? 2500) * 0.5); h.money(rm); return `Jabatan Tenaga Kerja menyiasat. Syarikat diarah membayar elaun lebih masa tertunggak, *${h.rm(rm)}*.`; } h.stat('happy', -5); return 'Siasatan lambat, dan bos mula memandang serong.'; } },
      { label: 'Ikut sahaja demi kenaikan', do: (h) => { h.stat('health', -8); h.stat('happy', -6); if (h.chance(0.3) && h.raise(0.05)) return 'Usaha anda dihargai: gaji naik *5%*. Tapi badan terasa sangat letih.'; return 'Badan letih, tapi bos tetap tak memuji.'; } },
      { label: 'Letak jawatan', do: (h) => { const j = h.loseJob(); h.stat('happy', 6); h.stat('health', 3); return j ? `Anda meletak jawatan sebagai *${j.title}* dengan kepala tegak. Kesihatan dulu, kerja boleh dicari.` : 'Anda pilih untuk berehat. Kesihatan dulu.'; } },
    ],
  },
  // ---- adults ----
  {
    id: 'diberhentikan', min: 30, max: 58, weight: 0.5, when: employed,
    title: 'Syarikat buang pekerja',
    text: 'Syarikat mengumumkan penstrukturan semula: sebahagian kerja kini dibuat oleh AI dan kilang dipindahkan ke luar negara. Nama anda ada dalam senarai.',
    choices: [
      { label: 'Terima pampasan, cari kerja baharu', do: (h) => { const j = h.loseJob(); const pay = (j?.salary ?? 2500) * 3; h.money(pay); h.stat('happy', -10); return `Pampasan *${h.rm(pay)}* masuk akaun. Anda mendaftar dengan PERKESO untuk *Sistem Insurans Pekerjaan (SIP)* sementara mencari kerja.`; } },
      { label: 'Ikut latihan semula PERKESO', do: (h) => { const j = h.loseJob(); const pay = (j?.salary ?? 2500) * 2; h.money(pay); h.stat('smarts', 6); h.stat('happy', -6); return `Pampasan *${h.rm(pay)}* dan elaun latihan semula. Anda belajar kemahiran digital untuk kerja seterusnya.`; } },
      { label: 'Rayu kepada majikan', do: (h) => { if (h.chance(0.3)) { h.raise(-0.1); h.stat('happy', -3); return 'Anda dikekalkan, tetapi gaji dipotong *10%*.'; } const j = h.loseJob(); h.money(j?.salary ?? 2500); h.stat('happy', -14); return 'Rayuan ditolak. Petang itu anda pulang membawa kotak berisi barang dari meja.'; } },
    ],
  },
  {
    id: 'kos-sara-hidup', min: 25, max: 70,
    title: 'Harga semua naik',
    text: (s) => `Tarif elektrik naik, cukai jualan diperluas dan harga barang dapur naik setiap bulan. ${s.job ? 'Gaji masih sama.' : 'Pendapatan pula tidak bertambah.'}`,
    choices: [
      { label: 'Buat kerja sampingan', do: (h) => { const rm = h.int(500, 3000); h.money(rm); h.stat('health', -4); h.stat('happy', -2); return `Hujung minggu anda jadi pemandu e-hailing. Penat, tapi bil terbayar dan berbaki *${h.rm(rm)}*.`; } },
      { label: 'Ikat perut, masak sendiri', do: (h) => { h.money(-800); h.habit('saving', 6); h.habit('sugar', -3); h.stat('happy', -3); return 'Bawa bekal setiap hari dan belanja makan di luar dipotong separuh. Kenaikan harga cuma menelan *RM800* setahun.'; } },
      { label: 'Beli sekarang, bayar kemudian', do: (h) => { h.money(-2500); h.habit('debt', 12); h.stat('happy', 3); return 'Semua barang boleh dibayar ansuran tiga kali. Bulan depan, empat aplikasi menuntut bayaran serentak: *RM2,500* setahun.'; } },
    ],
  },
  {
    id: 'klon-suara', min: 35, max: 90, when: (s) => s.money > 1000,
    title: 'Suara yang dikenali',
    text: 'Telefon berdering. Suara di hujung talian sama seperti saudara anda, sambil menangis: "Tolong! Saya ditahan polis, perlu RM5,000 sekarang!"',
    choices: [
      { label: 'Letak, telefon dia semula', do: (h) => { h.stat('smarts', 3); return 'Dia selamat di rumah. Suara tadi dicipta *AI* daripada video di media sosialnya.'; } },
      { label: 'Pindah wang segera', do: (h, s) => { const lost = Math.min(5000, Math.max(0, s.money)); h.money(-lost); h.stat('happy', -12); return `*${h.rm(lost)}* dipindahkan. Rupa-rupanya suara itu *klon AI*, dan penipunya lesap.`; } },
      { label: 'Tanya soalan yang hanya dia tahu', do: (h) => { h.stat('smarts', 4); h.stat('happy', 1); return 'Suara itu teragak-agak dan talian terputus. Penipu AI pun tak tahu nama kucing keluarga.'; } },
    ],
  },
  // ---- the middle years ----
  {
    id: 'sakit-dada', min: 40, max: 70, when: (s) => !hasIll(s, 'jantung'),
    title: 'Sakit dada ketika naik tangga',
    text: 'Dada terasa seperti ditekan benda berat, menjalar ke lengan kiri. Peluh dingin membasahi baju.',
    choices: [
      { label: 'Terus ke unit kecemasan', do: (h) => { h.bill(500); if (h.chance(0.5)) { h.diagnose('jantung', 'selepas angiogram di hospital'); return 'Doktor memasang *stent* pada arteri yang tersumbat. Bertindak cepat menyelamatkan nyawa anda.'; } h.habit('fitness', 4); return 'ECG dan ujian darah normal: otot dada tegang dan gastrik. Doktor pesan kurangkan teh tarik dan mula bersenam.'; } },
      { label: 'Minum air suam dan baring', do: (h) => { if (h.chance(0.5)) { h.stat('health', -25); h.diagnose('jantung', 'selepas serangan jantung'); if (h.chance(0.15)) h.fatal('Serangan jantung, lewat mendapat rawatan.'); return 'Sakit makin teruk. Anda rebah dan dikejarkan ke hospital oleh jiran.'; } h.stat('health', -6); return 'Sakit reda selepas sejam. Anda tak tahu apa puncanya.'; } },
      { label: 'Minta jiran hantar ke klinik', do: (h) => { h.bill(100); if (h.chance(0.4)) { h.stat('health', -8); h.diagnose('jantung', 'selepas dirujuk dari klinik ke hospital'); return 'Doktor klinik nampak tanda bahaya pada ECG dan terus merujuk anda ke hospital.'; } h.stat('health', -2); h.stat('happy', 2); return 'Doktor klinik kata otot dada tegang. Rehat dan ubat tahan sakit.'; } },
    ],
  },
  {
    id: 'kwsp-fleksibel', min: 40, max: 54, when: (s) => s.kwsp >= 20000,
    title: 'Keluarkan simpanan KWSP?',
    text: 'Akaun Fleksibel KWSP boleh dikeluarkan bila-bila masa. Rakan-rakan mengeluarkannya untuk ubah suai rumah dan bercuti.',
    choices: [
      { label: 'Biarkan untuk persaraan', do: (h) => { h.stat('smarts', 2); h.habit('saving', 8); return 'Dividen terus bertambah. Diri anda pada umur 60 akan berterima kasih.'; } },
      { label: 'Keluarkan untuk bercuti', do: (h, s) => { const rm = Math.min(h.int(4000, 9000), Math.round(s.kwsp * 0.1)); s.kwsp -= rm; h.money(rm); h.habit('saving', -10); h.stat('happy', 8); return `*${h.rm(rm)}* dikeluarkan. Percutian yang seronok, tapi simpanan persaraan berkurang.`; } },
      { label: 'Keluarkan untuk bayar hutang', do: (h, s) => { h.stat('happy', 4); const rm = Math.min(h.int(4000, 9000), Math.round(s.kwsp * 0.1)); s.kwsp -= rm; h.money(rm); h.habit('debt', -10); h.habit('saving', -4); return `*${h.rm(rm)}* dikeluarkan untuk melangsaikan hutang kad kredit. Tidur lebih lena.`; } },
    ],
  },
  {
    id: 'pusaka-tergantung', min: 40, max: 80, when: (s) => orphan(s) && hasSibling(s),
    title: 'Tanah pusaka tergantung',
    text: 'Bertahun-tahun selepas arwah orang tua meninggal dunia, tanah pusaka di kampung masih belum dibahagi. Adik-beradik bertelagah dan geran masih atas nama arwah.',
    choices: [
      { label: 'Uruskan di Pejabat Tanah', do: (h) => { const rm = h.int(8000, 30000); h.money(rm - 1500); h.karma(6); h.stat('happy', 4); return `Setahun berulang-alik ke Pejabat Tanah, akhirnya pusaka dibahagi. Bahagian anda dibeli saudara dengan harga *${h.rm(rm)}*.`; } },
      { label: 'Beri bahagian kepada yang mengusahakannya', do: (h) => { h.karma(12); h.stat('happy', 5); return 'Saudara yang menjaga dusun itu menangis terharu. Keluarga kembali rapat.'; } },
      { label: 'Biarkan sahaja', do: (h) => { h.stat('happy', -4); return 'Tanah terbiar jadi semak. Generasi seterusnya pula yang akan pening.'; } },
    ],
  },
  // ---- old age ----
  {
    id: 'strok-ringan', min: 60, max: 95,
    title: 'Sebelah muka kebas',
    text: 'Ketika bersarapan, sebelah muka tiba-tiba kebas, cawan terlepas dari tangan dan percakapan jadi pelat.',
    choices: [
      { label: 'Terus ke hospital', do: (h) => { h.bill(300); h.stat('health', -10); h.diagnose('darah-tinggi', 'selepas strok ringan'); return 'Doktor memberi ubat dalam *tempoh emas* strok. Dengan fisioterapi, anda pulih semula.'; } },
      { label: 'Tunggu ada orang balik', do: (h) => { if (h.chance(0.5)) { h.stat('health', -30); if (h.chance(0.2)) h.fatal('Strok.'); return 'Bila sampai ke hospital, tempoh emas sudah berlalu. Sebelah badan *lumpuh*.'; } h.stat('health', -15); return 'Kebas hilang perlahan-lahan, tapi tangan kanan tidak lagi sekuat dulu.'; } },
      { label: 'Telefon saudara terdekat', do: (h) => { if (h.chance(0.7)) { h.stat('health', -14); h.diagnose('darah-tinggi', 'selepas strok ringan'); return 'Saudara bergegas menghantar anda ke hospital. Tempoh emas hampir berlalu, tapi anda pulih perlahan-lahan.'; } h.stat('health', -25); h.stat('happy', -6); return 'Telefon tidak berjawab. Bila sampai ke hospital, sebelah tangan sudah lemah.'; } },
    ],
  },
  {
    id: 'raya-sunyi', min: 65, max: 95, when: wedKid, // a married child, with in-laws of their own
    title: 'Perayaan tanpa anak-anak',
    text: (s) => {
      const wed = kidsOf(s).filter((k) => k.spouse);
      const who = wed.length > 1 ? 'anak-anak dan menantu' : `${wed[0].name.split(' ')[0]} dan ${wed[0].gender === 'L' ? 'isterinya' : 'suaminya'}`;
      return `${FESTIVAL[s.eth] ?? 'Hari perayaan'}. Rumah sudah dikemas dan juadah sudah dimasak, tapi ${who} beraya di rumah mentua tahun ini.`;
    },
    choices: [
      { label: 'Panggilan video bersama', do: (h) => { h.stat('happy', 4); return 'Skrin telefon penuh dengan wajah-wajah tersayang. Jauh di mata, dekat di hati.'; } },
      { label: 'Beraya dengan jiran', do: (h) => { h.stat('happy', 6); h.karma(3); return 'Jiran sebelah menjemput anda makan. Rumah mereka riuh, dan hati anda pun riang.'; } },
      { label: 'Merajuk, tak angkat telefon', do: (h) => { h.stat('happy', -8); return 'Rumah sunyi sepanjang hari. Juadah tidak berusik.'; } },
    ],
  },
  {
    id: 'jaga-pasangan', min: 60, max: 95, when: married,
    title: 'Pasangan memerlukan penjagaan',
    text: 'Pasangan anda diserang strok. Kini dia perlu dibantu untuk makan, mandi dan bergerak.',
    choices: [
      { label: 'Jaga sendiri di rumah', do: (h) => { h.bond(15); h.karma(8); h.stat('happy', -6); h.stat('health', -6); return 'Siang malam anda menjaganya. Penat, tapi setiap senyumannya membuat semuanya berbaloi.'; } },
      { label: 'Ambil penjaga terlatih', do: (h) => { const rm = h.int(18000, 30000); h.money(-rm); h.bond(5); h.stat('happy', -2); return `Penjaga terlatih datang setiap hari, *${h.rm(rm)}* setahun. Anda boleh bernafas sedikit.`; } },
      { label: 'Hantar ke pusat jagaan', do: (h) => { h.money(-12000); h.bond(-10); h.karma(-2); h.stat('happy', -4); return 'Pusat jagaan itu bersih dan cukup kakitangan, tapi rumah terasa kosong tanpanya.'; } },
    ],
  },
];

// ---------- echoes: a choice that comes back years later ----------
// A choice may be remembered (h.remember(key, chance): s.memories, the age it was made). An echo
// is a `sure` event that asks for that memory: it comes once, some years on (`gap`), at a year
// of its own within `span` (life.js sureEvent schedules it), so the player meets again the
// stranger they helped, the wallet they kept, the friend they lent to.
const remembered = (s, key) => s.memories?.[key];
const echo = (key, gap, span) => ({
  echoes: key,
  sure: true,
  when: (s) => remembered(s, key) != null && s.age - remembered(s, key) >= gap,
  until: (s) => (remembered(s, key) ?? -Infinity) + gap + span,
});
const atWork = (s) => Boolean(s.job);

const ECHOES = [
  // The two that start an echo of their own: a friend in need, a stranger on a dark road.
  {
    id: 'kawan-pinjam', min: 20, max: 45, when: (s) => s.money >= 2000,
    title: 'Kawan lama perlukan duit',
    text: 'Kawan baik sejak sekolah menelefon lewat malam. Suaranya tersekat-sekat: dia perlukan *RM2,000* segera untuk bil hospital.',
    choices: [
      { label: 'Pinjamkan RM2,000', do: (h) => { h.money(-2000); h.karma(4); h.stat('happy', 2); h.remember('pinjam-kawan', 0.9); return 'Anda pindahkan RM2,000 malam itu juga. "Aku bayar balik, janji," katanya.'; } },
      { label: 'Beri RM500, tak perlu bayar', do: (h) => { h.money(-500); h.karma(5); h.stat('happy', 3); return 'Anda beri RM500 sebagai sedekah. Dia diam lama, kemudian mengucapkan terima kasih.'; } },
      { label: 'Tolak dengan baik', do: (h) => { h.stat('happy', -3); return 'Dia kata dia faham. Tapi suaranya hambar, dan dia jarang menghubungi anda selepas itu.'; } },
    ],
  },
  {
    id: 'tolong-orang', min: 18, max: 45, when: (s) => s.owned.vehicles.length > 0,
    title: 'Kereta rosak di jalan sunyi',
    text: 'Lewat malam di jalan kampung yang gelap, seorang lelaki berdiri di tepi kereta yang rosak dan melambai meminta bantuan.',
    choices: [
      {
        label: 'Berhenti dan bantu',
        do: (h) => {
          if (h.chance(0.06)) {
            h.stat('health', -10);
            h.money(-600);
            return 'Rupanya *perangkap samun*. Dua lelaki lain keluar dari semak: telefon dan dompet anda dirampas.';
          }
          h.karma(6);
          h.stat('happy', 4);
          h.remember('tolong-orang', 0.85);
          return 'Bateri keretanya kong. Anda sambungkan kabel dan enjin hidup semula. Dia berkeras minta nombor telefon anda.';
        },
      },
      { label: 'Telefon talian kecemasan untuknya', do: (h) => { h.karma(3); h.stat('smarts', 1); return 'Anda berhenti di stesen minyak dan telefon talian kecemasan lebuh raya untuknya.'; } },
      { label: 'Terus memandu', do: (h) => { h.stat('happy', -2); h.karma(-1); return 'Anda tekan minyak. Sepanjang jalan pulang, wajahnya terbayang di cermin pandang belakang.'; } },
    ],
  },

  // The echoes.
  {
    id: 'yang-ditolong', min: 23, max: 65, ...echo('tolong-orang', 5, 15),
    title: 'Wajah yang dikenali',
    text: (s) => (employed(s)
      ? 'Pengarah baharu syarikat masuk ke pejabat untuk sesi perkenalan. Anda terpaku: dialah lelaki yang kereta rosaknya anda tolong di jalan gelap bertahun-tahun dulu.'
      : 'Di sebuah kedai kopi, seorang lelaki berkemeja kemas asyik memandang anda. Dialah lelaki yang kereta rosaknya anda tolong di jalan gelap bertahun-tahun dulu.'),
    choices: [
      { label: 'Tegur dia dahulu', do: (h, s) => { h.stat('happy', 8); if (employed(s) && h.raise(0.1)) return 'Dia ketawa besar dan memeluk anda. Minggu berikutnya, *gaji anda naik 10%*: "Orang yang berhenti menolong, itulah yang saya mahu dalam pasukan."'; h.money(2000); return 'Dia ketawa besar dan berkeras belanja anda. Sebelum pulang, dia selitkan sampul berisi *RM2,000*: "Hutang budi dibayar budi."'; } },
      { label: 'Biar dia yang ingat sendiri', do: (h) => { h.stat('happy', 5); h.karma(2); return 'Dia memandang lama, kemudian tersenyum: "Awak... jalan kampung tu, kan?" Kenangan itu dikongsi sambil minum kopi.'; } },
      { label: 'Pura-pura tak kenal', do: (h) => { h.stat('happy', -1); h.stat('smarts', 1); return 'Anda tunduk dan berlalu. Budi tak perlu dibalas, fikir anda.'; } },
    ],
  },
  {
    id: 'kawan-bayar', min: 22, max: 60, ...echo('pinjam-kawan', 2, 8),
    title: 'Nama lama di skrin telefon',
    text: 'Telefon berbunyi. Nama kawan yang pernah meminjam *RM2,000* daripada anda muncul di skrin, buat pertama kali sejak sekian lama.',
    choices: [
      { label: 'Angkat telefon', do: (h) => { if (h.chance(0.55)) { h.money(3000); h.stat('happy', 10); h.karma(2); return 'Dia kini berniaga dan berjaya. Dia pindahkan *RM3,000*: "Yang lebih tu, terima kasih sebab percaya saya masa susah."'; } h.stat('happy', -8); return 'Dia minta pinjam lagi, kali ini RM5,000. Hutang lama tak disebut langsung.'; } },
      { label: 'Biar berdering, baca mesej nanti', do: (h) => { if (h.chance(0.55)) { h.money(2000); h.stat('happy', 6); return 'Mesejnya pendek: "Maaf lambat. Dah masuk akaun." *RM2,000* dipulangkan sepenuhnya.'; } h.stat('happy', -5); return 'Mesejnya panjang: kisah sedih, dan permintaan pinjaman baharu.'; } },
      { label: 'Sekat nombornya', do: (h) => { h.stat('happy', -4); h.karma(-2); return 'Anda sekat nombornya. Bertahun kemudian anda dengar dia mencari anda untuk membayar hutang itu.'; } },
    ],
  },
  {
    id: 'pembuli-kembali', min: 25, max: 60, ...echo('pembuli', 12, 20),
    title: 'Wajah dari zaman sekolah',
    text: (s) => (ordinaryJob(s)
      ? 'Anda duduk dalam panel temu duga. Calon seterusnya masuk, dan anda kenal wajah itu: ketua kumpulan yang dulu mengejek dan meminta duit belanja anda di sekolah.'
      : 'Di pasar malam, seseorang menegur anda dengan malu-malu. Anda kenal wajah itu: ketua kumpulan yang dulu mengejek dan meminta duit belanja anda di sekolah.'),
    choices: [
      { label: 'Maafkan dan beri peluang', do: (h) => { h.karma(8); h.stat('happy', 6); return 'Dia meminta maaf dengan mata berkaca. "Saya budak bodoh masa tu." Beban lama terasa terangkat dari bahu anda.'; } },
      { label: 'Balas dendam', do: (h) => { h.karma(-6); h.stat('happy', 3); return 'Anda ingatkan dia, di depan orang lain, tentang apa yang dia lakukan. Puas seketika, tapi malamnya anda sukar tidur.'; } },
      { label: 'Layan seperti orang asing', do: (h) => { h.stat('smarts', 1); h.stat('happy', 1); return 'Anda layan dia seperti orang lain. Dia tak pasti sama ada anda ingat, dan anda biarkan begitu.'; } },
    ],
  },
  {
    id: 'dompet-tuan', min: 19, max: 80, ...echo('dompet-pulang', 4, 15),
    title: 'Tuan punya dompet',
    text: 'Seorang lelaki berkot menegur anda: "Awak yang pulangkan dompet saya di bazar dulu!" Rupanya dia pengarah sebuah syarikat besar.',
    choices: [
      { label: 'Terima kad perniagaannya', do: (h) => { h.money(3000); h.stat('happy', 6); return 'Dia tawarkan anda kerja sampingan untuk satu projek. Bayarannya *RM3,000*.'; } },
      { label: '"Itu tanggungjawab saya"', do: (h) => { h.karma(4); h.stat('happy', 5); return 'Dia tersenyum. "Orang macam awak makin susah dicari."'; } },
      { label: 'Minta dia derma kepada rumah anak yatim', do: (h) => { h.karma(8); h.stat('happy', 6); return 'Minggu itu juga, rumah anak yatim di taman anda menerima derma besar tanpa nama.'; } },
    ],
  },
  {
    id: 'dompet-jiran', min: 18, max: 80, ...echo('dompet-ambil', 3, 15),
    title: 'Cerita jiran baharu',
    text: 'Jiran baharu bercerita: bertahun dulu dompetnya tercicir di bazar, dengan duit sewa rumah di dalamnya. Anda kenal wajah pada kad pengenalan yang pernah anda buang.',
    choices: [
      { label: 'Mengaku dan bayar dua kali ganda', do: (h) => { h.money(-900); h.karma(14); h.stat('happy', 5); return 'Dia terdiam lama, kemudian memegang tangan anda. "Terima kasih sebab jujur sekarang."'; } },
      { label: 'Hulur RM450 tanpa bercerita', do: (h) => { h.money(-450); h.karma(6); h.stat('happy', 2); return 'Anda selitkan sampul di pintunya. Dia tak pernah tahu daripada siapa.'; } },
      { label: 'Diam sahaja', do: (h) => { h.stat('happy', -6); h.karma(-3); return 'Setiap kali terserempak dengannya di tangga, hati anda berdebar.'; } },
    ],
  },
  {
    id: 'keldai-kembali', min: 19, max: 35, ...echo('akaun-keldai', 3, 10),
    title: 'Polis di muka pintu',
    text: 'Dua pegawai polis datang dengan waran. Akaun bank lama yang anda "pinjamkan" semasa remaja dikaitkan dengan sindiket penipuan bernilai *RM2 juta*.',
    choices: [
      { label: 'Beri kerjasama penuh', do: (h) => { h.stat('happy', -10); if (h.chance(0.5)) { h.record(); return 'Anda dijadikan saksi, tetapi nama anda kini *dalam rekod polis*.'; } return 'Anda jadi saksi pendakwaan. Tiada pertuduhan, tapi pengalaman itu menghantui anda.'; } },
      { label: 'Upah peguam (RM8,000)', do: (h) => { h.money(-8000); h.stat('happy', -6); return 'Peguam anda buktikan anda ditipu semasa di bawah umur. Kes ditutup tanpa pertuduhan.'; } },
      { label: 'Nafikan semuanya', do: (h) => { h.stat('happy', -8); if (h.chance(0.6)) { h.record(); h.money(-5000); return 'Rekod bank tidak menipu. Anda *didenda RM5,000* dan kini ada rekod polis.'; } return 'Bukti tidak cukup. Kes digantung, tapi anda tahu ia boleh dibuka semula.'; } },
    ],
  },
  {
    id: 'reunion-nota', min: 30, max: 60, ...echo('nota-balas', 15, 20),
    title: 'Majlis reunion sekolah',
    text: 'Majlis reunion sekolah. Di meja hujung, orang yang dulu selitkan nota di bawah meja anda melambai sambil tersenyum.',
    choices: [
      { label: 'Berbual tentang zaman sekolah', do: (h) => { h.stat('happy', 8); return 'Berjam-jam bercerita: cikgu garang, kantin, dan nota-nota yang berbalas setiap hari.'; } },
      { label: 'Tunjuk nota lama yang masih disimpan', do: (h) => { h.stat('happy', 10); h.stat('looks', 1); return 'Kertas yang sudah kuning itu anda keluarkan dari dompet. Dia ketawa sampai menangis.'; } },
      { label: 'Elak, malu', do: (h) => { h.stat('happy', -2); h.stat('smarts', 1); return 'Anda pulang awal. Dalam kereta, anda tersenyum sendiri mengingat zaman itu.'; } },
    ],
  },
  {
    id: 'reunion-malu', min: 30, max: 60, ...echo('nota-malu', 15, 20),
    title: 'Majlis reunion sekolah',
    text: 'Majlis reunion sekolah. Orang yang notanya anda tunjukkan kepada satu kelas kini usahawan berjaya, dan dia memberi ucapan. Dia menyebut "zaman dimalukan di sekolah".',
    choices: [
      { label: 'Minta maaf di depan semua', do: (h) => { h.karma(8); h.stat('happy', 4); return 'Dewan sunyi seketika, kemudian dia turun dari pentas dan menjabat tangan anda.'; } },
      { label: 'Ketawa, "zaman budak-budak"', do: (h) => { h.karma(-3); h.stat('happy', -3); return 'Tiada siapa yang ketawa bersama anda. Majlis itu terasa panjang.'; } },
      { label: 'Jumpa dia selepas majlis', do: (h) => { h.karma(6); h.stat('happy', 6); return 'Di tempat letak kereta, anda minta maaf. "Saya dah lama maafkan," katanya, "tapi terima kasih kerana datang."'; } },
    ],
  },
  {
    id: 'sms-darah', min: 19, max: 70, ...echo('penderma', 1, 8),
    title: 'SMS daripada bank darah',
    text: '"Terima kasih. Darah yang anda dermakan telah digunakan untuk merawat seorang pesakit kemalangan." SMS itu masuk ketika anda sedang makan tengah hari.',
    choices: [
      { label: 'Derma lagi', do: (h) => { h.stat('health', -2); h.karma(6); h.stat('happy', 6); return 'Minggu itu juga anda kembali ke bank darah. Jururawat sudah kenal nama anda.'; } },
      { label: 'Kongsi di media sosial', do: (h) => { h.stat('happy', 5); h.karma(3); return 'Tiga kawan mendaftar sebagai penderma selepas membaca hantaran anda.'; } },
      { label: 'Simpan SMS itu', do: (h) => { h.stat('happy', 4); return 'Anda tangkap layar SMS itu dan simpan. Di hari-hari yang berat, anda membacanya semula.'; } },
    ],
  },
];

export const EVENTS = [
  ...ECHOES,
  ...TAKDIR_EVENTS,
  ...PRISON,
  ...TODDLER,
  ...GROWING_UP,
  ...TEEN,
  ...LOVE,
  ...MISFORTUNE,
  ...HAZARDS,
  ...STAGES,
  ...HUTANG,
  ...CRISIS,
  {
    id: 'van-coklat', min: 5, max: 10,
    title: 'Van air coklat datang ke sekolah',
    text: 'Sebuah van berhenti di padang sekolah dan semua murid beratur untuk secawan air coklat sejuk percuma.',
    choices: [
      { label: 'Beratur elok-elok, ambil satu cawan', do: (h) => { h.stat('happy', 5); return 'Sedapnya air coklat sejuk tengah panas!'; } },
      { label: 'Menyelit beratur tiga kali', do: (h) => { h.stat('happy', 8); h.stat('health', -2); h.karma(-2); return 'Dapat tiga cawan. Perut kembung sampai balik.'; } },
      { label: 'Beri cawan kepada kawan yang tak dapat', do: (h) => { h.karma(5); h.stat('happy', 3); return 'Kawan yang tertinggal tersenyum lebar. Air coklat dikongsi, persahabatan bermula.'; } },
    ],
  },
  {
    id: 'duit-raya', min: 3, max: 12,
    title: 'Musim perayaan',
    text: 'Saudara-mara datang beraya dan semua orang hulur sampul duit raya.',
    choices: [
      { label: 'Masuk tabung ayam', do: (h) => { const rm = h.int(60, 160); h.money(rm); h.stat('smarts', 1); return `Tabung bertambah *RM ${rm}*. Keluarga bangga.`; } },
      { label: 'Beli mainan baharu', do: (h) => { h.stat('happy', 8); return 'Mainan baharu! Seminggu tak lepas dari tangan.'; } },
      { label: 'Belanja kawan aiskrim', do: (h) => { h.money(-10); h.karma(3); h.stat('happy', 5); return 'Seorang satu aiskrim Malaysia. Petang perayaan paling manis.'; } },
    ],
  },
  {
    id: 'hari-sukan', min: 7, max: 17,
    title: 'Hari Sukan sekolah',
    text: 'Cikgu cari wakil rumah sukan untuk acara lari 100 meter.',
    choices: [
      { label: 'Masuk acara lari', do: (h) => { h.habit('fitness', 6); h.stat('health', 4); if (h.chance(0.4)) { h.stat('happy', 8); h.stat('looks', 2); return 'Anda menang *pingat emas*! Satu sekolah bersorak.'; } h.stat('happy', 2); return 'Tak menang, tapi seronok berlari.'; } },
      { label: 'Jadi penyorak di khemah', do: (h) => { h.stat('happy', 3); return 'Suara serak menyorak rumah sukan sendiri.'; } },
      { label: 'Masuk acara lompat jauh', do: (h) => { h.habit('fitness', 4); h.stat('health', 3); if (h.chance(0.3)) { h.stat('happy', 8); return 'Lompatan terakhir paling jauh: *pingat perak*!'; } h.stat('happy', 2); return 'Pasir masuk kasut, tapi seronok.'; } },
    ],
  },
  {
    id: 'pidato', min: 10, max: 17,
    title: 'Pertandingan pidato',
    text: 'Cikgu Bahasa Melayu mahu anda mewakili kelas dalam pertandingan pidato.',
    choices: [
      { label: 'Terima cabaran', do: (h, s) => { h.path('pimpin', 12); h.stat('smarts', 4); h.stat('looks', 2); if (s.stats.smarts >= 70 && h.chance(0.5)) { h.stat('happy', 10); return 'Anda dinobatkan *johan pidato* peringkat daerah!'; } return 'Gemuruh, tapi anda habiskan pidato dengan baik.'; } },
      { label: 'Tolak dengan sopan', do: (h) => { h.stat('happy', 1); return 'Anda jadi penonton sahaja kali ini.'; } },
      { label: 'Cadangkan kawan yang lebih petah', do: (h) => { h.path('pimpin', 3); h.karma(3); h.stat('happy', 2); h.stat('smarts', 1); return 'Kawan anda menang tempat kedua dan berterima kasih atas sokongan anda.'; } },
    ],
  },
  {
    id: 'kafe-siber', parents: 'any', min: 13, max: 17,
    title: 'Ajakan ponteng',
    text: 'Kawan baik ajak ponteng kelas tambahan petang ini untuk main permainan video di kafe siber.',
    choices: [
      { label: 'Ikut, RM5 sahaja', do: (h) => { h.money(-5); h.stat('happy', 6); h.stat('smarts', -4); if (h.chance(0.35)) { h.stat('happy', -8); return 'Seronok main, tapi cikgu disiplin telefon mak ayah. *Kantoi!*'; } return 'Seronok main sampai petang. Nasib baik tak ada siapa tahu.'; } },
      { label: 'Masuk kelas tambahan', do: (h) => { h.stat('smarts', 5); h.stat('happy', -2); return 'Anda fokus ulang kaji topik SPM dengan cikgu.'; } },
      { label: 'Ajak dia ulang kaji bersama dulu', do: (h) => { h.stat('smarts', 3); h.stat('happy', 2); h.karma(2); return 'Sejam ulang kaji, sejam bermain. Kompromi yang adil.'; } },
    ],
  },
  {
    id: 'surat-minat', min: 14, max: 17,
    title: 'Ada orang minat',
    text: 'Seseorang dari kelas sebelah selitkan nota di bawah meja anda.',
    choices: [
      { label: 'Balas nota itu', do: (h) => { h.stat('happy', 8); h.stat('smarts', -1); h.remember('nota-balas', 0.7); return 'Berbalas nota setiap hari. Hati berbunga-bunga.'; } },
      { label: 'Fokus belajar dulu', do: (h) => { h.stat('smarts', 3); return 'Anda simpan nota itu dan buka buku semula.'; } },
      { label: 'Tunjuk nota itu kepada kawan', do: (h) => { h.stat('happy', 2); h.karma(-3); h.remember('nota-malu', 0.7); return 'Satu kelas tahu. Orang itu malu dan tak mahu memandang anda lagi.'; } },
    ],
  },
  {
    id: 'dompet', min: 15, max: 75,
    title: 'Rezeki di bazar',
    text: 'Di bazar Ramadan anda terjumpa dompet tebal berisi RM450 di tepi jalan.',
    choices: [
      { label: 'Serahkan kepada polis', do: (h) => { h.karma(10); h.stat('happy', 6); h.remember('dompet-pulang', 0.6); if (h.chance(0.35)) { const rm = h.int(5, 20) * 10; h.money(rm); return `Pemiliknya datang ke balai dan berkeras beri anda *RM${rm}* sebagai tanda terima kasih. Rezeki orang jujur!`; } return 'Pemiliknya sangat bersyukur dan mendoakan rezeki anda.'; } },
      { label: 'Anggap rezeki terpijak', do: (h) => { h.path('licik', 10); h.money(450); h.karma(-15); h.stat('happy', 2); h.remember('dompet-ambil', 0.7); return 'Anda ambil *RM450* senyap-senyap. Hati rasa tak sedap.'; } },
      { label: 'Cari pemiliknya sendiri', do: (h) => { h.karma(10); h.stat('happy', 6); h.stat('smarts', 2); h.remember('dompet-pulang', 0.7); return 'Anda jejak nama pada kad pengenalan di media sosial dan pulangkan sendiri. Dia tak henti berterima kasih.'; } },
    ],
  },
  {
    id: 'duit-pinjaman', min: 18, max: 25, when: (s) => s.edu.stage === 'universiti',
    title: 'Duit pinjaman baru masuk',
    text: 'Duit pinjaman semester ini baru masuk akaun. Rakan serumah ajak membeli-belah di pusat beli-belah.',
    choices: [
      { label: 'Simpan dalam ASB', do: (h) => { h.habit('saving', 12); h.stat('smarts', 2); return 'Bijak! Baki pinjaman masuk ASB. Dividennya kecil, tapi tabiatnya besar.'; } },
      { label: 'Beli telefon baharu', do: (h) => { h.habit('debt', 10); h.money(-800); h.stat('happy', 10); h.stat('looks', 3); return 'Bergaya di kampus, tapi hujung bulan makan mi segera.'; } },
      { label: 'Bayar yuran dan beli buku', do: (h) => { h.stat('smarts', 4); h.stat('happy', 1); return 'Yuran langsai, buku rujukan di tangan. Semester ini lebih tenang.'; } },
    ],
  },
  {
    id: 'bas-kampus', min: 18, max: 25, when: (s) => s.edu.stage === 'universiti',
    title: 'Terlepas bas kampus',
    text: 'Anda terlewat bangun untuk kuliah pukul 8 pagi dan bas kampus baru sahaja bergerak.',
    choices: [
      { label: 'Lari ke fakulti', do: (h) => { h.stat('health', 3); h.stat('smarts', 2); return 'Sempat masuk dewan kuliah walaupun berpeluh satu badan.'; } },
      { label: 'Sambung tidur, kirim tanda hadir', do: (h) => { h.stat('happy', 3); if (h.chance(0.4)) { h.stat('smarts', -5); h.karma(-5); return 'Pensyarah perasan tandatangan palsu itu. *Amaran keras!*'; } h.stat('smarts', -2); return 'Lena tidur. Nota kuliah pinjam kawan.'; } },
      { label: 'Tumpang kawan naik motosikal', do: (h) => { h.stat('happy', 2); h.stat('smarts', 2); return 'Sampai tepat pada masanya, rambut berselerak ditiup angin.'; } },
    ],
  },
  {
    id: 'sekatan-jalan', min: 18, max: 70, when: (s) => s.owned.vehicles.length > 0,
    title: 'Sekatan jalan raya',
    text: 'Dalam perjalanan pulang anda tiba di sekatan jalan raya polis.',
    choices: [
      { label: 'Berhenti dan beri kerjasama', do: (h) => { h.stat('happy', 1); return 'Semua dokumen lengkap. Polis ucap terima kasih.'; } },
      { label: 'Buat pusingan U mengejut', do: (h) => { h.money(-300); h.stat('happy', -6); return 'Anda ditahan peronda dan disaman *RM300*.'; } },
      { label: 'Berhenti, tapi bertekak pasal saman', do: (h) => { h.money(-150); h.stat('happy', -4); h.karma(-2); return 'Saman tetap dikeluarkan, ditambah satu lagi kerana tidak memakai tali pinggang keledar.'; } },
    ],
  },
  {
    id: 'banjir', min: 20, max: 75,
    title: 'Banjir kilat',
    text: 'Hujan lebat empat jam. Air mula naik di tempat letak kereta dan ruang tamu.',
    choices: [
      { label: 'Selamatkan dokumen dan barang', do: (h) => { h.stat('smarts', 3); h.stat('health', -2); return 'Tindakan pantas anda menyelamatkan barang penting.'; } },
      { label: 'Bantu jiran ke pusat pemindahan', do: (h) => { h.karma(12); h.stat('happy', 8); h.stat('health', -3); return 'Penduduk taman memuji semangat kejiranan anda.'; } },
      { label: 'Naik ke tingkat atas, tunggu bantuan', do: (h) => { h.stat('health', -1); h.stat('happy', -4); h.stat('smarts', 1); return 'Bot penyelamat Bomba sampai menjelang subuh. Semua selamat.'; } },
    ],
  },
  {
    id: 'cepat-kaya', min: 22, max: 65, when: (s) => s.money >= 3000,
    title: 'Peluang pelaburan istimewa',
    text: 'Seorang kenalan di media sosial menawarkan pelaburan eksklusif dengan pulangan 300% dalam seminggu.',
    choices: [
      { label: 'Abaikan dan sekat', do: (h) => { h.stat('smarts', 4); return 'Anda terselamat daripada perangkap penipu.'; } },
      { label: 'Laburkan RM3,000', do: (h) => { if (h.chance(0.15)) { h.money(3000); return 'Nasib baik! Anda sempat keluarkan *RM6,000* sebelum skim itu lesap.'; } h.money(-3000); h.stat('happy', -12); return 'Skim itu lesap. *RM3,000* anda hilang begitu sahaja.'; } },
      { label: 'Lapor kepada Suruhanjaya Sekuriti', do: (h) => { h.karma(4); h.stat('smarts', 4); return 'Suruhanjaya Sekuriti memasukkan skim itu dalam Senarai Amaran Pelabur.'; } },
    ],
  },
  {
    id: 'panggilan-palsu', min: 30, max: 90, when: (s) => s.money > 500,
    title: 'Panggilan "pegawai mahkamah"',
    text: 'Seseorang mengaku pegawai mahkamah, kata akaun anda akan dibekukan dan minta anda pindahkan wang ke "akaun selamat".',
    choices: [
      { label: 'Letak telefon', do: (h) => { h.stat('smarts', 3); return 'Itu panggilan penipu. Anda lapor kepada bank.'; } },
      { label: 'Ikut arahannya', do: (h, s) => { const lost = Math.min(8000, Math.round(s.money * 0.5)); h.money(-lost); h.stat('happy', -15); return `Anda tertipu. *RM ${lost.toLocaleString('en-MY')}* lesap.`; } },
      { label: 'Telefon NSRC di talian 997', do: (h) => { h.stat('smarts', 4); h.karma(2); return 'Pusat Respons Scam Kebangsaan sahkan itu penipuan dan merekodkan nombor tersebut.'; } },
    ],
  },
  {
    id: 'kenduri', min: 22, max: 65,
    title: 'Kenduri kahwin kawan',
    text: 'Rakan lama berkahwin. Ada ayam masak merah, daging hitam dan pulut kuning.',
    choices: [
      { label: 'Hadir dan salam berisi RM50', do: (h) => { h.money(-50); h.stat('happy', 8); return 'Kenyang, dan dapat jumpa kawan-kawan lama.'; } },
      { label: 'Bungkus lauk lebih', do: (h) => { h.stat('happy', 5); h.karma(-2); return 'Jimat duit makan malam dua hari.'; } },
      { label: 'Tolong rewang di dapur', do: (h) => { h.karma(6); h.stat('happy', 5); h.stat('health', -2); return 'Mengacau kawah rendang bersama orang kampung. Penat, tapi meriah.'; } },
    ],
  },
  {
    id: 'denggi', min: 5, max: 85,
    title: 'Demam panas',
    text: 'Badan panas, sendi sakit dan ada bintik merah. Mungkin denggi.',
    choices: [
      { label: 'Terus ke hospital', do: (h) => { h.money(-100); if (unlucky(h, 0.005, 'Demam denggi berdarah.')) return 'Doktor sahkan *denggi berdarah*. Doktor berusaha sedaya upaya di unit rawatan rapi.'; h.stat('health', -5); return 'Doktor sahkan denggi. Anda pulih selepas seminggu di wad.'; } },
      { label: 'Tahan di rumah', do: (h) => { if (h.chance(0.6)) { h.stat('health', -22); if (h.chance(0.08)) h.fatal('Demam denggi berdarah, lewat mendapat rawatan.'); return 'Demam makin teruk. Anda dikejarkan ke *kecemasan*.'; } h.stat('health', -8); return 'Demam surut sendiri, tapi badan lemah sebulan.'; } },
      { label: 'Ke klinik swasta berdekatan', do: (h) => { h.money(-150); if (h.chance(0.3)) { h.stat('health', -10); return 'Ujian darah tunjukkan platelet rendah. Klinik merujuk anda ke hospital.'; } h.stat('health', -6); return 'Doktor memantau setiap hari. Demam kebah selepas seminggu.'; } },
    ],
  },
  {
    id: 'anak-kucing', min: 8, max: 75, weight: FOUND_PET, when: (s) => petCount(s) === 0,
    title: 'Anak kucing terbiar',
    text: 'Seekor anak kucing mengiau di tepi longkang, basah kena hujan.',
    choices: [
      { label: 'Bawa balik dan bela', do: (h) => { h.money(-100); h.stat('happy', 7); h.karma(4); const pet = h.addPet('kucing'); return `Rumah ada penghuni baharu, *${pet.name}*, yang suka tidur atas baju bersih.`; } },
      { label: 'Hantar ke pusat haiwan', do: (h) => { h.stat('happy', 1); h.karma(2); return 'Petugas di sana janji carikan keluarga baharu.'; } },
      { label: 'Beri makan dan tinggalkan', do: (h) => { h.karma(2); h.stat('happy', 2); return 'Anak kucing itu makan dengan lahap. Esoknya dia sudah tiada di situ.'; } },
    ],
  },
  {
    // A dog never comes to a Melayu home.
    id: 'anak-anjing', min: 8, max: 75, weight: FOUND_PET, when: (s) => s.eth !== 'melayu' && petCount(s) === 0,
    title: 'Anak anjing di simpang jalan',
    text: 'Seekor anak anjing mengekori anda pulang dari simpang jalan, ekornya bergoyang-goyang.',
    choices: [
      { label: 'Bela dia', do: (h) => { h.money(-150); h.stat('happy', 8); h.karma(4); const pet = h.addPet('anjing'); return pet ? `Anda namakan dia *${pet.name}*. Kawan baharu yang setia.` : 'Anda carikan dia rumah baharu.'; } },
      { label: 'Hantar ke pusat haiwan', do: (h) => { h.stat('happy', 1); h.karma(2); return 'Petugas di sana janji carikan keluarga baharu.'; } },
      { label: 'Beri makan dan tinggalkan', do: (h) => { h.karma(2); h.stat('happy', 2); return 'Anak anjing itu makan dan tidur di bawah pondok bas. Esoknya dia hilang.'; } },
    ],
  },
  {
    id: 'bonus', min: 20, max: 60, when: ordinaryJob,
    title: 'Bonus akhir tahun',
    text: 'Syarikat untung besar dan semua pekerja dapat bonus dua bulan gaji.',
    choices: [
      { label: 'Simpan dalam ASB', do: (h, s) => { h.stat('happy', 3); const b = (s.job?.salary ?? 2500) * 2; s.asb += b; return `*RM ${b.toLocaleString('en-MY')}* masuk ASB. Masa depan lebih terjamin.`; } },
      { label: 'Bawa keluarga bercuti', do: (h, s) => { const b = s.job.salary * 2; h.money(b - 3000); h.stat('happy', 12); return 'Seminggu di pulau peranginan. Semua orang gembira.'; } },
      { label: 'Langsaikan hutang', do: (h, s) => { const b = (s.job?.salary ?? 2500) * 2; h.money(b); h.habit('debt', -12); h.habit('saving', 4); h.stat('happy', 4); return `Bonus *${h.rm(b)}* melangsaikan hutang kad kredit. Tidur lebih lena.`; } },
    ],
  },
  {
    id: 'jualan-berlapis', min: 20, max: 60,
    title: 'Peluang perniagaan kawan lama',
    text: 'Kawan lama mengajak anda menyertai perniagaan jualan berlapis yang sedang berkembang. Yuran masuk RM2,000, "boleh pencen awal".',
    choices: [
      { label: 'Tolak baik-baik', do: (h) => { h.stat('happy', -1); return 'Kawan merajuk sekejap. Duit anda selamat.'; } },
      { label: 'Sertai, RM2,000', do: (h) => { h.path('licik', 8); h.stat('smarts', -1); if (h.chance(0.2)) { h.money(3000); return 'Anda berjaya rekrut ramai orang dan untung *RM3,000*.'; } h.money(-2000); h.stat('happy', -8); return 'Stok produk bertimbun di bilik. Duit tak kembali.'; } },
      { label: 'Beli produknya sekali, jaga hati', do: (h) => { h.money(-150); h.stat('happy', 1); h.karma(1); return 'Sebotol jus "ajaib" RM150. Kawan gembira, poket menangis sedikit.'; } },
    ],
  },
  {
    id: 'tayar-pancit', min: 18, max: 75, when: (s) => s.owned.vehicles.length > 0,
    title: 'Tayar pancit di lebuh raya',
    text: 'Tayar pancit di bahu jalan lebuh raya, tengah hari terik.',
    choices: [
      { label: 'Tukar sendiri', do: (h) => { h.stat('smarts', 2); h.stat('health', -1); return 'Berpeluh, tapi anda berjaya tukar tayar sendiri.'; } },
      { label: 'Panggil bantuan, RM150', do: (h) => { h.stat('happy', -1); h.money(-150); return 'Bantuan sampai dalam 40 minit.'; } },
      { label: 'Telefon peronda lebuh raya', do: (h) => { h.stat('happy', 1); h.stat('smarts', 2); return 'Peronda lebuh raya sampai dan membantu menukar tayar. Percuma!'; } },
    ],
  },
  {
    id: 'jumpa-kawan', min: 28, max: 70,
    title: 'Majlis jumpa kawan sekolah',
    text: 'Bekas rakan sekelas anjurkan makan malam jumpa semula selepas bertahun-tahun.',
    choices: [
      { label: 'Pergi, RM80', do: (h) => { h.money(-80); h.stat('happy', 8); return 'Gelak sakan ingat zaman sekolah.'; } },
      { label: 'Tak pergi', do: (h) => { h.stat('happy', -2); return 'Anda tengok gambar majlis di kumpulan sembang sahaja.'; } },
      { label: 'Sertai melalui panggilan video', do: (h) => { h.stat('happy', 3); return 'Telefon disorong dari meja ke meja. Gelak ketawa tetap sampai.'; } },
    ],
  },
  {
    id: 'jiran-karaoke', min: 20, max: 85,
    title: 'Jiran berkaraoke',
    text: 'Jiran sebelah berkaraoke kuat sampai tengah malam, malam ketiga berturut-turut.',
    choices: [
      { label: 'Tegur baik-baik', do: (h) => { h.karma(3); if (h.chance(0.6)) { h.stat('happy', 4); return 'Jiran minta maaf dan hantar sepinggan kuih esoknya.'; } h.stat('happy', -4); return 'Jiran tarik muka. Karaoke makin kuat.'; } },
      { label: 'Lapor kepada persatuan penduduk', do: (h) => { h.stat('happy', 2); return 'Persatuan bagi amaran. Malam kembali sunyi.'; } },
      { label: 'Sertai karaoke mereka', do: (h) => { h.path('seni', 4); h.stat('happy', 6); h.karma(2); h.stat('health', -1); return 'Lagu P. Ramlee sampai tengah malam. Jiran jadi kawan baik!'; } },
    ],
  },
  {
    // Power and the envelope: a civil servant or an elected one is offered a bribe (takdir.js:
    // the SPRM comes for a crooked streak).
    id: 'sogokan', min: 24, max: 60, weight: 0.5,
    when: (s) => Boolean(s.job) && (Boolean(JOBS.find((j) => j.id === s.job.id)?.gov) || ['adun', 'menteri'].includes(s.job.id)),
    title: 'Tanda penghargaan',
    text: 'Seorang kontraktor meninggalkan sampul surat tebal di atas meja anda. "Sekadar tanda terima kasih atas kerjasama," katanya, sambil menyebut tender yang akan dibuka minggu depan.',
    choices: [
      { label: 'Terima tanda penghargaan', do: (h) => { const rm = h.int(20, 60) * 1000; h.money(rm); h.path('licik', 12); h.karma(-10); h.stat('happy', 2); return `Isinya *${h.rm(rm)}*. Tender itu jatuh kepada kontraktor tersebut.`; } },
      { label: 'Pulangkan dengan tegas', do: (h) => { h.path('tadbir', 5); h.karma(6); h.stat('happy', 2); return 'Anda pulangkan sampul itu tanpa membukanya. Integriti tidak boleh dibeli.'; } },
      { label: 'Lapor kepada SPRM', do: (h) => { h.path('tadbir', 8); h.karma(8); h.stat('happy', -2); h.stat('smarts', 1); return 'SPRM memasang perangkap. Kontraktor itu ditahan, dan anda dipuji kerana berani.'; } },
    ],
  },
  {
    id: 'derma-darah', min: 18, max: 60,
    title: 'Kempen derma darah',
    text: 'Ada kempen derma darah di dewan berdekatan.',
    choices: [
      { label: 'Derma darah', do: (h) => { h.stat('health', -2); h.karma(8); h.stat('happy', 5); h.remember('penderma', 0.8); return 'Dapat biskut, air kotak dan rasa bangga.'; } },
      { label: 'Lain kali', do: (h) => { h.stat('happy', -1); return 'Anda lalu sahaja di depan dewan.'; } },
      { label: 'Daftar sebagai penderma organ', do: (h) => { h.karma(6); h.stat('happy', 3); h.stat('smarts', 1); return 'Kad ikrar penderma organ kini dalam dompet anda.'; } },
    ],
  },
  // ---------- Ages with few events of their own: 5 to 6, 25 to 39, 60 to 74 ----------
  {
    id: 'hari-sukan-tadika', min: 5, max: 6,
    title: 'Hari sukan tadika',
    text: 'Padang sekolah penuh bendera kecil. Giliran anda berlari dalam acara bawa guli dalam sudu.',
    choices: [
      { label: 'Lari sekuat hati', do: (h) => { h.stat('health', 3); if (h.chance(0.5)) { h.stat('happy', 6); return 'Guli tak jatuh langsung! Anda dapat pingat plastik emas.'; } h.stat('happy', -2); return 'Guli bergolek di tengah jalan. Anda kutip dan habiskan juga larian itu.'; } },
      { label: 'Berhenti, tolong kawan yang jatuh', do: (h) => { h.karma(4); h.stat('happy', 2); return 'Anda tak menang, tapi cikgu umumkan nama anda sebagai peserta paling baik hati.'; } },
      { label: 'Malu, duduk di tepi padang', do: (h) => { h.stat('happy', -3); h.stat('smarts', 1); return 'Anda perhatikan semua acara dari bawah khemah, dan hafal siapa menang setiap satu.'; } },
    ],
  },
  {
    id: 'gigi-susu', min: 5, max: 6,
    title: 'Gigi susu tercabut',
    text: 'Gigi depan anda goyang sejak minggu lepas. Pagi ini, semasa makan roti, ia tercabut!',
    choices: [
      { label: 'Simpan bawah bantal', do: (h) => { h.stat('happy', 4); return 'Esok paginya ada syiling di bawah bantal. Ajaib!'; } },
      { label: 'Tunjuk kepada satu kelas', do: (h) => { h.stat('happy', 3); h.stat('looks', -1); return 'Satu kelas ketawa melihat senyuman rongak anda. Anda pun ketawa sama.'; } },
      { label: 'Rajin gosok gigi selepas ini', do: (h) => { h.stat('health', 2); h.stat('smarts', 1); return 'Cikgu tadika tunjuk cara gosok gigi yang betul. Gigi baharu nanti mesti dijaga.'; } },
    ],
  },
  {
    id: 'kad-jemputan', min: 25, max: 35, when: single,
    title: 'Kad jemputan bertimbun',
    text: 'Tiga kad jemputan kahwin sampai minggu ini. Kawan-kawan sebaya semuanya sudah berumah tangga.',
    choices: [
      { label: 'Hadir semua, bergembira', do: (h) => { h.money(-300); h.stat('happy', 4); return 'Nasi minyak tiga hujung minggu berturut-turut. Gembira melihat kawan bahagia.'; } },
      { label: 'Hadir, sedia jawab "Bila lagi?"', do: (h) => { h.money(-100); h.stat('happy', -3); h.stat('smarts', 1); return '"Bila lagi?" ditanya dua puluh kali. Anda senyum dan jawab, "Doakan."'; } },
      { label: 'Hantar hadiah dalam talian', do: (h) => { h.money(-150); h.stat('happy', -1); h.karma(1); return 'Hadiah sampai tepat pada masanya. Anda tonton siaran langsung majlis dari rumah.'; } },
    ],
  },
  {
    id: 'kerja-dari-rumah', min: 25, max: 45, when: (s) => employed(s) && !JOBS.find((x) => x.id === s.job.id).partTime,
    title: 'Kerja dari rumah',
    text: 'Majikan anda menawarkan kerja dari rumah dua hari seminggu.',
    choices: [
      { label: 'Terima, kurang masa dalam jem', do: (h) => { h.stat('happy', 4); h.stat('health', 2); return 'Dua jam sehari tidak lagi habis dalam kesesakan jalan raya.'; } },
      { label: 'Tetap ke tempat kerja, mahu dilihat', do: (h) => { h.stat('happy', -2); h.stat('smarts', 2); h.path('pimpin', 2); return 'Anda antara yang terawal sampai. Pengurus mula mengenali nama anda.'; } },
      { label: 'Guna masa terluang untuk kursus', do: (h) => { h.stat('smarts', 3); h.stat('happy', -1); return 'Masa perjalanan kini masa belajar. Sijil pertama anda siap dalam enam bulan.'; } },
    ],
  },
  {
    id: 'reunion', min: 28, max: 39,
    title: 'Majlis jumpa semula kawan sekolah',
    text: 'Kumpulan sembang kelas lama berbunyi tanpa henti: majlis jumpa semula sepuluh tahun selepas SPM.',
    choices: [
      { label: 'Hadir dan berbual', do: (h) => { h.money(-150); h.stat('happy', 5); return 'Gelak tawa sampai restoran hendak tutup. Ada yang berubah, ada yang sama sahaja.'; } },
      { label: 'Hadir, tapi asyik membandingkan diri', do: (h) => { h.money(-150); h.stat('happy', -5); h.stat('smarts', 1); return 'Kereta mereka, rumah mereka, jawatan mereka. Pulang dengan hati yang berat.'; } },
      { label: 'Tolong menganjurkannya', do: (h) => { h.path('pimpin', 3); h.karma(3); h.stat('happy', 2); return 'Dewan, katering dan cenderahati: semua anda uruskan. Semua orang berterima kasih.'; } },
    ],
  },
  {
    id: 'senam-warga-emas', min: 60, max: 74,
    title: 'Kelas senam warga emas',
    text: 'Persatuan penduduk membuka kelas senam pagi untuk warga emas di dewan taman.',
    choices: [
      { label: 'Sertai setiap pagi', do: (h) => { h.stat('health', 4); h.stat('happy', 3); h.habit('fitness', 5); return 'Lutut berbunyi, tapi kawan baharu ramai. Badan terasa lebih ringan.'; } },
      { label: 'Berjalan sendiri di taman', do: (h) => { h.stat('health', 2); h.stat('happy', 1); return 'Tiga pusingan taman setiap pagi, sambil mendengar radio.'; } },
      { label: 'Lebih selesa berehat di rumah', do: (h) => { h.stat('health', -2); h.stat('happy', 1); return 'Kopi pagi di beranda dan surat khabar. Badan pula makin kaku.'; } },
    ],
  },
  {
    id: 'telefon-pintar', min: 60, max: 74,
    title: 'Telefon pintar baharu',
    text: 'Bank kini mahu semua urusan dibuat melalui aplikasi. Telefon pintar baharu anda penuh dengan ikon yang belum difahami.',
    choices: [
      { label: 'Belajar daripada jiran muda', do: (h) => { h.stat('smarts', 3); h.stat('happy', 2); return 'Seminggu kemudian, anda sudah pandai bayar bil dan membuat panggilan video.'; } },
      { label: 'Tetap beratur di kaunter bank', do: (h) => { h.stat('happy', -1); h.stat('smarts', -1); return 'Barisan panjang, tapi anda lebih percaya kepada kerani bank.'; } },
      { label: 'Tekan pautan "hadiah" dalam mesej', do: (h) => { const rm = h.int(10, 50) * 100; h.money(-rm); h.stat('happy', -6); h.stat('smarts', 2); return `Pautan itu palsu. *${h.rm(rm)}* lesap dari akaun. Pengajaran yang mahal.`; } },
    ],
  },
  {
    id: 'impian-warga-emas', min: 55, max: 74, when: (s) => s.money >= 20000,
    title: (s) => (s.eth === 'melayu' ? 'Menunaikan umrah' : 'Percutian impian'),
    text: (s) => (s.eth === 'melayu' ? 'Agensi pelancongan menawarkan pakej umrah. Sudah lama anda menyimpan hajat ini.' : 'Sebuah agensi menawarkan pakej melancong ke tempat yang sudah lama anda impikan.'),
    choices: [
      { label: 'Pergi tahun ini', do: (h) => { h.money(-12000); h.stat('happy', 10); h.karma(4); return 'Perjalanan yang tidak akan dilupakan. Anda pulang dengan hati yang tenang.'; } },
      { label: 'Simpan dahulu untuk hari tua', do: (h) => { h.stat('happy', -2); h.habit('saving', 5); return 'Wang itu kekal dalam simpanan. Hajat itu masih menunggu.'; } },
      { label: 'Dermakan sebahagian kepada yang memerlukan', do: (h) => { h.money(-5000); h.karma(8); h.stat('happy', 3); return 'Separuh simpanan itu membina telaga di sebuah kampung. Hajat anda boleh menunggu.'; } },
    ],
  },
  {
    id: 'pesara-mengajar', min: 60, max: 74, when: (s) => s.retired,
    title: 'Diminta mengajar',
    text: 'Pusat komuniti mencari sukarelawan pesara untuk mengajar kelas percuma kepada budak-budak taman.',
    choices: [
      { label: 'Terima, ajar setiap minggu', do: (h) => { h.karma(6); h.stat('happy', 4); h.stat('smarts', 1); return 'Budak-budak memanggil anda "Cikgu". Hidup terasa bermakna semula.'; } },
      { label: 'Tolak, mahu berehat', do: (h) => { h.stat('happy', 2); h.stat('health', 1); return 'Anda sudah bekerja seumur hidup. Kini masa untuk diri sendiri.'; } },
      { label: 'Ajar dalam talian dari rumah', do: (h) => { h.stat('smarts', 2); h.stat('happy', 2); h.karma(3); return 'Skrin kecil, tapi pelajarnya datang dari serata negeri.'; } },
    ],
  },
];

export const eventById = (id) => EVENTS.find((e) => e.id === id);
