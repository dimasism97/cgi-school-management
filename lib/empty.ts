import { RES } from "./resources";

/** What an empty page says and offers. Plain data, so a server page can hand it to a client list. */
export type EmptyAction = {
  label: string; icon?: string; hint?: string;
  href?: string; /** window event another component listens to */ event?: string;
  /** client components only */ onClick?: () => void; busy?: boolean;
};
export type EmptyInfo = { icon?: string; title: string; text: string; primary?: EmptyAction; more?: EmptyAction[] };

export type Perms = Record<string, { read?: boolean; write?: boolean } | undefined>;
/** a suggestion that is only shown to people who may use it */
type Act = EmptyAction & { read?: string; write?: string };
type Spec = {
  /** how the thing is called in a button; default: singular in lower case */ noun?: string;
  title?: string; text: string;
  /** instead of "Tambah …" */ primary?: Act;
  /** other ways to start; "Impor dari Excel" is added by itself */ more?: Act[];
  /** modules that must have data first, in the order you would fill them */ before?: string[];
  noImport?: boolean;
};

const BULK_BILL: Act = { label: "Buat tagihan SPP semua siswa", hint: "Satu tagihan per siswa aktif, sesuai paketnya", icon: "ReceiptText", href: "/keuangan#bulanan", write: "keuangan" };

