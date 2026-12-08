// Hikayat Warga: the world a life is lived in. Names, places, schools, jobs, things to buy and
// the everyday lines of the diary. No rules here (life.js), no page (main.js).
//
// Text marks a word to stand out with *stars*; the page turns them bold (and escapes the rest).

export const STATES = [
  'Selangor', 'Kuala Lumpur', 'Johor', 'Pulau Pinang', 'Perak', 'Kelantan', 'Terengganu',
  'Pahang', 'Kedah', 'Negeri Sembilan', 'Melaka', 'Perlis', 'Sabah', 'Sarawak',
];

/**
 * Each group's given names and the second half of a full name. A Malay name may start with a
 * title a father passes to his children (HEREDITARY_TITLES: Wan, Nik).
 */
export const ETHNICITIES = [
  {
    id: 'melayu',
    name: 'Melayu',
    male: [
      'Ahmad Danial', 'Muhammad Amirul', 'Wan Hafiz', 'Nik Faris', 'Khairul Azhar', 'Haziq Aiman', 'Luqman Hakim', 'Irfan Zikri',
      'Adam Haikal', 'Aiman Hakimi', 'Amir Hamzah', 'Ariff Iskandar', 'Danish Harith', 'Faiz Syahmi', 'Hafiz Izzat', 'Hakim Rayyan',
      'Ikmal Hisham', 'Izzat Danish', 'Mikhail Yusuf', 'Muhammad Adib', 'Muhammad Aqil', 'Muhammad Fahmi', 'Muhammad Syafiq', 'Nabil Hakimi',
      'Naim Zulkarnain', 'Rayyan Mikail', 'Syahmi Irfan', 'Umar Mukhriz', 'Zafran Hakim', 'Zarif Aiman', 'Ammar Zikry', 'Fakhrul Razi',
      'Afiq Syazwan', 'Shahrul Nizam', 'Firdaus Hakim', 'Hariz Danial', 'Iqbal Hazim', 'Hazwan Rizal', 'Wan Aiman', 'Nik Amir',
    ],
    female: [
      'Nur Aisyah', 'Siti Khadijah', 'Wan Nurul', 'Puteri Balqis', 'Nurin Jazlina', 'Farah Nabila', 'Intan Suraya', 'Anis Sofea',
      'Nur Iman', 'Aina Sofia', 'Alya Maisarah', 'Aleesya Humaira', 'Ain Najwa', 'Batrisyia Qistina', 'Damia Hana', 'Dhia Irdina',
      'Erina Adriana', 'Hana Syakirah', 'Irdina Safiya', 'Izzah Nadhirah', 'Nur Syafiqah', 'Nur Hidayah', 'Nur Amirah', 'Nurul Izzati',
      'Qistina Aulia', 'Sofia Hani', 'Syahirah Aqilah', 'Wardah Insyirah', 'Zahra Aleesya', 'Nur Fatihah', 'Aqilah Husna', 'Husna Afiqah',
      'Laila Najihah', 'Siti Aminah', 'Nadia Hanim', 'Wan Aisyah', 'Nik Nurul', 'Nik Amalina',
    ],
    // Patronymic: bin/binti and the father's first name.
    fathers: [
      'Abdullah', 'Ismail', 'Razak', 'Othman', 'Yusof', 'Ibrahim', 'Hassan', 'Kamal', 'Ahmad', 'Rahman', 'Zainal', 'Kamaruddin',
      'Azman', 'Rosli', 'Hamzah', 'Salleh', 'Hashim', 'Zulkifli', 'Mokhtar', 'Jamaluddin', 'Shamsul', 'Mohd Nor', 'Rashid', 'Sulaiman',
    ],
    patronymic: ['bin', 'binti'],
  },
  {
    id: 'cina',
    name: 'Cina',
    male: [
      'Jason', 'Kevin', 'Brandon', 'Darren', 'Bryan', 'Alvin', 'Wei Jie', 'Jun Hao', 'Wei Liang', 'Zhi Hao', 'Jia Hao', 'Kah Wai',
      'Chee Keong', 'Ethan', 'Ryan', 'Marcus', 'Nicholas', 'Jayden', 'Aaron', 'Gavin', 'Desmond', 'Edmund', 'Terence', 'Shawn',
      'Kai Wen', 'Hong Wei', 'Boon Keat', 'Kok Leong', 'Yong Sheng', 'Jun Jie', 'Hao Ran', 'Ming Hui', 'Wai Kit', 'Zhen Yu',
    ],
    female: [
      'Michelle', 'Chloe', 'Rachel', 'Hui Min', 'Jia Yi', 'Mei Ling', 'Tiffany', 'Xin Yi', 'Jasmine', 'Vivian', 'Joanne', 'Charmaine',
      'Sharon', 'Celine', 'Natalie', 'Karen', 'Pei Shan', 'Li Ying', 'Yee Ling', 'Wen Qi', 'Hui Xin', 'Shu Fen', 'Siew Mei', 'Kah Yan',
      'Zi Ying', 'Yu Xuan', 'Sze Ying', 'Jing Wen', 'Angeline', 'Crystal', 'Phoebe', 'Sophia',
    ],
    surnames: [
      'Tan', 'Lim', 'Lee', 'Wong', 'Chong', 'Ng', 'Chan', 'Yap', 'Ong', 'Teh', 'Goh', 'Low',
      'Chin', 'Chua', 'Leong', 'Khoo', 'Foo', 'Liew', 'Koh', 'Cheah', 'Loh', 'Yeoh', 'Teoh', 'Lau',
    ],
  },
  {
    id: 'india',
    name: 'India',
    male: [
      'Arvind', 'Pravin', 'Kishore', 'Dinesh', 'Viknesh', 'Suresh', 'Harish', 'Thinesh', 'Ashwin', 'Kavin', 'Karthik', 'Ganesh',
      'Rajesh', 'Ravi', 'Vinod', 'Yuvan', 'Sanjay', 'Naveen', 'Prakash', 'Tharshan', 'Kumaresan', 'Mugilan', 'Sivanesh', 'Logesh',
      'Jeevan', 'Hari', 'Rishi', 'Vikram', 'Darshan', 'Saravanan', 'Kesavan', 'Thanabalan', 'Kugan', 'Thivyan',
    ],
    female: [
      'Priya', 'Kavitha', 'Divya', 'Shalini', 'Anusha', 'Deepa', 'Nisha', 'Thivya', 'Kalaivani', 'Shanthi', 'Revathi', 'Pavithra',
      'Sangeetha', 'Yamini', 'Haritha', 'Keerthana', 'Lavanya', 'Meena', 'Nandhini', 'Preethi', 'Sharmila', 'Tharani', 'Vasanthi', 'Janani',
      'Kowsalya', 'Malar', 'Ramya', 'Swetha', 'Indra', 'Geetha', 'Logeswari', 'Saraswathy',
    ],
    fathers: [
      'Subramaniam', 'Rajan', 'Krishnan', 'Nathan', 'Muthu', 'Ganesan', 'Ramasamy', 'Sivakumar', 'Murugan', 'Raju', 'Selvaraj', 'Arumugam',
      'Balakrishnan', 'Gopal', 'Maniam', 'Perumal', 'Velu', 'Kandasamy', 'Chandran', 'Ravichandran', 'Annamalai', 'Govindasamy', 'Shanmugam',
    ],
    patronymic: ['a/l', 'a/p'],
  },
  {
    id: 'borneo',
    name: 'Bumiputera Sabah/Sarawak',
    male: [
      'Sylvester', 'Gabriel', 'Maximus', 'Ferdinand', 'Kelvin', 'Aloysius', 'Jude', 'Ronny', 'Joseph', 'Dominic', 'Benedict', 'Ignatius',
      'Augustine', 'Christopher', 'Raymond', 'Rodney', 'Jeffery', 'Melvin', 'Nelson', 'Clement', 'Bernard', 'Justin', 'Patrick', 'Herman',
      'Wilfred', 'Jackson', 'Rayner', 'Edwin', 'Mathew', 'Jimmy', 'Lawrence', 'Ricky',
    ],
    female: [
      'Clarissa', 'Vanessa', 'Jacqueline', 'Stacy', 'Marsha', 'Felicia', 'Bernadette', 'Evelyn', 'Juliana', 'Rosalind', 'Agnes', 'Christine',
      'Florence', 'Gracie', 'Jenny', 'Joyce', 'Lucy', 'Magdalene', 'Monica', 'Nancy', 'Rosemary', 'Theresa', 'Veronica', 'Winnie',
      'Yvonne', 'Angela', 'Doris', 'Elvina', 'Fiona', 'Melissa', 'Rita', 'Sheila',
    ],
    surnames: [
      'Matius', 'Lajim', 'Guntavid', 'Bujang', 'Janting', 'Kedit', 'Mojuntin', 'Saging', 'Jalong', 'Linggi', 'Nyandang', 'Ugak',
      'Gimbang', 'Lasimbang', 'Sompotan', 'Dusing', 'Sigau', 'Unggang', 'Langgu', 'Majalang',
    ],
  },
];

