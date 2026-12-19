"use server";
import { createClient } from "@/lib/supabase/server";

export type DaftarState = { ok?: boolean; error?: string; name?: string } | null;

const s = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
/** +62 812… / 62812… / 0812… → 0812… */
const phone = (v: string) => { const d = v.replace(/\D/g, ""); return d.startsWith("62") ? `0${d.slice(2)}` : d.startsWith("8") ? `0${d}` : d; };

/** Public PPDB form → leads (via the security-definer RPC public_register: honeypot, validation, 3/day per number). */
export async function daftar(_: DaftarState, f: FormData): Promise<DaftarState> {
  // bots: honeypot filled, or submitted faster than a person can type
  const started = Number(f.get("_t") ?? 0);
  if (s(f, "website") || !started || Date.now() - started < 3000) return { ok: true };
  const parent = s(f, "parent_name", 120), child = s(f, "child_name", 120), wa = phone(s(f, "phone", 30));
  if (parent.length < 3) return { error: "Mohon isi nama orang tua / wali." };
  if (child.length < 2) return { error: "Mohon isi nama calon siswa." };
  if (!/^08\d{8,12}$/.test(wa)) return { error: "Nomor WhatsApp belum benar (contoh: 0812 3456 7890)." };
  const email = s(f, "email", 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Format email belum benar." };
  if (f.get("consent") !== "on") return { error: "Mohon setujui agar tim kami boleh menghubungi Anda." };
  const age = Number(s(f, "child_age", 3));
  const extra = [
    s(f, "grade", 60) && `Kelas saat ini: ${s(f, "grade", 60)}`,
    s(f, "prev_school", 120) && `Sekolah sebelumnya: ${s(f, "prev_school", 120)}`,
    s(f, "heard", 60) && `Tahu dari: ${s(f, "heard", 60)}`,
    s(f, "contact_time", 60) && `Waktu dihubungi: ${s(f, "contact_time", 60)}`,
    s(f, "notes", 600) && `Pesan: ${s(f, "notes", 600)}`,
  ].filter(Boolean).join("\n");
  const supabase = await createClient();
  const { error } = await supabase.rpc("public_register", { p: {
    parent_name: parent, phone: wa, email, child_name: child, child_age: age >= 2 && age <= 25 ? String(age) : "",
    phase_interest: s(f, "phase_interest", 40), mode_interest: s(f, "mode_interest", 20), city: s(f, "city", 80),
    notes: `[Formulir online]\n${extra}`.slice(0, 1000), website: "",
  } });
  if (error) return { error: /sudah kami terima|wajib/i.test(error.message) ? error.message : "Maaf, pendaftaran belum terkirim. Coba lagi sebentar lagi." };
  return { ok: true, name: parent.split(" ")[0] };
}