const SPEC: Record<string, Spec> = {
  ppdb: {
    text: "Setiap keluarga yang bertanya dicatat di sini, lalu dipantau tahap demi tahap sampai jadi siswa.",
    more: [{ label: "Bagikan link pendaftaran", hint: "Orang tua mengisi sendiri, datanya langsung masuk ke sini", icon: "Link", event: "cgi:share-registration" }],
  },
  siswa: {
    text: "Jadwal, laporan, dan tagihan semuanya memakai data siswa. Jadi, mulai dari sini.",
    more: [{ label: "Ambil dari Papan PPDB", hint: "Calon siswa di tahap Aktif bisa langsung dijadikan siswa", icon: "KanbanSquare", href: "/papan-ppdb", read: "ppdb" }],
  },
  pendidik: { text: "Isi mapel, jenjang, dan jam mengajarnya supaya pendidik bisa dijadwalkan dan mudah dicari." },
  jadwal: {
    noun: "sesi", title: "Belum ada sesi belajar", before: ["siswa", "pendidik"],
    text: "Sesi yang dibuat di sini tampil di Kalender, dan absensinya dipakai untuk menghitung honor pendidik.",
    more: [
      { label: "Buat lewat Kalender", hint: "Klik jam yang kosong, lalu isi siapa dan mapelnya", icon: "CalendarDays", href: "/kalender" },
      { label: "Cari pendidik yang cocok", hint: "Pilih mapel, hari, dan jam. Alasannya ikut ditampilkan", icon: "UserSearch", href: "/cari-pendidik", read: "pendidik" },
    ],
  },
  lokasi: { text: "Learning Center, mitra, atau tempat lain yang dipakai untuk sesi tatap muka." },
  ruang: { before: ["lokasi"], text: "Setelah ruang didaftarkan, sesi tatap muka bisa memesannya, dan dua kegiatan tidak bisa memakai ruang yang sama pada jam yang sama." },
  "pakai-ruang": {
    title: "Belum ada pemakaian ruang", before: ["ruang"], noImport: true,
    text: "Untuk rapat, latihan, atau acara. Sesi belajar muncul sendiri di sini begitu ruangnya dipilih.",
    more: [{ label: "Lihat Papan Ruang", hint: "Ruang mana yang kosong, dan jam berapa", icon: "DoorOpen", href: "/papan-ruang" }],
  },
  "lc-day": { noun: "kegiatan", title: "Belum ada Learning Center Day", text: "Catat tema, klub, dan jumlah yang hadir. Tanggalnya ikut tampil di Kalender." },
  insiden: {
    title: "Belum ada insiden tercatat", primary: { label: "Catat insiden", icon: "Plus", href: "/insiden/new" }, noImport: true,
    text: "Kalau ada kejadian, catat di sini supaya penanganannya dan kabar ke orang tua tidak terlewat.",
  },
  plp: { noun: "PLP", before: ["siswa"], text: "Personal Learning Plan berisi tujuan belajar, strategi, dan peran keluarga untuk setiap siswa." },
  nilai: { before: ["siswa"], text: "Nilai asesmen yang masuk di sini ikut dirangkum saat laporan perkembangan disiapkan." },
  karakter: { before: ["siswa"], text: "Catat perkembangan karakter siswa beserta bukti perilakunya. Hasilnya ikut dirangkum di laporan perkembangan." },
  portofolio: { before: ["siswa"], text: "Simpan karya siswa beserta alasan anak memilihnya. Karya ini ikut dirangkum di laporan perkembangan." },
  laporan: {
    before: ["semester", "siswa"], noImport: true,
    text: "Satu kali klik membuat laporan untuk banyak siswa. Isinya diambil dari nilai, karakter, portofolio, dan absensi.",
    primary: { label: "Siapkan laporan semua siswa", icon: "FileBarChart", href: "/siapkan-laporan" },
    more: [{ label: "Tulis satu laporan", hint: "Untuk satu siswa saja", icon: "Plus", href: "/laporan/new", write: "akademik" }],
  },
  ujian: { title: "Belum ada jadwal ujian", noun: "jadwal ujian", text: "Isi tenggat pendaftaran dan tanggal ujiannya. Keduanya muncul di Kalender dan Dashboard." },
  "peserta-ujian": { noun: "peserta", title: "Belum ada peserta ujian", before: ["ujian", "siswa"], text: "Daftarkan siswa per ujian dan mapel, lalu pantau pembayaran dan status pendaftarannya." },
  tagihan: {
    before: ["siswa", "tarif"],
    text: "Tagihan SPP bisa dibuat sekaligus untuk semua siswa aktif yang sudah punya paket.",
    primary: { ...BULK_BILL, hint: undefined },
    more: [{ label: "Tambah satu tagihan", hint: "Untuk buku, ujian, atau siswa tertentu", icon: "Plus", href: "/tagihan/new", write: "keuangan" }],
  },
  pembayaran: {
    before: ["tagihan"], primary: { label: "Catat pembayaran", icon: "Plus", href: "/pembayaran/new" },
    text: "Pembayaran langsung mengurangi sisa tagihan dan masuk sendiri ke Buku Kas.",
    more: [{ label: "Lihat tagihan yang belum dibayar", hint: "Pilih tagihannya, lalu catat pembayarannya dari sana", icon: "ReceiptText", href: "/tagihan?f_status=belum" }],
  },
  kas: { noun: "transaksi", title: "Belum ada transaksi", text: "Pembayaran SPP masuk sendiri ke sini. Pemasukan dan pengeluaran lain Anda tambahkan." },
  honor: {
    before: ["pendidik"], noImport: true, text: "Honor dihitung dari sesi yang sudah diabsen, dikali tarif per jam pendidik. Hasilnya draf yang disetujui Pimpinan.",
    primary: { label: "Hitung honor dari absensi", icon: "HandCoins", href: "/keuangan#bulanan" },
    more: [{ label: "Tambah satu slip honor", hint: "Untuk honor di luar sesi", icon: "Plus", href: "/honor/new", write: "honor" }],
  },
  tarif: { noun: "paket", title: "Belum ada paket", text: "Paket menentukan SPP per bulan. Pasang di data siswa supaya tagihannya bisa dibuat sekaligus." },
  keluhan: { primary: { label: "Catat keluhan", icon: "Plus", href: "/keluhan/new" }, noImport: true, text: "Kalau ada yang masuk, catat di sini. Targetnya ditanggapi dalam 2 hari dan selesai dalam 7 hari." },
  surat: {
    noun: "surat", title: "Belum ada surat", text: "Untuk surat keluar, kosongkan nomornya. Nomor dibuat otomatis saat disimpan.",
    more: [{ label: "Tulis suratnya di Dokumen", hint: "Editor dengan kop CGI, bisa diekspor ke Word", icon: "FileText", href: "/dokumen", write: "dokumen" }],
  },
  inventaris: { noun: "barang", title: "Belum ada barang", text: "Catat barang, lokasi, dan pemegangnya supaya mudah dicari saat dibutuhkan." },
  "sasaran-mutu": { text: "Tulis sasarannya, target angkanya, dan cara mengukurnya." },
  risiko: { noun: "risiko", title: "Belum ada risiko tercatat", text: "Isi kemungkinan dan dampaknya. Skornya dihitung otomatis." },
  ncr: { noun: "NCR", title: "Belum ada NCR", noImport: true, text: "Ketidaksesuaian dicatat di sini, dari koreksi dan akar penyebab sampai tindakannya efektif." },
  semester: { text: "Laporan, nilai, dan penyalinan jadwal mingguan memakai tanggal semester." },
};