/** Titles at the start of a Malay name that a father passes to his sons and daughters. */
export const HEREDITARY_TITLES = ['Wan', 'Nik'];

export const CLASSES = ['B40', 'M40', 'T20'];

/** Money a family starts a child off with, by class. */
export const START_MONEY = { B40: 200, M40: 2500, T20: 15000 };

export const PARENT_JOBS = {
  B40: ['peniaga pasar malam', 'pemandu lori', 'kerani', 'pembantu tadbir', 'tukang jahit', 'pekebun'],
  M40: ['pensyarah UiTM', 'jurutera', 'guru kanan', 'pegawai bank', 'jururawat', 'juruteknik'],
  T20: ['pengarah syarikat', 'pakar bedah', 'ahli perniagaan hartanah', 'peguam', 'arkitek'],
};

export const UITM_CAMPUSES = [
  'UiTM Shah Alam', 'UiTM Puncak Alam', 'UiTM Lendu', 'UiTM Seri Iskandar', 'UiTM Permatang Pauh',
  'UiTM Segamat', 'UiTM Dungun', 'UiTM Machang', 'UiTM Kota Kinabalu', 'UiTM Samarahan',
];

/** Who UiTM takes: Bumiputera only (Melayu, and Bumiputera Sabah/Sarawak). */
export const UITM_ETH = ['melayu', 'borneo'];

/** The other public universities, for everyone else. */
export const PUBLIC_UNIS = [
  'Universiti Malaya', 'Universiti Kebangsaan Malaysia', 'Universiti Sains Malaysia',
  'Universiti Putra Malaysia', 'Universiti Teknologi Malaysia', 'Universiti Utara Malaysia',
  'Universiti Malaysia Sabah', 'Universiti Malaysia Sarawak',
];

/** Private universities in Malaysia, open to all. */
export const PRIVATE_UNIS = [
  "Taylor's University", 'Sunway University', 'Universiti Tunku Abdul Rahman (UTAR)',
  'Multimedia University (MMU)', 'UCSI University', 'Asia Pacific University (APU)',
  'INTI International University', 'Universiti Teknologi PETRONAS', 'Management and Science University (MSU)',
  'SEGi University', 'Universiti Kuala Lumpur (UniKL)', 'Monash University Malaysia',
];

/** How much easier a private university is to get into than a public one (smarts points). */
export const PRIVATE_EASIER = 15;

/** What can be studied after SPM: `minSmarts` to be offered it (at a public university), `years` to finish. */
/**
 * SPM: nine subjects, the four core ones and then a stream (science for the sharper students).
 * The religion paper is Pendidikan Islam for Muslims, Pendidikan Moral for everyone else.
 */
