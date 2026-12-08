// What the teacher says in the speech bubble, a few ways for each moment so it doesn't sound like a
// machine. Pure data and one helper (unit-tested in tests/lines.test.mjs).
//
// In a line, {saya} is how the teacher speaks of themselves ("Ustaz" or "Ustazah"), {nama} the
// player's nickname, {surah} a surah's name and {n} a number.

/** The two teachers: who they are, and how each speaks of themselves. */
export const GURU = {
  ustaz: { name: 'Ustaz Anas', saya: 'Ustaz' },
  ustazah: { name: 'Ustazah Aisyah', saya: 'Ustazah' },
};

export const LINES = {
  salam: [
    'Assalamualaikum, {nama}! Jom kita ulang kaji Juz \'Amma hari ini.',
    'Assalamualaikum! Surah mana kita nak ulang hari ini, {nama}?',
    'Assalamualaikum, {nama}. Sedikit setiap hari, lama-lama jadi hafiz!',
  ],
  salamBaru: [
    'Assalamualaikum! {saya} akan uji hafazan Juz \'Amma. Mula dengan surah pendek dahulu ya.',
    'Assalamualaikum, selamat datang! Jom hafal Juz \'Amma bersama {saya}.',
  ],
  mulaSurah: [
    'Bismillah. Hari ini kita ulang Surah {surah}.',
    'Bismillah. Sedia? Kita uji Surah {surah}.',
  ],
  mulaJuz: [
    'Bismillah. Soalan dari serata Juz \'Amma. Sedia?',
    'Bismillah. Kita uji beberapa surah sekali gus.',
  ],
  mulaHarian: [
    'Cabaran Harian! Sepuluh soalan, satu cubaan sahaja. Bismillah.',
    'Soalan hari ini sama untuk semua orang. Bismillah, kita mulakan.',
  ],
  ask: {
    sambung: ['Cuba sambung ayat ini. Apa ayat seterusnya?', 'Selepas ayat ini, ayat apa pula?'],
    dengar: ['Dengar baik-baik. Apa ayat seterusnya?', 'Cuba dengar, kemudian sambung ayatnya.'],
    teka: ['Ayat ini dari surah mana?', 'Cuba teka, ini Surah apa?'],
    isi: ['Ada satu perkataan hilang. Boleh lengkapkan?', 'Lengkapkan ayat ini ya.'],
    susun: ['Perkataan ayat ini bercampur. Susun semula ya.', 'Cuba susun perkataannya mengikut ayat.'],
    padan: ['Padankan setiap satu dengan pasangannya.', 'Cari pasangan masing-masing.'],
    urutan: ['Surah mana dahulu dalam mushaf? Susun ikut urutan.', 'Susun surah ini dari awal ke akhir mushaf.'],
    bilangan: ['Soalan mudah: Surah {surah} ada berapa ayat?', 'Berapa ayat dalam Surah {surah}?'],
    maksud: ['Apa maksud ayat ini?', 'Cuba pilih maksud ayat ini.'],
    tulis: ['Cuba tulis ayat seterusnya.', 'Tulis ayat itu dengan papan kekunci ya.'],
  },
  betul: ['MasyaAllah, tepat!', 'Betul! Bagus sekali.', 'Alhamdulillah, betul!', 'Hebat, ingatan yang kuat!'],
  kombo: ['{n} betul berturut-turut! Teruskan!', 'MasyaAllah, {n} kali betul!'],
  separa: ['Hampir betul! Sikit lagi.', 'Bagus, sebahagiannya betul.'],
  salah: ['Tak apa, kita ulang sama-sama.', 'Belum tepat. Lihat jawapan yang betul ya.', 'Tak apa, cuba ingat lagi lain kali, insya-Allah.'],
  cubaLagi: ['Cuba sekali lagi.', 'Hmm, fikir sekali lagi.'],
  cepat: ['Cepat sikit…', 'Masa hampir habis!'],
  masaTamat: ['Masa tamat. Ini jawapannya.', 'Alamak, masa dah habis. Tengok jawapannya ya.'],
  sambung: [
    'Selamat kembali, {nama}! Kita sambung dengan soalan {n}.',
    'Jom sambung, {nama}. Soalan {n} pula, bismillah.',
  ],
  langkau: ['Tak apa, ini jawapannya. Langkau tolak {n} markah ya.', 'Baik, kita lihat jawapannya dahulu. Langkau tolak {n} markah.'],
  tamat: {
    mumtaz: ['MasyaAllah, Mumtaz! Semoga Allah memberkati hafazanmu.', 'Mumtaz! {saya} bangga dengan {nama}.'],
    'jayyid-jiddan': ['Jayyid Jiddan! Sangat baik, teruskan usaha.', 'Sangat baik! Sikit lagi sampai Mumtaz.'],
    jayyid: ['Jayyid, baik! Ulang sikit lagi, pasti lebih lancar.', 'Baik! Ulang ayat yang tersilap, ya.'],
    maqbul: ['Maqbul, lulus. Jom ulang kaji lagi esok.', 'Lulus! Lagi kerap ulang, lagi kuat ingatan.'],
    ulang: ['Tak apa, setiap huffaz pun bermula begini. Jom ulang sama-sama.', 'Jangan putus asa. Baca dan dengar dahulu, kemudian cuba lagi.'],
  },
  lisanMula: [
    'Bila sedia, tekan butang mikrofon dan mulakan bacaan. {saya} dengar.',
    'Baca dengan tenang ya. Tekan mikrofon bila sedia.',
  ],
  lisanSambung: [
    'Dengar ayat ini, kemudian sambung tiga ayat seterusnya.',
    '{saya} baca dahulu, kemudian {nama} sambung ya.',
  ],
  lisanDengar: ['{saya} sedang dengar…', 'Teruskan, bacaan sedang disemak.'],
  lisanBantu: ['Ayat seterusnya bermula dengan…', 'Ingat? Perkataan seterusnya…'],
  sendiri: [
    'Baca dahulu dari ingatan. Kemudian buka ayat dan tanda perkataan yang tersilap.',
    'Semak sendiri: baca, kemudian tanda mana yang tertinggal.',
  ],
  penutup: ['Semoga Allah mudahkan kita menghafal al-Quran. Amin.', 'Jumpa lagi esok, insya-Allah. Istiqamah ya!'],
};

/** A line for the moment: one of its ways, at random (or by `rng`), with the {…} filled in. */
export function say(list, vars = {}, rng = Math.random) {
  const options = Array.isArray(list) ? list : [String(list ?? '')];
  const line = options[Math.floor(rng() * options.length)] ?? '';
  return line.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
}
