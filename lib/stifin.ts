// STIFIn: 5 mesin kecerdasan (Sensing, Thinking, Intuiting, Feeling, Insting) x kemudi (introvert / extrovert) = 9 personaliti genetik.
// Ringkasan praktis untuk sekolah. Teks bisa disesuaikan oleh Promotor STIFIn CGI.

export type Machine = "Sensing" | "Thinking" | "Intuiting" | "Feeling" | "Insting";
export type Drive = "introvert" | "extrovert";

export type MachineInfo = {
  code: string; name: Machine; brain: string; color: string; tagline: string;
  strengths: string[]; learning: string[]; communicate: string[]; avoid: string[]; roles: string[];
};

export const MACHINES: Record<Machine, MachineInfo> = {
  Sensing: {
    code: "S", name: "Sensing", brain: "Belahan otak kiri bawah (limbik kiri)", color: "#C8102E",
    tagline: "Kecerdasan indera: ingatan kuat, konkret, tekun dan pekerja keras.",
    strengths: ["Daya ingat & hafalan kuat", "Rajin, ulet, tahan banting", "Cepat menguasai keterampilan praktis", "Teliti pada fakta dan detail"],
    learning: ["Belajar dengan melihat contoh nyata lalu praktik", "Pengulangan dan latihan soal bertahap", "Catatan ringkas, poin-poin, kartu hafalan", "Gerak dan aktivitas fisik (tidak duduk terlalu lama)"],
    communicate: ["Bicara konkret, beri contoh dan bukti nyata", "Instruksi langkah demi langkah", "Hargai hasil kerja kerasnya secara spesifik"],
    avoid: ["Penjelasan terlalu abstrak tanpa contoh", "Target yang tidak jelas ukurannya"],
    roles: ["Atlet & bidang kinestetik", "Wirausaha/perdagangan", "Keuangan & administrasi", "Teknisi, kuliner, militer"],
  },
  Thinking: {
    code: "T", name: "Thinking", brain: "Belahan otak kiri atas (neokorteks kiri)", color: "#7A4E9B",
    tagline: "Kecerdasan logika: analitis, sistematis, objektif dan mandiri.",
    strengths: ["Berpikir logis dan runtut", "Pandai menganalisis dan memecahkan masalah", "Objektif dan berpendirian", "Teratur, suka sistem"],
    learning: ["Pahami dulu \"mengapa\" dan alurnya", "Struktur materi yang jelas, peta konsep, skema", "Soal penalaran, eksperimen, teka-teki", "Diberi waktu berpikir sendiri"],
    communicate: ["Beri alasan dan data, bukan sekadar perintah", "Diskusi argumen secara adil", "Hargai kemampuan dan prestasinya"],
    avoid: ["Aturan tanpa alasan", "Tekanan emosional atau drama"],
    roles: ["Ilmuwan & peneliti", "Insinyur, programmer", "Hukum & audit", "Manajer/perencana sistem"],
  },
  Intuiting: {
    code: "I", name: "Intuiting", brain: "Belahan otak kanan atas (neokorteks kanan)", color: "#F2A900",
    tagline: "Kecerdasan indra keenam: kreatif, konseptual, visioner, cepat menangkap pola.",
    strengths: ["Ide-ide orisinal dan kreatif", "Melihat gambaran besar dan masa depan", "Cepat memahami konsep", "Suka kualitas dan keindahan"],
    learning: ["Mulai dari konsep besar, baru detail", "Cerita, visual, analogi, mind map", "Proyek kreatif dan bebas berekspresi", "Variasi metode — mudah bosan dengan hafalan"],
    communicate: ["Ajak membayangkan tujuan dan kemungkinan", "Beri ruang untuk ide-idenya", "Apresiasi keunikan, bukan sekadar nilai"],
    avoid: ["Rutinitas monoton dan drilling berlebihan", "Membatasi kreativitas dengan aturan kaku"],
    roles: ["Desainer, arsitek, seniman", "Penulis & kreator", "Inovator/wirausaha ide", "Ahli strategi, pemasaran"],
  },
  Feeling: {
    code: "F", name: "Feeling", brain: "Belahan otak kanan bawah (limbik kanan)", color: "#2E8B57",
    tagline: "Kecerdasan perasaan: empatik, komunikatif, pandai memengaruhi dan memimpin.",
    strengths: ["Peka terhadap perasaan orang lain", "Komunikatif, pandai membangun hubungan", "Mampu memotivasi dan memimpin", "Kuat di bahasa dan bercerita"],
    learning: ["Suasana hangat dan hubungan baik dengan guru", "Diskusi, kerja kelompok, bermain peran", "Cerita, lagu, presentasi", "Pujian dan dukungan emosional"],
    communicate: ["Sapa perasaannya dulu, baru isi", "Gunakan bahasa positif dan personal", "Libatkan dalam keputusan"],
    avoid: ["Kritik di depan umum", "Suasana dingin, kompetitif dan tanpa apresiasi"],
    roles: ["Pemimpin & motivator", "Guru, psikolog, konselor", "Komunikasi, HR, diplomasi", "Politik & organisasi sosial"],
  },
  Insting: {
    code: "In", name: "Insting", brain: "Otak tengah", color: "#8C6A4F",
    tagline: "Kecerdasan naluri: serba bisa, responsif, mudah beradaptasi dan suka menolong.",
    strengths: ["Serba bisa, cepat tanggap", "Mudah beradaptasi dengan situasi baru", "Berjiwa sosial, suka menolong, cinta damai", "Naluri kuat dalam mengambil keputusan"],
    learning: ["Materi ringkas dan langsung ke inti", "Belajar sambil melakukan, beragam aktivitas", "Mendengar penjelasan dan mengulang dengan kata sendiri", "Suasana tenang dan nyaman"],
    communicate: ["Santai, tulus, tidak menekan", "Beri kepercayaan dan peran membantu", "Jelaskan manfaat nyata"],
    avoid: ["Konflik dan suasana tegang", "Materi bertele-tele"],
    roles: ["Bidang pelayanan & sosial", "Kuliner, kesehatan, keagamaan", "Mediator & penengah", "Pekerjaan yang butuh keluwesan"],
  },
};