export const SPM_CORE = ['Bahasa Melayu', 'Bahasa Inggeris', 'Matematik', 'Sejarah'];
export const SPM_SCIENCE = ['Fizik', 'Kimia', 'Biologi', 'Matematik Tambahan'];
export const SPM_ARTS = ['Sains', 'Geografi', 'Kesusasteraan Melayu', 'Pendidikan Seni Visual'];
export const SPM_ACCOUNTS = ['Sains', 'Prinsip Perakaunan', 'Ekonomi', 'Perniagaan'];
/** The Form 4 streams, chosen at 16 (an event); without a choice, smarts decide. */
export const STREAMS = { sains: 'Sains Tulen', akaun: 'Perakaunan', sastera: 'Sastera' };
/** Grades from the best, each with the lowest mark that earns it; C and better is a credit. */
export const SPM_GRADES = [
  ['A+', 90], ['A', 80], ['A-', 75], ['B+', 70], ['B', 65], ['C+', 60], ['C', 50], ['D', 45], ['E', 40], ['G', 0],
];
/** University (public or private) needs at least this many credits (C or better). */
export const UNI_CREDITS = 3;
/**
 * A public university is harder: UPU takes an application with a chance that grows with the A's
 * and B's (A+ to B), PUBLIC_BASE with none, PUBLIC_PER_AB more for each, up to PUBLIC_MAX. An
 * appeal (rayuan) wins the place back with APPEAL_SHARE of that chance.
 */
export const PUBLIC_BASE = 0.05;
export const PUBLIC_PER_AB = 0.11;
export const PUBLIC_MAX = 0.95;
export const APPEAL_SHARE = 0.5;
/**
 * A diploma (and UiTM's Pra-Diploma before one) needs `credits` credits (C or better) with
 * Bahasa Melayu and Matematik among them (`creditIn`), and a pass (E or better) in Sejarah
 * (`passIn`). A diploma straight from SPM (UPU) is for the top scorers: `topAB` A's and B's too.
 */
export const DIPLOMA = { credits: 3, creditIn: ['Bahasa Melayu', 'Matematik'], passIn: ['Sejarah'], topAB: 5 };
/** A degree (Ijazah, public or private) needs UNI_CREDITS credits with Bahasa Melayu among them,
 * and a pass (E or better) in Sejarah. */
export const DEGREE = { credits: 3, creditIn: ['Bahasa Melayu'], passIn: ['Sejarah'] };
/** A Bumiputera with lower grades (PRA_MAX_AB A's and B's at most: 3C, 4D and the like) who meets
 * the diploma's basics may be offered UiTM's Pra-Diploma. */
export const PRA_MAX_AB = 2;
export const PRA_CHANCE = 0.6;
/** A's for a full scholarship. */
export const SCHOLAR_A = 7;

export const COURSES = [
  // A diploma (`diploma`): DIPLOMA's entry rules, and from UPU only for a top scorer.
  { id: 'dpp', name: 'Diploma Pengajian Perniagaan', field: 'Perniagaan', years: 3, minSmarts: 40, diploma: true },
  { id: 'dsk', name: 'Diploma Sains Komputer', field: 'IT', years: 3, minSmarts: 50, diploma: true },
  { id: 'kej', name: 'Ijazah Kejuruteraan', field: 'Kejuruteraan', years: 4, minSmarts: 68 },
  { id: 'akn', name: 'Ijazah Perakaunan', field: 'Perakaunan', years: 4, minSmarts: 70 },
  { id: 'kom', name: 'Ijazah Komunikasi & Media', field: 'Media', years: 3, minSmarts: 55 },
  { id: 'snb', name: 'Ijazah Seni Bina', field: 'Seni Bina', years: 4, minSmarts: 64 },
  { id: 'law', name: 'Ijazah Undang-Undang', field: 'Undang-Undang', years: 4, minSmarts: 76 },
  { id: 'tesl', name: 'Ijazah Pendidikan (TESL)', field: 'Pendidikan', years: 4, minSmarts: 66 },
  // Medicine: only for the Sains Tulen stream (`stream`), and only from SPM (not an heir's).
  { id: 'mbbs', name: 'Ijazah Perubatan', field: 'Perubatan', years: 5, minSmarts: 85, stream: 'sains' },
];

/**
 * Jobs: monthly `salary` (RM) to start, `degree` needed or not, `minSmarts` the interview looks
 * for (the chance of a yes is in peluang.js). Optional: `gov` (a civil servant: LPPSA, security
 * vetting), `front` (at a counter: looks count), `finance` (CTOS is checked), `capital` (one's own
 * business: the money to start it), `company` (a director: not while bankrupt), `gig` (an app's
 * work: no interview of the age), `needs`, `entryMax` (the oldest age a newcomer is taken, for any
 * applicant). A civil service post takes no one past GOV_ENTRY_MAX (life.js: jobBlock), newcomer or
 * civil servant moving post: two years before the retirement at 60, as SPA rules a serving
 * officer's move (a direct appointment has no upper age of its own). An employer is ever less keen
 * from 45 (peluang.js).
 */
