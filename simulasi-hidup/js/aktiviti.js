// Hikayat Warga: the activities on the Aktiviti tab, once a year each. The healthy ones help
// slowly; the temptations please at once and send the bill later (a habit, an injury, a fine),
// and a few can end a life. The tab doesn't say which is which: it groups them by what they are
// (ACTIVITY_GROUPS), with only a plain hint and the price, and the player learns from the diary
// and the stats. Nothing here imports the engine: a new activity is just another object.
//
//   id        unique (the once-a-year mark is `aktiviti:<id>`)
//   group     where the tab lists it (ACTIVITY_GROUPS: what it is, not what it does)
//   kind      healthy or a temptation (ACTIVITY_KINDS; for the reader and the tests, not shown)
//   name, hint  what the row says, plainly: no benefit or risk in the words (`melayu:
//             { name, hint }` in place of them for a Melayu life)
//   cost      RM for an adult (the family pays under 18)
//   min, max  the ages it is open to (max optional)
//   gives     what it is good for, in words; `risk` what it may cost (needed for a risky kind);
//             neither is shown: they say what `run` does, for whoever writes the next one
//   hide(s)   true: not offered to this life at all (4D for a Muslim)
//   need(s)   why it is out of reach now ('' if it isn't): a motorcycle, say
//   run(h, s) the effect, through the same helpers as the events and KESAN (h.stat, h.habit,
//             h.money, h.bill (an adult pays), h.karma, h.log, h.chance, h.int, h.pick, h.smoke,
//             h.raise, h.rm, h.checkUp, h.fatal, …; see helpers in life.js). Returns the toast's
//             words for an outcome worth a word (an injury, a win), or nothing for "<name>: selesai".

/**
 * The groups on the Aktiviti tab, in order: by what an activity is, never by what it does, so
 * the good and the bad sit side by side.
 */
export const ACTIVITY_GROUPS = [
  { id: 'riadah', title: 'Sukan dan riadah' },
  { id: 'makan', title: 'Makan dan minum' },
  { id: 'diri', title: 'Diri dan penampilan' },
  { id: 'hiburan', title: 'Hiburan dan percutian' },
  { id: 'wang', title: 'Wang dan gaya hidup' },
  { id: 'masyarakat', title: 'Ilmu dan masyarakat' },
];

/** The kinds of activity: healthy or a temptation (never shown: for the reader and the tests). */
export const ACTIVITY_KINDS = [
  { id: 'sihat', title: 'Sihat' },
  { id: 'risiko', title: 'Godaan' },
];

const hasKapcai = (s) => s.owned.vehicles.some((v) => v.id === 'kapcai');

