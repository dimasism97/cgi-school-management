import type { Field } from "@/lib/resources";
import { optionLabel } from "@/lib/resources";

export const rupiah = (n: unknown) =>
  n === null || n === undefined || n === "" ? "" : "Rp" + Number(n).toLocaleString("id-ID", { maximumFractionDigits: 0 });

/** "Rp8,7 jt" / "Rp1,2 M" / "Rp450 rb"; below 10 ribu the full amount. For narrow cards and phones. */
export function rupiahShort(n: number | null | undefined) {
  const v = Math.round(Number(n ?? 0)), a = Math.abs(v);
  const f = (x: number, d: number) => x.toLocaleString("id-ID", { maximumFractionDigits: d });
  return "Rp" + (a >= 999_500_000 ? `${f(v / 1e9, 1)} M` : a >= 999_500 ? `${f(v / 1e6, 1)} jt` : a >= 1e4 ? `${f(v / 1e3, 0)} rb` : f(v, 0));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export function tgl(v: unknown, withTime = false) {
  if (!v) return "";
  const s = String(v);
  const dateOnly = s.length === 10;
  const d = new Date(dateOnly ? s + "T00:00:00Z" : s);
  if (isNaN(d.getTime())) return s;
  const tz = dateOnly ? "UTC" : "Asia/Jakarta";
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
    .formatToParts(d).map((x) => [x.type, x.value]));
  const base = `${Number(p.day)} ${MONTHS[Number(p.month) - 1]} ${p.year}`;
  return withTime && !dateOnly ? `${base}, ${p.hour}.${p.minute}` : base;
}
export function jam(v: unknown) {
  if (!v) return "";
  return new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(String(v)));
}
export const bulan = (v: unknown) => {
  if (!v) return "";
  const [y, m] = String(v).slice(0, 7).split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
};

export function display(field: Field | undefined, value: unknown, refs?: Record<string, string>): string {
  if (value === null || value === undefined || value === "") return "";
  if (!field) return String(value);
  switch (field.type) {
    case "money": return rupiah(value);
    case "date": return field.name === "period_month" ? bulan(value) : tgl(value);
    case "datetime": return tgl(value, true);
    case "bool": return value ? "Ya" : "Tidak";
    case "ref": return refs?.[String(value)] ?? "";
    case "rating": return "★".repeat(Number(value)) + "☆".repeat(Math.max(0, 4 - Number(value)));
    case "select": return optionLabel(field, value);
    default:
      if (["total", "paid", "gross", "net"].includes(field.name)) return rupiah(value);
      if (field.name === "status" || field.name === "period") return String(value).replace(/_/g, " ");
      return String(value);
  }
}

export const LEVEL = (score: number) =>
  score >= 90 ? "Melampaui" : score >= 80 ? "Konsisten" : score >= 70 ? "Berkembang" : "Perlu Dukungan";
export const LEVEL4 = (avg: number) =>
  avg >= 3.5 ? "Melampaui" : avg >= 2.75 ? "Konsisten" : avg >= 2 ? "Berkembang" : "Perlu Dukungan";

export const TONE: Record<string, string> = {
  aktif: "green", lunas: "green", selesai: "green", hadir: "green", terlaksana: "green", disetujui: "green", final: "blue", terkirim: "green", terdaftar: "green", dibayar: "green", baik: "green",
  belum: "amber", sebagian: "amber", draft: "amber", terjadwal: "blue", rencana: "blue", proses: "blue", terbuka: "amber", ditangani: "blue", dipantau: "blue", calon: "blue", cuti: "amber", izin: "amber", sakit: "amber",
  batal: "red", alpa: "red", keluar: "red", nonaktif: "red", tinggi: "red", batal_pendidik: "red", hilang: "red",
  lead: "blue", konsultasi: "blue", tes_stifin: "violet", asesmen: "violet", plp: "violet", lulus: "violet",
  masuk: "green", keluar_: "red",
};