export const GOV_ENTRY_MAX = 57;
export const JOBS = [
  { id: 'rider', title: 'Penghantar Makanan', org: 'Ekonomi gig', salary: 2200, degree: false, minSmarts: 15, gig: true },
  { id: 'barista', title: 'Barista', org: 'Kafe tempatan', salary: 2000, degree: false, minSmarts: 20, front: true },
  { id: 'burger', title: 'Usahawan Burger', org: 'Gerai tepi jalan', salary: 2800, degree: false, minSmarts: 25, capital: 3000 },
  { id: 'kerani', title: 'Pembantu Tadbir', org: 'Pejabat kerajaan', salary: 2300, degree: false, minSmarts: 40, gov: true },
  { id: 'jurujual', title: 'Jurujual Kereta', org: 'Bilik pameran kereta', salary: 3400, degree: false, minSmarts: 45, front: true },
  { id: 'staf-uitm', title: 'Pegawai Tadbir UiTM', org: 'UiTM', salary: 4200, degree: true, minSmarts: 58, gov: true },
  { id: 'cikgu', title: 'Guru Sekolah Menengah', org: 'Sekolah kerajaan', salary: 4100, degree: true, minSmarts: 60, gov: true, entryMax: 40 },
  { id: 'jurutera', title: 'Jurutera Projek', org: 'Syarikat pembinaan', salary: 5200, degree: true, minSmarts: 68 },
  { id: 'dev', title: 'Jurutera Perisian', org: 'Syarikat teknologi, Cyberjaya', salary: 6400, degree: true, minSmarts: 70 },
  { id: 'pensyarah', title: 'Pensyarah UiTM', org: 'UiTM', salary: 5800, degree: true, minSmarts: 74, gov: true },
  { id: 'akauntan', title: 'Akauntan', org: 'Firma audit, Kuala Lumpur', salary: 6000, degree: true, minSmarts: 74, finance: true },
  { id: 'ptd', title: 'Pegawai Tadbir & Diplomatik', org: 'Perkhidmatan awam', salary: 5500, degree: true, minSmarts: 80, gov: true },
  { id: 'prof', title: 'Profesor Madya UiTM', org: 'UiTM', salary: 9500, degree: true, minSmarts: 88, needs: 'pensyarah', gov: true },
  { id: 'startup', title: 'Pengasas Syarikat Pemula', org: 'Sendirian Berhad', salary: 11000, degree: true, minSmarts: 80, capital: 30000, company: true },
  // Part-time (`partTime`): from 18, a university student too, some hours a week for a small pay
  // (about RM8 to RM12 an hour); no promotion.
  { id: 'pt-kedai', title: 'Pembantu Kedai (Sambilan)', org: 'Kedai serbaneka 24 jam', salary: 800, degree: false, minSmarts: 10, partTime: true },
  { id: 'pt-acara', title: 'Krew Acara (Sambilan)', org: 'Syarikat pengurusan acara', salary: 700, degree: false, minSmarts: 10, partTime: true },
  { id: 'pt-promoter', title: 'Promoter Pasar Raya (Sambilan)', org: 'Pasar raya', salary: 900, degree: false, minSmarts: 15, partTime: true, front: true },
  { id: 'pt-tuisyen', title: 'Guru Tuisyen (Sambilan)', org: 'Pusat tuisyen', salary: 1000, degree: false, minSmarts: 55, partTime: true },
  // The posts of a future (`destiny`, takdir.js): never on the vacancy list, reached only by a
  // step of that future (or, a coach, after it). `crime`: not a career (no KWSP, never the best post).
  { id: 'usahawan', title: 'Usahawan PKS', org: 'Syarikat sendiri', salary: 8000, degree: false, minSmarts: 40, destiny: 'usahawan' },
  { id: 'tauke', title: 'Pengarah Urusan', org: 'Kumpulan syarikat sendiri', salary: 30000, degree: false, minSmarts: 50, destiny: 'usahawan' },
  { id: 'adun', title: 'Ahli Dewan Undangan Negeri', org: 'Dewan Undangan Negeri', salary: 11000, degree: false, minSmarts: 50, destiny: 'pemimpin' },
  { id: 'menteri', title: 'Menteri', org: 'Kabinet Malaysia', salary: 24000, degree: false, minSmarts: 60, destiny: 'pemimpin' },
  { id: 'pengarah', title: 'Pengarah Jabatan', org: 'Perkhidmatan awam', salary: 14000, degree: true, minSmarts: 75, gov: true, destiny: 'pegawai' },
  { id: 'ksu', title: 'Ketua Setiausaha Kementerian', org: 'Perkhidmatan awam (JUSA)', salary: 22000, degree: true, minSmarts: 80, gov: true, destiny: 'pegawai' },
  { id: 'penyanyi', title: 'Penyanyi Profesional', org: 'Syarikat rakaman', salary: 6000, degree: false, minSmarts: 20, destiny: 'popstar' },
  { id: 'popstar', title: 'Popstar Negara', org: 'Pentas seluruh negara', salary: 25000, degree: false, minSmarts: 25, destiny: 'popstar' },
  { id: 'pempengaruh', title: 'Pempengaruh Media Sosial', org: 'Media sosial', salary: 7000, degree: false, minSmarts: 20, destiny: 'pempengaruh' },
  { id: 'selebriti', title: 'Pempengaruh Ternama', org: 'Sejuta pengikut', salary: 20000, degree: false, minSmarts: 25, destiny: 'pempengaruh' },
  { id: 'scammer', title: 'Ahli Sindiket Penipuan', org: 'Sindiket dalam talian', salary: 9000, degree: false, minSmarts: 30, destiny: 'scammer', crime: true },
  { id: 'ketua-sindiket', title: 'Ketua Sindiket Penipuan', org: 'Sindiket rentas negara', salary: 40000, degree: false, minSmarts: 45, destiny: 'scammer', crime: true },
  { id: 'atlet', title: 'Atlet Kebangsaan', org: 'Majlis Sukan Negara', salary: 5000, degree: false, minSmarts: 20, destiny: 'atlet' },
  { id: 'olimpian', title: 'Atlet Pemenang Pingat Antarabangsa', org: 'Majlis Sukan Negara', salary: 15000, degree: false, minSmarts: 25, destiny: 'atlet' },
  { id: 'jurulatih', title: 'Jurulatih Kebangsaan', org: 'Majlis Sukan Negara', salary: 7000, degree: false, minSmarts: 30, destiny: 'atlet' },
  { id: 'pendakwah', title: 'Pendakwah Televisyen', org: 'Stesen televisyen', salary: 8000, degree: false, minSmarts: 50, destiny: 'pendakwah' },
  { id: 'tokoh', title: 'Tokoh Agama Negara', org: 'Majlis agama', salary: 18000, degree: false, minSmarts: 60, destiny: 'pendakwah' },
  { id: 'houseman', title: 'Pegawai Perubatan Siswazah', org: 'Hospital kerajaan', salary: 4500, degree: true, minSmarts: 80, gov: true, destiny: 'doktor' },
  { id: 'doktor', title: 'Pegawai Perubatan', org: 'Hospital kerajaan', salary: 7000, degree: true, minSmarts: 82, gov: true, destiny: 'doktor' },
  { id: 'pakar', title: 'Doktor Pakar', org: 'Hospital pakar', salary: 20000, degree: true, minSmarts: 85, destiny: 'doktor' },
  { id: 'samseng', title: 'Ahli Kongsi Gelap', org: 'Kongsi gelap', salary: 6000, degree: false, minSmarts: 10, destiny: 'samseng', crime: true },
  { id: 'tauke-geng', title: 'Tauke Kongsi Gelap', org: 'Kongsi gelap', salary: 30000, degree: false, minSmarts: 30, destiny: 'samseng', crime: true },
  { id: 'penulis', title: 'Penulis Sepenuh Masa', org: 'Rumah penerbitan', salary: 3500, degree: false, minSmarts: 55, destiny: 'sasterawan' },
  { id: 'sasterawan', title: 'Sasterawan Negara', org: 'Dewan Bahasa dan Pustaka', salary: 9000, degree: false, minSmarts: 70, destiny: 'sasterawan' },
  { id: 'tukang-masak', title: 'Pemilik Kedai Makan', org: 'Kedai makan sendiri', salary: 3000, degree: false, minSmarts: 15, destiny: 'chef' },
  { id: 'chef', title: 'Chef Restoran', org: 'Restoran terkenal', salary: 6000, degree: false, minSmarts: 25, destiny: 'chef' },
  { id: 'chef-tv', title: 'Chef Selebriti', org: 'Rancangan masakan televisyen', salary: 18000, degree: false, minSmarts: 30, destiny: 'chef' },
  { id: 'penyelidik', title: 'Penyelidik Kanan', org: 'Institut penyelidikan', salary: 9000, degree: true, minSmarts: 78, destiny: 'saintis' },
  { id: 'saintis', title: 'Saintis Terbilang', org: 'Institut penyelidikan', salary: 16000, degree: true, minSmarts: 85, destiny: 'saintis' },
  { id: 'pro-gamer', title: 'Pemain E-sukan Profesional', org: 'Pasukan e-sukan', salary: 5000, degree: false, minSmarts: 30, destiny: 'esukan' },
  { id: 'juara-esukan', title: 'Juara Dunia E-sukan', org: 'Pasukan e-sukan', salary: 15000, degree: false, minSmarts: 35, destiny: 'esukan' },
];