export const DRIVES: Record<Drive, { label: string; note: string }> = {
  introvert: { label: "introvert", note: "Kemudi dari dalam: energi tumbuh saat fokus, mendalam dan mandiri. Beri waktu mencerna sebelum diminta tampil." },
  extrovert: { label: "extrovert", note: "Kemudi dari luar: energi tumbuh lewat interaksi, aksi dan tantangan. Beri kesempatan tampil dan bergerak." },
};

const PERSONA: Record<string, string> = {
  Si: "Sensing introvert — pekerja tekun, ingatan kuat, mandiri dan hemat.",
  Se: "Sensing extrovert — energik, sigap, pandai menikmati dan mempraktikkan hasil.",
  Ti: "Thinking introvert — pakar yang mendalam, berprinsip, teliti dan mandiri.",
  Te: "Thinking extrovert — pengelola sistem, tegas, pandai mengatur orang dan proses.",
  Ii: "Intuiting introvert — kreator perfeksionis, ide orisinal dan berkualitas.",
  Ie: "Intuiting extrovert — visioner penggerak, pandai menjual ide dan memulai hal baru.",
  Fi: "Feeling introvert — pemimpin berwibawa, berpengaruh dari kedalaman hubungan.",
  Fe: "Feeling extrovert — komunikator hangat, pandai bergaul dan menggerakkan orang.",
  In: "Insting — serba bisa, penengah yang tulus dan cepat beradaptasi.",
};

export function personaCode(type?: string | null, drive?: string | null) {
  if (!type || !(type in MACHINES)) return null;
  const m = MACHINES[type as Machine];
  if (m.code === "In") return "In";
  return `${m.code}${drive === "introvert" ? "i" : drive === "extrovert" ? "e" : ""}`;
}
export const personaText = (code: string | null) => (code ? PERSONA[code] ?? null : null);

/** Short teaching tip when a teacher of one machine teaches a student of another. */
export function pairingTip(teacher?: string | null, student?: string | null) {
  if (!teacher || !student || !(teacher in MACHINES) || !(student in MACHINES)) return null;
  const s = MACHINES[student as Machine];
  if (teacher === student) return `Mesin sama (${s.name}): gaya mengajar alami pendidik kemungkinan besar cocok. Jaga variasi agar tidak monoton.`;
  return `Pendidik ${teacher} mengajar siswa ${s.name}: sesuaikan cara — ${s.learning[0].toLowerCase()}; ${s.communicate[0].toLowerCase()}.`;
}