export const ACTIVITIES = [
  {
    id: 'klinik', group: 'diri', kind: 'sihat', name: 'Klinik kesihatan', hint: 'Jumpa doktor untuk pemeriksaan', cost: 50, min: 0, gives: 'Kesihatan',
    run(h, s) {
      h.stat('health', h.int(8, 15));
      h.log('Anda buat pemeriksaan kesihatan di klinik. Badan rasa lebih segar.');
      h.checkUp('Pemeriksaan di klinik');
    },
  },
  {
    id: 'tidur', group: 'diri', kind: 'sihat', name: 'Tidur awal tanpa telefon', hint: 'Lapan jam setiap malam', cost: 0, min: 8, gives: 'Kesihatan, Kepintaran',
    run(h, s) { h.stat('health', 4); h.stat('smarts', 1); h.stat('happy', 2); h.log('Telefon di luar bilik, tidur sebelum pukul sebelas. Pagi-pagi rasa segar.'); },
  },
  {
    id: 'baca', group: 'masyarakat', kind: 'sihat', name: 'Perpustakaan awam', hint: 'Buku, majalah dan surat khabar', cost: 0, min: 6, gives: 'Kepintaran',
    run(h, s) { h.stat('smarts', h.int(3, 6)); h.log('Anda habiskan petang membaca di perpustakaan awam.'); },
  },
  {
    id: 'gim', group: 'riadah', kind: 'sihat', name: 'Gimnasium dan joging', hint: 'Angkat berat dan joging di taman tasik', cost: 80, min: 13, gives: 'Kesihatan, Rupa',
    run(h, s) { h.habit('fitness', 6); h.stat('health', 6); h.stat('looks', 4); h.log('Anda bersenam di gimnasium dan berjoging di taman tasik.'); },
  },
  {
    id: 'futsal', group: 'riadah', kind: 'sihat', name: 'Futsal bersama kawan', hint: 'Dua jam di gelanggang', cost: 15, min: 10, max: 55, gives: 'Kesihatan, Kebahagiaan', risk: 'Kecederaan',
    run(h, s) {
      h.habit('fitness', 5);
      h.stat('happy', 5);
      if (h.chance(0.1)) {
        h.stat('health', -8);
        h.bill(300);
        h.log('Futsal malam Jumaat berakhir dengan *ligamen lutut terseliuh*. Sebulan bertongkat.', 'sedih');
        return 'Lutut terseliuh!';
      }
      h.stat('health', 4);
      h.log('Futsal dua jam bersama kawan-kawan. Berpeluh, ketawa, dan teh ais selepas itu.');
    },
  },
  {
    id: 'mendaki', group: 'riadah', kind: 'sihat', name: 'Mendaki bukit', hint: 'Bukit Broga atau Gunung Datuk', cost: 30, min: 12, max: 75, gives: 'Kesihatan, Kebahagiaan', risk: 'Terjatuh',
    run(h, s) {
      const hill = h.pick(['Bukit Broga', 'Gunung Datuk', 'Bukit Gasing', 'Gunung Ledang', 'Bukit Tabur']);
      if (s.age >= 50 && h.chance(0.004)) {
        h.fatal(`Serangan jantung ketika mendaki ${hill}.`);
        return 'Serangan jantung.';
      }
      if (h.chance(0.06)) {
        h.stat('health', -10);
        h.log(`Turun dari ${hill} dalam gelap, anda *tergelincir* di laluan licin. Buku lali bengkak.`, 'sedih');
        return 'Terjatuh!';
      }
      h.habit('fitness', 7);
      h.stat('health', 4);
      h.stat('happy', 4);
      h.log(`Mendaki ${hill} sebelum subuh. Matahari terbit di atas awan.`, 'baik');
    },
  },
  {
    id: 'masak', group: 'makan', kind: 'sihat', name: 'Masak di rumah', hint: 'Bekal dan masakan sendiri', cost: 0, min: 15, gives: 'Kesihatan, Simpanan',
    run(h, s) {
      h.habit('sugar', -8);
      h.habit('saving', 5);
      h.stat('health', 2);
      if (s.age >= 18) h.money(600);
      h.log('Setahun kurang makan luar: bekal ke tempat kerja, masak hujung minggu. Jimat *RM600*.');
    },
  },
  {
    id: 'ibadat', group: 'masyarakat', kind: 'sihat', name: 'Rumah ibadat', hint: 'Sembahyang dan aktiviti komuniti', melayu: { name: 'Kuliah di masjid', hint: 'Solat berjemaah dan kuliah maghrib' }, cost: 0, min: 7, gives: 'Kebahagiaan, Karma',
    run(h, s) {
      h.stat('happy', 5);
      h.karma(4);
      h.log(s.eth === 'melayu' ? 'Anda kerap ke masjid untuk solat berjemaah dan kuliah maghrib. Hati tenang.' : 'Anda kerap ke rumah ibadat dan aktiviti komunitinya. Hati tenang.');
    },
  },
  {
    id: 'sedekah', group: 'masyarakat', kind: 'sihat', name: 'Sedekah dan kebajikan', hint: 'Bantu rumah anak yatim', cost: 100, min: 10, gives: 'Kebahagiaan',
    run(h, s) { h.karma(8); h.stat('happy', 7); h.log('Anda menderma kepada rumah anak yatim. Hati terasa tenang.'); },
  },
  {
    id: 'sukarelawan', group: 'masyarakat', kind: 'sihat', name: 'Sukarelawan', hint: 'Mangsa banjir dan bank makanan', cost: 0, min: 15, gives: 'Kebahagiaan, Karma',
    run(h, s) {
      h.karma(7);
      h.stat('happy', 5);
      h.stat('health', -2);
      h.log(h.pick([
        'Anda membersihkan rumah mangsa banjir di Kelantan. Lumpur setinggi lutut, tapi senyuman mereka berbaloi.',
        'Anda membungkus makanan di bank makanan komuniti setiap hujung minggu.',
        'Anda mengajar tuisyen percuma untuk anak-anak PPR.',
      ]), 'baik');
    },
  },
  {
    id: 'kursus', group: 'wang', kind: 'sihat', name: 'Kursus kemahiran', hint: 'Kelas atas talian atau bengkel', cost: 400, min: 18, gives: 'Kepintaran',
    run(h, s) {
      h.stat('smarts', 5);
      if (s.job && h.chance(0.3)) {
        h.raise(0.03);
        h.log('Sijil kursus kemahiran anda dipuji bos. *Gaji naik 3%.*', 'wang');
        return 'Gaji naik!';
      }
      h.log(`Anda tamat kursus ${h.pick(['analisis data', 'pemasaran digital', 'bahasa Mandarin', 'pengurusan projek', 'kimpalan', 'masakan'])}. Sijil ditambah dalam resume.`);
    },
  },
  {
    id: 'urut', group: 'diri', kind: 'sihat', name: 'Urut tradisional', hint: 'Tukang urut di kampung', cost: 120, min: 25, gives: 'Kesihatan, Kebahagiaan',
    run(h, s) { h.stat('health', 3); h.stat('happy', 5); h.log('Sejam di tangan tukang urut. Urat-urat yang tegang terasa longgar.'); },
  },
  {
    id: 'cuti', group: 'hiburan', kind: 'sihat', name: 'Cuti dalam negara', hint: 'Pulau atau tanah tinggi', cost: 850, min: 16, gives: 'Kebahagiaan',
    run(h, s) { h.stat('happy', 15); h.stat('health', 2); h.log(`Anda bercuti ke ${h.pick(['Langkawi', 'Cameron Highlands', 'Pulau Redang', 'Bukit Fraser', 'Kundasang'])}.`, 'baik'); },
  },
  {
    id: 'luar-negara', group: 'hiburan', kind: 'sihat', name: 'Melancong ke luar negara', hint: 'Tiket kapal terbang dan hotel', cost: 6500, min: 18, gives: 'Kebahagiaan', need: (s) => (s.bankrupt ? 'Muflis' : ''),
    run(h, s) {
      h.stat('happy', 25);
      h.karma(3);
      const places = ['Jepun', 'Turki', 'Korea', 'Eropah', 'New Zealand'];
      h.log(`Anda melancong ke ${h.pick(s.eth === 'melayu' ? [...places, 'Mekah untuk umrah'] : places)}. Pengalaman tak dapat dilupakan!`, 'baik');
    },
  },

  // Sport for every taste and age: the body, and a little of the looks.
  {
    id: 'berenang', group: 'riadah', kind: 'sihat', name: 'Berenang', hint: 'Kolam renang awam', cost: 20, min: 6, gives: 'Kesihatan, Rupa',
    run(h, s) {
      h.habit('fitness', 6);
      h.stat('health', 5);
      h.stat('looks', 2);
      h.log(s.age < 13 ? 'Setiap Sabtu ke kolam renang awam. Kini anda boleh berenang tanpa pelampung!' : 'Dua puluh pusingan kolam setiap minggu. Bahu lebih tegap, nafas lebih panjang.');
    },
  },
  {
    id: 'badminton', group: 'riadah', kind: 'sihat', name: 'Badminton', hint: 'Gelanggang dewan komuniti', cost: 40, min: 8, max: 70, gives: 'Kesihatan, Kebahagiaan', risk: 'Kecederaan',
    run(h, s) {
      h.habit('fitness', 5);
      h.stat('happy', 4);
      if (h.chance(0.05)) {
        h.stat('health', -6);
        h.bill(200);
        h.log('Lompat untuk smash, mendarat senget: *buku lali terseliuh*. Dua minggu berjalan terhencot-hencot.', 'sedih');
        return 'Buku lali terseliuh!';
      }
      h.stat('health', 4);
      h.log('Badminton dua kali seminggu di dewan komuniti. Smash anda makin tajam.');
    },
  },
  {
    id: 'zumba', group: 'riadah', kind: 'sihat', name: 'Senamrobik dan zumba', hint: 'Kelas petang di dewan orang ramai', cost: 50, min: 15, gives: 'Kesihatan, Rupa, Kebahagiaan',
    run(h, s) {
      h.habit('fitness', 5);
      h.stat('health', 4);
      h.stat('looks', 2);
      h.stat('happy', 3);
      h.log('Kelas zumba setiap petang Selasa dan Khamis. Muzik kuat, peluh mencurah, ketawa sepanjang kelas.');
    },
  },
  {
    id: 'silat', group: 'riadah', kind: 'sihat', name: 'Seni mempertahankan diri', hint: 'Taekwondo, wushu atau karate', melayu: { name: 'Silat di gelanggang', hint: 'Latihan malam bersama guru silat' }, cost: 100, min: 7, max: 60, gives: 'Kesihatan, Rupa, Karma',
    run(h, s) {
      h.habit('fitness', 5);
      h.stat('health', 3);
      h.stat('looks', 2);
      h.karma(2);
      h.log(s.eth === 'melayu'
        ? 'Setahun berlatih silat di gelanggang. Langkah lebih teratur, dan guru selalu berpesan: ilmu untuk mempertahankan diri, bukan untuk menunjuk.'
        : 'Setahun berlatih seni mempertahankan diri. Badan lebih tangkas, fikiran lebih tenang.');
    },
  },
  {
    id: 'yoga', group: 'riadah', kind: 'sihat', name: 'Yoga dan regangan', hint: 'Kelas pagi di taman', cost: 60, min: 16, gives: 'Kesihatan, Kebahagiaan',
    run(h, s) {
      h.habit('fitness', 3);
      h.stat('health', 4);
      h.stat('happy', 4);
      h.log(s.age >= 60 ? 'Regangan pagi di taman bersama kawan-kawan pesara. Lutut dan pinggang kurang sengal.' : 'Yoga setiap pagi Ahad di taman. Badan lebih lentur, fikiran lebih lapang.');
    },
  },
  {
    id: 'basikal', group: 'riadah', kind: 'sihat', name: 'Berbasikal', hint: 'Laluan basikal hujung minggu', cost: 0, min: 8, max: 75, gives: 'Kesihatan, Kebahagiaan', risk: 'Terjatuh',
    run(h, s) {
      h.habit('fitness', 5);
      h.stat('happy', 3);
      if (h.chance(0.04)) {
        h.stat('health', -6);
        h.log('Tayar tergelincir di atas pasir di selekoh. *Siku dan lutut luka*, basikal calar.', 'sedih');
        return 'Terjatuh!';
      }
      h.stat('health', 4);
      h.log(`Berbasikal setiap pagi Sabtu di ${h.pick(['Putrajaya', 'tepi Sungai Melaka', 'Taman Tasik Titiwangsa', 'laluan kampung', 'Pantai Batu Feringghi'])}.`);
    },
  },
  {
    id: 'berkebun', group: 'riadah', kind: 'sihat', name: 'Berkebun', hint: 'Cili, serai dan sayur di halaman', cost: 50, min: 10, gives: 'Kebahagiaan, Kesihatan',
    run(h, s) {
      h.habit('fitness', 2);
      h.stat('health', 2);
      h.stat('happy', 5);
      h.log('Kebun kecil di halaman: cili, serai, kangkung dan pandan. Jiran pun dapat merasa.');
    },
  },

  // Eating and drinking: what goes on the plate, every day.
  {
    id: 'buah-sayur', group: 'makan', kind: 'sihat', name: 'Buah dan sayur setiap hari', hint: 'Pasar tani setiap minggu', cost: 400, min: 12, gives: 'Kesihatan, Rupa',
    run(h, s) {
      h.habit('sugar', -6);
      h.stat('health', 5);
      h.stat('looks', 2);
      h.log('Setiap Ahad ke pasar tani: ulam-ulaman, sayur hijau dan buah-buahan tempatan. Kulit pun nampak berseri.');
    },
  },
  {
    id: 'air-kosong', group: 'makan', kind: 'sihat', name: 'Air kosong sahaja', hint: 'Botol air ke mana-mana', cost: 0, min: 8, gives: 'Kesihatan, Rupa',
    run(h, s) {
      h.habit('sugar', -10);
      h.stat('health', 3);
      h.stat('looks', 1);
      h.log('Setahun tanpa air manis: botol air kosong ke mana-mana. Mula-mula susah, lama-lama terbiasa.');
    },
  },

  // Grooming and care: how one looks and feels.
  {
    id: 'gunting', group: 'diri', kind: 'sihat', name: 'Gunting rambut dan dandanan', hint: 'Kedai gunting atau salon', cost: 30, min: 6, gives: 'Rupa',
    run(h, s) {
      h.stat('looks', 3);
      h.stat('happy', 2);
      h.log(s.gender === 'L' ? 'Gunting rambut kemas setiap bulan di kedai gunting hujung taman.' : 'Rambut dipotong dan didandan di salon setiap bulan. Rasa lebih yakin.');
    },
  },
  {
    id: 'kulit', group: 'diri', kind: 'sihat', name: 'Penjagaan kulit', hint: 'Pencuci muka, pelembap dan pelindung matahari', cost: 300, min: 14, gives: 'Rupa',
    run(h, s) {
      h.stat('looks', 4);
      h.stat('health', 1);
      h.log('Pencuci muka pagi dan malam, pelembap, dan pelindung matahari sebelum keluar. Jerawat makin berkurang.');
    },
  },
  {
    id: 'gigi', group: 'diri', kind: 'sihat', name: 'Klinik pergigian', hint: 'Cuci dan tampal gigi', cost: 80, min: 3, gives: 'Kesihatan, Rupa',
    run(h, s) {
      h.stat('health', 3);
      h.stat('looks', 3);
      h.log(s.age < 13 ? 'Doktor gigi bagi pelekat bintang kerana anda berani. Gigi dicuci dan disalut fluorida.' : 'Gigi dicuci, karang dibuang, satu lubang ditampal. Senyum lebih yakin.');
    },
  },
  {
    id: 'kaunselor', group: 'diri', kind: 'sihat', name: 'Jumpa kaunselor', hint: 'Sesi bersama kaunselor berdaftar', cost: 300, min: 13, gives: 'Kebahagiaan',
    run(h, s) {
      h.stat('happy', 10);
      h.stat('health', 2);
      h.log(s.age < 18 ? 'Beberapa sesi dengan kaunselor sekolah. Lega dapat meluahkan apa yang terbuku.' : 'Beberapa sesi dengan kaunselor. Belajar cara mengurus tekanan, tidur pun lebih lena.');
    },
  },

  // Learning and the community.
  {
    id: 'bahasa', group: 'masyarakat', kind: 'sihat', name: 'Kelas bahasa', hint: 'Bahasa Inggeris, Arab, Mandarin atau Jepun', cost: 300, min: 10, gives: 'Kepintaran',
    run(h, s) {
      const lang = h.pick(['Inggeris', 'Arab', 'Mandarin', 'Jepun', 'Korea', 'Tamil']);
      h.stat('smarts', 5);
      h.stat('happy', 1);
      h.log(`Setahun kelas bahasa ${lang} dua kali seminggu. Kini boleh berbual ringkas.`);
    },
  },
  {
    id: 'catur', group: 'masyarakat', kind: 'sihat', name: 'Catur dan teka silang kata', hint: 'Kelab catur di dewan komuniti', cost: 0, min: 8, gives: 'Kepintaran, Kebahagiaan',
    run(h, s) {
      h.stat('smarts', 4);
      h.stat('happy', 2);
      if (s.age >= 60) h.stat('health', 1); // a mind kept busy
      h.log(s.age >= 60 ? 'Setiap pagi, catur di kedai kopi dan silang kata surat khabar. Otak tak sempat berkarat.' : h.pick(['Kelab catur setiap Jumaat malam. Langkah anda makin sukar dibaca lawan.', 'Kelab catur setiap Jumaat malam. Anda masuk pertandingan peringkat daerah!']));
    },
  },
  {
    id: 'muzik', group: 'hiburan', kind: 'sihat', name: 'Belajar alat muzik', hint: 'Gitar, piano atau kompang', cost: 200, min: 7, gives: 'Kebahagiaan, Kepintaran, Rupa',
    run(h, s) {
      const what = h.pick(['gitar', 'piano', 'kompang', 'biola', 'gendang']);
      h.stat('smarts', 3);
      h.stat('happy', 5);
      h.stat('looks', 1);
      h.log(`Setahun belajar ${what}. Kini boleh bermain beberapa lagu di majlis keluarga.`);
    },
  },
  {
    id: 'gotong-royong', group: 'masyarakat', kind: 'sihat', name: 'Gotong-royong', hint: 'Bersihkan kawasan taman perumahan', cost: 0, min: 10, gives: 'Karma, Kebahagiaan',
    run(h, s) {
      h.karma(5);
      h.stat('happy', 3);
      h.habit('fitness', 2);
      h.log('Gotong-royong bersihkan longkang dan potong rumput di taman. Lepas itu makan bihun goreng beramai-ramai.');
    },
  },

  // The temptations: fun now, a price later.
  {
    id: 'mamak', group: 'makan', kind: 'risiko', name: 'Lepak mamak sampai pagi', hint: 'Roti canai, teh tarik dan bola', cost: 40, min: 15, gives: 'Kebahagiaan', risk: 'Gula, Kesihatan',
    run(h, s) {
      h.stat('happy', 6);
      h.habit('sugar', 8);
      h.habit('fitness', -2);
      h.stat('health', -2);
      h.log('Lepak mamak sampai pukul tiga pagi, tonton bola dengan geng. Teh tarik gelas ketiga.');
    },
  },
  {
    id: 'air-manis', group: 'makan', kind: 'risiko', name: 'Boba dan kopi ais', hint: 'Segelas setiap petang', cost: 1500, min: 10, gives: 'Kebahagiaan', risk: 'Gula',
    run(h, s) {
      h.stat('happy', 5);
      h.habit('sugar', 15);
      h.habit('saving', -3);
      h.log('Setahun, segelas boba atau kopi ais gula aren setiap petang. Lebih 300 gelas.');
    },
  },
  {
    id: 'bufet', group: 'makan', kind: 'risiko', name: 'Bufet sepuasnya', hint: 'Bufet hotel dan bazar Ramadan', cost: 150, min: 10, gives: 'Kebahagiaan', risk: 'Gula, Keracunan makanan',
    run(h, s) {
      h.stat('happy', 7);
      h.habit('sugar', 10);
      if (h.chance(0.08)) {
        h.stat('health', -8);
        h.log('Malamnya, perut memulas: *keracunan makanan*. Dua hari di wad kecemasan.', 'sedih');
        return 'Keracunan makanan!';
      }
      h.stat('health', -3);
      h.log('Tiga pinggan, dua mangkuk pencuci mulut. Kenyang sampai tak boleh bangun.');
    },
  },
  {
    id: 'game', group: 'hiburan', kind: 'risiko', name: 'Main game sampai subuh', hint: '"Satu perlawanan lagi..."', cost: 0, min: 10, gives: 'Kebahagiaan', risk: 'Kesihatan, Kepintaran',
    run(h, s) {
      h.stat('happy', 6);
      h.stat('health', -3);
      h.stat('smarts', -2);
      h.habit('fitness', -3);
      h.log(s.age < 18
        ? 'Main game sampai subuh setiap hujung minggu. Di kelas, mata terkatup-katup.'
        : 'Main game sampai subuh. Di tempat kerja, kopi tiga cawan pun tak menolong.');
    },
  },
  {
    id: 'shopping', group: 'wang', kind: 'risiko', name: 'Shopping jualan 11.11', hint: 'Beg berjenama dan barang tular', cost: 2500, min: 18, gives: 'Kebahagiaan, Rupa', risk: 'Hutang',
    run(h, s) {
      h.stat('happy', 8);
      h.stat('looks', 3);
      h.habit('saving', -8);
      h.habit('debt', 10);
      h.log('Troli penuh pada jualan 11.11, ditambah beg berjenama "sebab layak". Kotak-kotak bertimbun di rumah.');
    },
  },
  {
    id: 'pil-kurus', group: 'diri', kind: 'risiko', name: 'Pil kurus dan krim pemutih', hint: 'Produk tular di media sosial', cost: 250, min: 16, gives: 'Rupa', risk: 'Keracunan',
    run(h, s) {
      if (h.chance(0.25)) {
        h.stat('health', -15);
        h.stat('looks', -3);
        h.log('Produk tular itu mengandungi *merkuri dan sibutramin*, yang diharamkan KKM. Kulit melecur, jantung berdebar; anda dirawat di hospital.', 'sedih');
        return 'Keracunan!';
      }
      h.stat('looks', 5);
      h.log('Pil kurus dan krim pemutih dari kedai dalam talian. Nampak berkesan, setakat ini.');
    },
  },
  {
    id: 'vape', group: 'hiburan', kind: 'risiko', name: 'Vape dan rokok', hint: 'Bersama geng selepas kerja', cost: 600, min: 18, gives: 'Kebahagiaan', risk: 'Paru-paru',
    run(h, s) {
      h.stat('happy', 4);
      h.habit('lung', s.smoker ? 18 : 12);
      if (!s.smoker && h.chance(0.35)) {
        h.smoke(true);
        h.log('Asalnya sekadar ikut geng. Kini anda *perokok*: sekotak sehari, vape di poket.', 'sedih');
        return 'Kini perokok.';
      }
      h.log('Asap vape perisa mangga bersama geng. Batuk sedikit pagi-pagi.');
    },
  },
  {
    id: 'judi', group: 'wang', kind: 'risiko', name: 'Judi dalam talian', hint: 'Laman yang iklannya di mana-mana', cost: 500, min: 18, gives: 'Wang (mungkin)', risk: 'Hutang, Polis',
    run(h, s) {
      h.habit('debt', 15);
      h.karma(-2);
      if (h.chance(0.06)) {
        h.money(-5000);
        h.stat('happy', -10);
        h.record();
        h.log('Polis menyerbu sindiket judi dalam talian itu, dan nama anda dalam senarai pemain. *Didenda RM5,000* dan kini ada rekod polis.', 'sedih');
        return 'Didenda RM5,000!';
      }
      if (h.chance(0.35)) {
        const won = h.int(6, 25) * 100;
        h.money(won);
        h.stat('happy', 6);
        h.log(`Menang *${h.rm(won)}* di laman judi dalam talian. Rasa macam nak main lagi...`, 'wang');
        return `Menang ${h.rm(won)}!`;
      }
      const chased = h.chance(0.4) ? h.int(10, 40) * 100 : 0;
      h.money(-chased);
      h.stat('happy', -6);
      h.log(chased ? `Kalah, lalu cuba "kejar balik". Habis lagi *${h.rm(chased + 500)}*.` : 'Kalah RM500 dalam satu malam.', 'sedih');
      return 'Kalah!';
    },
  },
  {
    id: 'ekor', group: 'wang', kind: 'risiko', name: 'Nombor ekor (4D)', hint: 'Kedai berlesen, umur 21 ke atas', cost: 100, min: 21, gives: 'Wang (mungkin)', risk: 'Hutang', hide: (s) => s.eth === 'melayu',
    run(h, s) {
      h.habit('debt', 4);
      if (h.chance(0.04)) {
        const won = h.int(10, 60) * 100;
        h.money(won);
        h.stat('happy', 8);
        h.log(`Nombor tarikh lahir mak kena hadiah! Menang *${h.rm(won)}*.`, 'wang');
        return `Menang ${h.rm(won)}!`;
      }
      h.stat('happy', -2);
      // A near miss now and then: the number that came up is one's own, turned round.
      if (h.chance(0.2)) {
        const mine = []; // four different digits, so the turned number is never the same
        while (mine.length < 4) mine.push(h.pick([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !mine.includes(d))));
        const drawn = [...mine].reverse();
        h.stat('happy', -2);
        h.log(`Nombor yang naik *${drawn.join('')}*, dan anda beli *${mine.join('')}*. Terbalik! Hampir *RM2,500*.`, 'sedih');
        return 'Hampir! Nombor terbalik.';
      }
      h.log('Setahun beli nombor ekor setiap Rabu dan Sabtu. Satu pun tak kena.');
      return 'Tak kena.';
    },
  },
  {
    id: 'lumba', group: 'riadah', kind: 'risiko', name: 'Lumba haram', hint: 'Malam minggu di lebuh raya', cost: 0, min: 16, max: 40, gives: 'Kebahagiaan, Rupa', risk: 'Nyawa, Polis', need: (s) => (hasKapcai(s) ? '' : 'Perlu motosikal'),
    run(h, s) {
      h.karma(-3);
      if (h.chance(0.02)) {
        h.fatal('Maut dalam lumba haram di lebuh raya pada malam minggu.');
        return 'Kemalangan maut.';
      }
      if (h.chance(0.12)) {
        h.stat('health', -25);
        h.bill(3000);
        h.log('Motosikal tergelincir pada kelajuan 140 km/j. *Patah kaki dan tangan*; tiga bulan di wad ortopedik.', 'sedih');
        return 'Kemalangan!';
      }
      if (h.chance(0.1)) {
        h.bill(1000);
        h.stat('happy', -8);
        if (s.age >= 18) h.record();
        h.log(s.age >= 18 ? 'Ops Samseng Jalanan: polis menahan anda. Motosikal disita sementara, *saman RM1,000* dan rekod polis.' : 'Ops Samseng Jalanan: polis menahan anda. Keluarga dipanggil ke balai, dan mereka sangat kecewa.', 'sedih');
        return 'Ditahan polis!';
      }
      h.stat('happy', 10);
      h.stat('looks', 2);
      h.log('Wheelie di lebuh raya pada pukul dua pagi, sorakan geng di tepi jalan. Adrenalin!');
    },
  },
  {
    id: 'suntik', group: 'diri', kind: 'risiko', name: 'Suntikan kecantikan', hint: 'Botox dan filler di spa kecantikan', cost: 2000, min: 21, gives: 'Rupa', risk: 'Jangkitan',
    run(h, s) {
      if (h.chance(0.12)) {
        h.stat('health', -10);
        h.stat('looks', -5);
        h.bill(1500);
        h.log('Spa itu rupanya tiada doktor bertauliah. Muka *bengkak dan dijangkiti kuman*; seminggu di hospital.', 'sedih');
        return 'Jangkitan!';
      }
      h.stat('looks', 7);
      h.stat('happy', 3);
      h.log('Suntikan botox dan filler di spa kecantikan. Garis halus hilang, buat masa ini.');
    },
  },
  {
    id: 'diet-ekstrem', group: 'makan', kind: 'risiko', name: 'Diet ekstrem', hint: 'Puasa jus dan teh detoks tular', cost: 200, min: 16, gives: 'Rupa', risk: 'Kesihatan',
    run(h, s) {
      h.stat('looks', 4);
      if (h.chance(0.2)) {
        h.stat('health', -10);
        h.log('Seminggu hanya minum jus dan teh detoks. Anda *pengsan* di tempat kerja; doktor kata gastrik dan kekurangan gula darah.', 'sedih');
        return 'Pengsan!';
      }
      h.stat('health', -4);
      h.log('Diet jus dan teh detoks dari media sosial. Turun lima kilo, tapi badan selalu lemah.');
    },
  },
  {
    id: 'minuman-tenaga', group: 'makan', kind: 'risiko', name: 'Minuman tenaga', hint: 'Tin demi tin untuk berjaga malam', cost: 500, min: 15, gives: 'Kepintaran', risk: 'Gula, Jantung',
    run(h, s) {
      h.stat('smarts', 2);
      h.habit('sugar', 10);
      if (h.chance(0.06)) {
        h.stat('health', -12);
        h.bill(400);
        h.log('Tin keempat malam itu, jantung *berdebar kencang* dan dada sesak. Dibawa ke unit kecemasan.', 'sedih');
        return 'Jantung berdebar!';
      }
      h.stat('health', -3);
      h.log(s.age < 25 ? 'Minuman tenaga setiap malam peperiksaan. Mata terbuka, tapi tangan menggeletar.' : 'Minuman tenaga untuk siapkan kerja lewat malam. Kerja siap, tidur pula hilang.');
    },
  },
];