/** Things to buy: `price` RM, yearly `upkeep` RM, and what owning it does to the stats. */
export const VEHICLES = [
  { id: 'kapcai', name: 'Motosikal kapcai', price: 6500, upkeep: 400, happy: 5, looks: 2 },
  { id: 'kecil', name: 'Kereta kecil terpakai', price: 22000, upkeep: 1200, happy: 8, looks: 4 },
  { id: 'hatch', name: 'Hatchback baharu', price: 52000, upkeep: 2200, happy: 12, looks: 7 },
  { id: 'suv', name: 'SUV tempatan', price: 105000, upkeep: 4000, happy: 16, looks: 12 },
  { id: 'sedan', name: 'Sedan sport', price: 150000, upkeep: 5500, happy: 20, looks: 16 },
  { id: 'mpv', name: 'MPV mewah', price: 290000, upkeep: 9500, happy: 26, looks: 22 },
];

export const HOMES = [
  { id: 'flat', name: 'Rumah flat', price: 95000, upkeep: 1800, happy: 10 },
  { id: 'apt', name: 'Pangsapuri', price: 280000, upkeep: 4200, happy: 16 },
  { id: 'teres', name: 'Rumah teres dua tingkat', price: 480000, upkeep: 6500, happy: 24 },
  { id: 'banglo', name: 'Banglo lot tepi', price: 1250000, upkeep: 14000, happy: 34 },
];

export const PARTNER_JOBS = ['pensyarah UiTM', 'guru', 'akauntan', 'jururawat', 'jurutera', 'usahawan kafe', 'pegawai kerajaan', 'pereka grafik'];

/** One quiet line for a year with nothing else in it, by stage of life. */
/**
 * Sudden deaths, as they happen in Malaysia today: the roads (motorcycles above all, the festive
 * balik kampung rush, potholes, lorries, express buses), water (a waterfall's kepala air, the
 * monsoon sea, flash floods), the weather (storms felling trees, lightning, landslides, the
 * heatwave), the body (a heart attack on the futsal court, a stroke, dengue, leptospirosis after a
 * flood), and accidents (a building site, a house fire from a short circuit, a sinkhole, a gas pipe
 * blast, a cobra, a crocodile in Sabah or Sarawak). Each: [cause, from age, to age, weight, fits?].
 */
export const SUDDEN_DEATHS = [
  // A baby, a small child, a child at school, a teenager.
  ['Sindrom kematian mengejut bayi (SIDS) ketika tidur.', 0, 1, 3],
  ['Radang paru-paru (pneumonia) yang melarat.', 0, 5, 2],
  ['Jangkitan kuman dalam darah (sepsis) selepas demam panas.', 0, 12, 1],
  ['Tercekik makanan ketika makan.', 1, 4, 1],
  ['Terjatuh dari tingkap rumah pangsa yang tidak berjeriji.', 1, 6, 1],
  ['Lemas di dalam kolam renang.', 2, 12, 1.5],
  ['Dirempuh kereta ketika melintas jalan ke sekolah.', 6, 17, 1.5],
  ['Kemalangan basikal di jalan kampung.', 6, 15, 1],
  ['Lemas ketika mandi di lombong bersama kawan-kawan.', 8, 25, 2],
  ['Terbabas ketika merempit di jalan raya pada waktu malam.', 14, 25, 3],
  ['Kemalangan motosikal ketika pulang dari kerja.', 18, 70, 5],
  ['Kemalangan jalan raya di lebuh raya ketika balik kampung untuk perayaan.', 18, 85, 3],
  ['Kereta terbabas selepas melanggar lubang di jalan.', 18, 85, 1],
  ['Dirempuh lori yang hilang kawalan di bukit.', 18, 85, 1],
  ['Bas ekspres yang dinaiki terbabas pada waktu malam.', 10, 85, 1],
  ['Lemas di air terjun selepas kepala air datang tiba-tiba.', 8, 55, 2],
  ['Lemas di pantai ketika ombak besar musim tengkujuh.', 8, 60, 1],
  ['Hanyut dalam banjir kilat.', 5, 90, 1],
  ['Rebah akibat serangan jantung ketika bermain futsal.', 22, 60, 2],
  ['Serangan jantung mengejut.', 40, 95, 3],
  ['Strok.', 45, 95, 2],
  ['Demam denggi berdarah.', 5, 90, 1],
  ['Jangkitan leptospirosis (kencing tikus) selepas banjir.', 10, 85, 1],
  ['Strok haba ketika gelombang panas.', 55, 95, 1],
  ['Dihempap pokok tumbang ketika ribut petang.', 10, 85, 1],
  ['Disambar petir di tengah padang.', 10, 70, 0.5],
  ['Tanah runtuh di tapak perkhemahan.', 8, 70, 0.5],
  ['Kemalangan di tapak pembinaan.', 20, 60, 1],
  ['Kebakaran rumah akibat litar pintas.', 5, 95, 1],
  ['Terjatuh ke dalam lubang benam yang tiba-tiba terbuka di kaki lima.', 18, 85, 0.3],
  ['Letupan paip gas berhampiran rumah.', 18, 90, 0.3],
  ['Dipatuk ular tedung di kebun.', 15, 85, 0.3],
  ['Diserang buaya ketika menjala di sungai.', 15, 85, 0.5, (state) => state === 'Sabah' || state === 'Sarawak'],
];
/**
 * Illnesses, after Malaysia's leading causes of death and its commonest long-term conditions,
 * weighed for a man and a woman ([L, P]): heart disease (the first cause of death, more in men),
 * high blood pressure, diabetes and cholesterol (each in roughly one adult in five to three),
 * chronic kidney disease, COPD (mostly men who smoked), TB (still common, and curable), and the
 * cancers that kill most: lung and colorectal (more in men), breast (the first in women),
 * cervix, prostate, and nasopharynx (high among Chinese and the Bidayuh of Sarawak: `eth`
 * multiplies). Each: the age it can start (`from`), health lost a year (`drain`), the yearly
 * chance it kills untreated (`risk`), the yearly chance treatment cures it (`cure`; 0 is for
 * life), what a private hospital charges a year (`cost`; a government hospital charges
 * `govCost`, RM50 unless said), and the cause of death it gives (a list: one picked at random). Optional: `habitRisk(h)`, how
 * the habits (HABITS levels) multiply the chance of getting it; `stages` and `signs` (see STAGE).
 */
