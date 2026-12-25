/** Letterhead and ready-made documents to start from. Everything in [brackets] is for the writer to fill in. */
export const KOP = `<p style="text-align:center"><strong>CGI HOMESCHOOL</strong></p><p style="text-align:center">Yayasan Cendekia Global Intrapersona · Jakarta · Melayani seluruh Indonesia</p><hr>`;
const table = (head: string[], rows: number) => `<table><tbody><tr>${head.map((h) => `<th><p>${h}</p></th>`).join("")}</tr>${`<tr>${head.map(() => "<td><p></p></td>").join("")}</tr>`.repeat(rows)}</tbody></table>`;

export const STARTERS: { key: string; title: string; folder: string; hint: string; icon: string; html: string }[] = [
  {
    key: "notulen", title: "Notulen rapat", folder: "Notulen", hint: "Peserta, pembahasan, dan tindak lanjut", icon: "ClipboardList",
    html: `${KOP}<h1>Notulen rapat</h1><p>Hari dan tanggal: [isi]</p><p>Tempat atau link: [isi]</p><p>Peserta: [isi]</p><h2>Pembahasan</h2><ol><li><p>[Topik pertama]</p></li><li><p>[Topik kedua]</p></li></ol><h2>Tindak lanjut</h2>${table(["Tugas", "Penanggung jawab", "Tenggat"], 3)}`,
  },
  {
    key: "edaran", title: "Surat edaran orang tua", folder: "Surat", hint: "Pemberitahuan dengan kop CGI", icon: "Mail",
    html: `${KOP}<p>Nomor: [isi]</p><p>Perihal: [isi]</p><p></p><p>Yth. Orang tua dan wali siswa CGI Homeschool,</p><p>[Tulis isi pemberitahuan di sini.]</p><p>Terima kasih atas perhatian dan kerja samanya.</p><p></p><p>Jakarta, [tanggal]</p><p>[Nama dan jabatan]</p>`,
  },
  {
    key: "rencana", title: "Rencana belajar mingguan", folder: "Akademik", hint: "Mapel, tujuan, dan kegiatan per hari", icon: "CalendarRange",
    html: `${KOP}<h1>Rencana belajar mingguan</h1><p>Siswa: [isi]</p><p>Minggu: [isi]</p>${table(["Hari", "Mapel", "Tujuan", "Kegiatan"], 5)}<h2>Catatan untuk orang tua</h2><p>[isi]</p>`,
  },
];