const can = (a: Act, perms: Perms) => (!a.read || !!perms[a.read]?.read) && (!a.write || !!perms[a.write]?.write);
const plain = ({ read: _r, write: _w, ...a }: Act): EmptyAction => a;
const nounOf = (key: string) => SPEC[key]?.noun ?? RES[key].singular.toLowerCase();

/** modules to count before asking someone to add a record of this kind */
export const emptyNeeds = (key: string) => SPEC[key]?.before ?? [];

/** The empty page of a module. `missing`: the first module in `emptyNeeds` that has no data yet. */
export function emptyFor(key: string, perms: Perms, missing?: string | null, back?: string): EmptyInfo {
  const res = RES[key], s = SPEC[key] ?? { text: `Data ${res.title.toLowerCase()} yang ditambahkan akan tampil di sini.` };
  const icon = res.icon, noun = nounOf(key), title = s.title ?? `Belum ada ${noun}`;
  if (!perms[res.module]?.write) return { icon, title, text: `Data ${noun} akan tampil di sini setelah diisi rekan yang mengelolanya. Peran Anda hanya bisa melihat.` };
  if (missing) {
    const m = nounOf(missing), ok = !!perms[RES[missing].module]?.write;
    return {
      icon, title, text: ok ? `Untuk menambah ${noun}, isi data ${m} dulu.` : `Untuk menambah ${noun}, data ${m} harus ada dulu. Minta rekan yang mengelolanya untuk mengisi.`,
      primary: ok ? { label: `Tambah ${m}`, icon: "Plus", href: `/${missing}/new?_return=${back ?? `/${key}`}` } : undefined,
      more: ok ? [{ label: `Impor ${m} dari Excel`, hint: "Kalau datanya sudah ada di file .xlsx atau .csv", icon: "Upload", href: `/${missing}/impor` }] : undefined,
    };
  }
  return {
    icon, title, text: s.text,
    primary: plain(s.primary ?? { label: `Tambah ${noun}`, icon: "Plus", href: `/${key}/new${back ? `?_return=${back}` : ""}` }),
    more: [...(s.more ?? []).filter((a) => can(a, perms)).map(plain), ...(s.noImport ? [] : [{ label: "Impor dari Excel", hint: "Kalau datanya sudah ada di file .xlsx atau .csv", icon: "Upload", href: `/${key}/impor` }])],
  };
}

/** the same, for a list inside another record ("Nilai" of one student) */
export function emptyChild(key: string, of: string, addHref: string | null): { text: string; action?: EmptyAction } {
  const noun = nounOf(key);
  return { text: `Belum ada ${noun} untuk ${of}.`, action: addHref ? { label: `Tambah ${noun}`, icon: "Plus", href: addHref } : undefined };
}