/** A heart death, in the words a family would use (one picked each time). */
const HEART = ['Serangan jantung.', 'Serangan jantung ketika tidur.', 'Penyakit jantung koronari.', 'Penyakit jantung iskemia.'];

export const DISEASES = [
  { id: 'darah-tinggi', name: 'Darah tinggi', from: 30, w: [3, 2.5], drain: 1, risk: 0.003, cure: 0, cost: 1200, cause: 'Strok akibat darah tinggi.', habitRisk: (h) => (h.fitness >= 50 ? 0.5 : 1) },
  { id: 'kencing-manis', name: 'Kencing manis', from: 30, w: [3, 3], drain: 1, risk: 0.004, cure: 0, cost: 1500, cause: 'Komplikasi kencing manis.', habitRisk: (h) => 1 + h.sugar / 25 },
  { id: 'kolesterol', name: 'Kolesterol tinggi', from: 30, w: [2.5, 2.5], drain: 1, risk: 0.002, cure: 0, cost: 800, cause: 'Serangan jantung akibat kolesterol tinggi.', habitRisk: (h) => (h.fitness >= 50 ? 0.5 : 1) },
  { id: 'jantung', name: 'Penyakit jantung koronari', from: 40, w: [3, 1.5], drain: 2, risk: 0.012, cure: 0, cost: 30000, cause: HEART, habitRisk: (h) => (1 + h.lung / 20) * (h.fitness >= 50 ? 0.5 : 1) },
  { id: 'buah-pinggang', name: 'Penyakit buah pinggang kronik', from: 45, w: [1.2, 1.2], drain: 2, risk: 0.01, cure: 0, cost: 30000, cause: 'Kegagalan buah pinggang.' },
  { id: 'copd', name: 'Penyakit paru-paru kronik (COPD)', from: 50, w: [1.2, 0.3], drain: 2, risk: 0.015, cure: 0, cost: 3000, cause: 'Penyakit paru-paru obstruktif kronik.', habitRisk: (h) => 1 + h.lung / 20 },
  { id: 'tibi', name: 'Tibi (batuk kering)', from: 18, w: [0.4, 0.2], drain: 5, risk: 0.03, cure: 0.7, cost: 2000, cause: 'Tibi.', stages: 3, signs: ['Batuk berpanjangan lebih dua minggu dan berpeluh waktu malam', 'Batuk berdarah, demam setiap petang dan berat badan turun mendadak'] },
  { id: 'kanser-paru', name: 'Kanser paru-paru', from: 45, w: [0.8, 0.3], drain: 8, risk: 0.2, cure: 0.1, cost: 60000, govCost: 500, cause: 'Kanser paru-paru.', stages: 4, signs: ['Batuk yang tidak sembuh-sembuh dan suara serak', 'Batuk berdarah, sesak nafas dan sakit dada'], habitRisk: (h) => 1 + h.lung / 20 },
  { id: 'kanser-kolorektal', name: 'Kanser kolorektal', from: 40, w: [0.7, 0.5], drain: 6, risk: 0.1, cure: 0.3, cost: 40000, govCost: 500, cause: 'Kanser kolorektal.', stages: 4, signs: ['Tabiat buang air besar berubah dan perut sering kembung', 'Darah dalam najis, berat badan turun dan sentiasa letih'] },
  { id: 'kanser-payudara', name: 'Kanser payudara', from: 30, w: [0, 1.2], drain: 5, risk: 0.07, cure: 0.35, cost: 40000, govCost: 500, cause: 'Kanser payudara.', stages: 4, signs: ['Ada ketulan kecil tanpa rasa sakit di payudara', 'Ketulan makin besar dan kulit payudara berkedut seperti kulit oren'] },
  { id: 'kanser-serviks', name: 'Kanser serviks', from: 30, w: [0, 0.4], drain: 5, risk: 0.08, cure: 0.35, cost: 30000, govCost: 500, cause: 'Kanser serviks.', stages: 4, signs: ['Pendarahan di luar kitaran haid', 'Sakit di bahagian pelvis dan pendarahan berterusan'] },
  { id: 'kanser-prostat', name: 'Kanser prostat', from: 55, w: [0.5, 0], drain: 4, risk: 0.05, cure: 0.35, cost: 35000, govCost: 500, cause: 'Kanser prostat.', stages: 4, signs: ['Kerap bangun kencing waktu malam dan aliran lemah', 'Sakit tulang belakang dan darah dalam air kencing'] },
  { id: 'kanser-nasofarinks', name: 'Kanser nasofarinks', from: 35, w: [0.25, 0.1], eth: { cina: 3, borneo: 2 }, drain: 6, risk: 0.1, cure: 0.3, cost: 40000, govCost: 500, cause: 'Kanser nasofarinks.', stages: 4, signs: ['Hidung berdarah sedikit dan sebelah telinga terasa tersumbat', 'Ketulan di leher makin besar dan sakit kepala berterusan'] },
];
/**
 * TB and the cancers (`stages`) creep up in stages. They start with a warning sign (`signs[0]`)
 * and stay hidden until a doctor sees them (Jumpa doktor, the clinic, the check-up at 40).
 * Untreated, they move on a stage most years and the signs get worse (`signs[1]`). The risk of
 * death grows with the stage and is none in the first, so the sign always comes first. The
 * chance of a cure falls as the stage rises. Indexed by stage (1 to 4; TB has 3).
 */
