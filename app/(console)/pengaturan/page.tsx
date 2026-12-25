import { DetailTabs } from "@/components/data/DetailBar";
import { getMe, MODULES, ROLE_LABEL } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { AccountForms } from "@/components/settings/AccountForms";
import { UserAdmin, type U } from "@/components/settings/UserAdmin";
import { PermMatrix } from "@/components/settings/PermMatrix";
import { DataTools } from "@/components/settings/DataTools";
import { DisplayPrefs } from "@/components/settings/DisplayPrefs";
import { ShieldAlert } from "lucide-react";

export const metadata = { title: "Pengaturan" };

export default async function Pengaturan({ searchParams }: { searchParams: Promise<{ wajib?: string; tab?: string }> }) {
  const sp = await searchParams;
  const { supabase, profile, perms } = await getMe();
  const isBoss = profile.role === "pimpinan";
  const [{ data: users }, { data: roles }, { data: matrix }, { count: demoCount }] = await Promise.all([
    supabase.from("profiles").select("id, username, full_name, role, title, is_active, must_change_password, teacher_id, student_ids, last_seen_at").order("full_name"),
    supabase.from("roles").select("role, label, description, sort").order("sort"),
    supabase.from("permissions").select("role, module, can_read, can_write"),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("is_demo", true),
  ]);
  // people to link portal accounts to (Pimpinan only)
  const [{ data: tList }, { data: sList }] = isBoss ? await Promise.all([
    supabase.from("teachers").select("id, full_name").is("deleted_at", null).order("full_name"),
    supabase.from("students").select("id, full_name, guardian_name").is("deleted_at", null).order("full_name"),
  ]) : [{ data: [] }, { data: [] }];
  const roleList = (roles ?? []).map((r) => ({ value: r.role as string, label: (r.label as string) ?? ROLE_LABEL[r.role as string], description: r.description as string | null }));
  const canImport = ["siswa", "pendidik", "ppdb", "keuangan"].some((m) => perms[m]?.write);

  return (
    <div>
      <PageHeader title="Pengaturan" subtitle={`${profile.full_name} · ${ROLE_LABEL[profile.role] ?? profile.role}`} icon="Settings" />
      {(sp.wajib || profile.must_change_password) && (
        <div className="mb-[var(--sp-head)] flex items-start gap-3 rounded-[22px] border border-amber-400/50 bg-amber-400/15 p-[var(--sp-card)] text-sm">
          <ShieldAlert size={20} className="mt-0.5 shrink-0 text-amber-700" />
          <p><b>Ganti password sementara Anda dulu.</b> Setelah password baru disimpan, semua menu aplikasi terbuka.</p>
        </div>
      )}
      <DetailTabs initial={sp.tab} tabs={[{ id: "sec-akun", label: "Profil saya" }, { id: "tampilan", label: "Tampilan" },
        ...(isBoss ? [{ id: "sec-pengguna", label: "Pengguna", count: (users ?? []).length }] : []), { id: "sec-akses", label: "Hak akses" },
        ...(isBoss || canImport ? [{ id: "sec-data", label: "Data" }] : [])]} panels={{
        "sec-akun": <AccountForms fullName={profile.full_name} title={profile.title ?? ""} username={profile.username} avatar={profile.avatar_path ?? null} />,
        tampilan: <DisplayPrefs />,
        ...(isBoss ? { "sec-pengguna": <UserAdmin users={(users ?? []) as U[]} roles={roleList} me={profile.id} teachers={(tList ?? []) as { id: string; full_name: string }[]} students={(sList ?? []) as { id: string; full_name: string; guardian_name: string | null }[]} /> } : {}),
        "sec-akses": <PermMatrix roles={roleList} modules={MODULES} matrix={(matrix ?? []) as { role: string; module: string; can_read: boolean; can_write: boolean }[]} editable={isBoss} myRole={profile.role} />,
        ...(isBoss || canImport ? { "sec-data": <DataTools isBoss={isBoss} demoCount={demoCount ?? 0} perms={perms} /> } : {}),
      }} />
    </div>
  );
}