export const STAGE = {
  advance: { none: 0.55, kerajaan: 0.15, swasta: 0.08, pakar: 0.04 },
  risk: [0, 0, 0.5, 1.2, 2.2],
  cure: [0, 2.2, 1.3, 0.6, 0.15],
  drain: [0, 0.3, 0.6, 1, 1.5],
  check: 50, // RM, a clinic visit about the signs (free under 18)
  // A clinic doctor may take an early sign for nothing serious (found: `found[stage]`); a
  // consultant (doktor pakar, berpengalaman) runs every test and never misses it, for more.
  found: [0, 0.6, 0.8, 0.95, 1],
  checkPakar: 600, // RM, a specialist's examination (also paid by the family under 18)
};
/**
 * How treatment changes an illness's yearly risk and cure, its health at once, and its price
 * (`times` the disease's private `cost`; a government hospital charges `govCost`). A consultant,
 * experienced in the illness, cures most and costs most.
 */
export const TREATMENT = {
  kerajaan: { risk: 0.6, cure: 1, health: 4 },
  swasta: { risk: 0.35, cure: 1.5, health: 8, times: 1 },
  pakar: { risk: 0.2, cure: 2, health: 12, times: 2.5 },
};
/** Death in old age without a known illness, by the leading causes for a man and a woman (a list: one picked). */
export const OLD_AGE_CAUSES = [
  ['Radang paru-paru (pneumonia).', [3, 3.5]],
  [HEART, [4, 3]],
  ['Strok.', [2, 2.5]],
  ['Meninggal dunia dengan tenang kerana sakit tua.', [2, 2.5]],
];

/**
 * Habits, hidden counters (0 to 100) that choices move year by year and that come due later in
 * life (the rules in kesan.js): sugar (kencing manis from 40, a lost foot from 65), lungs (heart
 * and lung disease from 50, a hard road past 75), debt (a CTOS/CCRIS blacklist that blocks loans
 * and weighs on happiness), fitness (an active old age) and saving (a T20 retiree from 55). The
 * Aktiviti tab shows each (Pemantau gaya hidup) as its level only, with no word on what moves
 * it: the player finds out. A new habit is one more entry here: `bad` (a high level hurts) or not, `warn` (where it starts to),
 * `start` (a newborn's level, 0 if left out) and `drift(s)` (how much it moves on its own each
 * year).
 */
export const HABITS = [
  { id: 'sugar', name: 'Gula', bad: true, warn: 40, drift: () => -2 },
  { id: 'lung', name: 'Paru-paru', bad: true, warn: 35, drift: (s) => (s.smoker ? 6 : -1) },
  { id: 'debt', name: 'Hutang', bad: true, warn: 50, drift: (s) => (s.loan > 0 || s.money < 0 ? -1 : -4) },
  { id: 'fitness', name: 'Kecergasan', bad: false, warn: 50, start: 20, drift: (s) => (s.age >= 30 ? -2 : -1) },
  { id: 'saving', name: 'Disiplin kewangan', bad: false, warn: 50, drift: () => -1 },
];
/** Loans: a bank's yearly repayment for each RM borrowed (with interest), LPPSA's for civil servants. */
export const LOAN_YEARS = { vehicle: 9, home: 30 };
export const LOAN_RATE = { bank: 1.35, lppsa: 1.15 };

/** The yearly chance of a sudden death by age (none before 5), and how much worse in poor health. */
export const SUDDEN_CHANCE = [[0, 0.002], [4, 0.0005], [12, 0.0003], [17, 0.0012], [29, 0.003], [59, 0.002], [200, 0.003]];
export const SUDDEN_FRAIL = 2;

// Ambient: the diary line for a quiet year, when nothing else was written. A plug-in list: a new
// line is one more entry, no engine change (life.js: ambient).
//
//   { id, min, max, text, once?, when?(s) }
//   min, max  the ages it can be written at (max left out: to the end of a life)
//   text      the words, or (s) => words
//   once      a milestone: written once in a life, and before any other line while it fits
//   when(s)   only when it is true of the life (mother alive, a job, a pet...)
//
// A line is not written again within AMBIENT_MEMORY quiet years. Every age must have lines with
// no `when`, so there is always one to write (tests: ambient).
export const AMBIENT_MEMORY = 6;
const alive = (s, id) => s.family.some((p) => p.id === id && p.alive);
const hasPet = (s) => s.family.some((p) => p.species && p.alive);
const wed = (s) => s.family.some((p) => p.married && p.alive);
const hasCucu = (s) => s.family.some((p) => p.role.startsWith('Anak') && p.alive && p.kids?.length); // life.js childLife
const working = (s) => Boolean(s.job);
const inSchool = (s) => ['rendah', 'menengah'].includes(s.edu?.stage);
export const AMBIENT = [
  // Milestones of the first years.
  { id: 'perkataan-pertama', min: 1, max: 2, once: true, text: 'Belajar sebut perkataan pertama. Semua orang bertepuk tangan.' },
  { id: 'ayat-pertama', min: 3, max: 4, once: true, text: 'Sudah pandai bercakap ayat panjang. Soalan "kenapa?" tak berhenti.' },
  // Small children.
  { id: 'blok', min: 1, max: 4, text: 'Main blok warna-warni di ruang tamu sampai tertidur.' },
  { id: 'susu', min: 1, max: 3, text: 'Tidur lena lepas minum susu suam.' },
  { id: 'kucing-jiran', min: 2, max: 6, text: 'Kenal kucing jiran dan cuba kejar dia satu taman.' },
  { id: 'buai', min: 1, max: 5, when: (s) => alive(s, 'ibu'), text: 'Ibu dodoikan dalam buaian sambil menyanyi lagu lama.' },
  { id: 'taman-permainan', min: 3, max: 8, text: 'Main gelongsor di taman permainan sampai seluar koyak.' },
  { id: 'bapa-dukung', min: 2, max: 6, when: (s) => alive(s, 'bapa'), text: 'Bapa dukung atas bahu masa pergi pasar malam.' },
  // Childhood.
  { id: 'bola-petang', min: 7, max: 12, text: 'Main bola petang dengan kawan sekampung sampai azan Maghrib.' },
  { id: 'aiskrim', min: 5, max: 12, text: 'Beli aiskrim potong di kedai runcit depan rumah.' },
  { id: 'kartun', min: 5, max: 12, when: (s) => alive(s, 'ibu'), text: 'Tengok kartun pagi Sabtu sambil makan bihun goreng mak.' },
  { id: 'galah-panjang', min: 7, max: 12, when: inSchool, text: 'Main galah panjang waktu rehat. Kasut sekolah koyak sikit.' },
  { id: 'basikal', min: 6, max: 12, text: 'Belajar naik basikal. Lutut berbalut seminggu.' },
  { id: 'layang', min: 7, max: 14, text: 'Terbangkan layang-layang di padang. Talinya putus, terbang jauh.' },
  { id: 'hujan', min: 5, max: 12, text: 'Mandi hujan di halaman. Kena marah, tapi berbaloi.' },
  // Teenage years.
  { id: 'teh-tarik', min: 13, max: 17, text: 'Lepak minum teh tarik dan roti canai dengan geng sekolah.' },
  { id: 'kerja-sekolah', min: 13, max: 17, when: inSchool, text: 'Siapkan kerja sekolah sambil dengar lagu kegemaran.' },
  { id: 'badminton', min: 13, max: 30, text: 'Main badminton di dewan orang ramai malam minggu.' },
  { id: 'rambut', min: 13, max: 17, when: inSchool, text: 'Tukar gaya rambut. Cikgu disiplin tak setuju.' },
  { id: 'telefon', min: 13, max: 19, text: 'Berjaga sampai pagi berbalas mesej dengan kawan.' },
  { id: 'pasar-malam', min: 13, max: 60, text: 'Jalan-jalan di pasar malam. Balik dengan air tebu dan sate.' },
  // Adult life.
  { id: 'jem', min: 20, max: 60, when: working, text: 'Tersangkut dalam kesesakan pagi sambil dengar celoteh DJ radio.' },
  { id: 'nasi-lemak', min: 20, max: 60, when: working, text: 'Makan nasi lemak ayam berempah waktu rehat tengah hari.' },
  { id: 'hujan-petang', min: 18, text: 'Hujan petang. Nyaman untuk baring di rumah.' },
  { id: 'balik-kampung', min: 18, max: 70, when: (s) => alive(s, 'ibu'), text: 'Balik kampung hujung minggu. Mak masak gulai kegemaran.' },
  { id: 'kenduri', min: 18, text: 'Pergi kenduri kahwin kawan lama. Makan nasi minyak dua pinggan.' },
  { id: 'mamak', min: 18, max: 50, text: 'Tengok perlawanan bola di kedai mamak sampai lewat malam.' },
  { id: 'cuti-sekolah', min: 25, max: 60, when: wed, text: 'Cuti panjang. Bawa keluarga bercuti ke pantai Timur.' },
  { id: 'kucing-rumah', min: 5, when: hasPet, text: 'Haiwan peliharaan tidur di riba sepanjang petang.' },
  { id: 'gotong-royong', min: 20, text: 'Ikut gotong-royong bersihkan dewan dan longkang taman.' },
  { id: 'bazar', min: 15, text: 'Bazar Ramadan petang. Beli lebih daripada yang mampu dimakan.' },
  // Older age.
  { id: 'kopi-beranda', min: 55, text: 'Minum kopi panas dan biskut kering di beranda pagi-pagi.' },
  { id: 'berkebun', min: 50, text: 'Berkebun tanam bunga dan ulam di halaman rumah.' },
  { id: 'surat-khabar', min: 55, text: 'Baca surat khabar dan berehat dengan keluarga.' },
  { id: 'cucu', min: 50, when: hasCucu, text: 'Cucu datang melawat. Rumah riuh semula.' },
  { id: 'kawan-lama', min: 60, text: 'Jumpa kawan sekolah lama di kedai kopi. Cerita zaman muda.' },
  { id: 'jalan-pagi', min: 60, text: 'Jalan kaki pagi keliling taman sebelum matahari naik.' },
];

/** Pets: names by kind. A dog never comes to a Melayu home (life.js, petKinds). */
export const PET_NAMES = {
  kucing: ['Oyen', 'Tompok', 'Comel', 'Montel', 'Labu', 'Mimi', 'Bulu', 'Belang', 'Si Hitam', 'Putih'],
  anjing: ['Bobby', 'Lucky', 'Max', 'Coco', 'Brownie', 'Snowy', 'Rocky', 'Bella'],
};

/** The debts and their terms (the rules that use them are in kesan.js, the offers in events.js). */
export const DEBT = {
  overdraft: 0.1, // a year's interest and charges on a balance below zero
  carArrears: 2, // years of missed instalments before the car is repossessed
  homeArrears: 3, // and before the house goes to auction (lelong)
  carSale: 0.6, // what a repossessed car fetches at auction, of its value
  homeSale: 0.7, // and a house at lelong
  akpkYears: 5, // an AKPK plan's length (3 with no overdraft, only bank debts)
  alongRate: 2, // a loan shark wants this much back within the year
  alongGrowth: 1.8, // and the debt grows by this each year it isn't paid
  alongRaid: 0.25, // the yearly chance the police break the syndicate (the debt goes with it)
  bankruptAt: 100000, // unsecured debt from which a creditor can make one bankrupt (RM)
  bankruptChance: 0.5, // the yearly chance a creditor files, once over it
  bankruptYears: 3, // years to the automatic discharge
  bankruptCut: 0.1, // the share of a year's pay the Insolvency Department takes
};
