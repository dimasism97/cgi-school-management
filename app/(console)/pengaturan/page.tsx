import { getMe, MODULES, ROLE_LABEL } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { AccountForms } from "@/components/settings/AccountForms";
import { UserAdmin, type U } from "@/components/settings/UserAdmin";
import { PermMatrix } from "@/components/settings/PermMatrix";
import { DataTools } from "@/components/settings/DataTools";
import { DisplayPrefs } from "@/components/settings/DisplayPrefs";
import { ShieldAlert } from "lucide-react";

export const metadata = { title: "Pengaturan" };

export default async function Pengaturan({ searchParams }: { searchParams: Promise<{ wajib?: string }> }) {
  const sp = await searchParams;
  const { supabase, profile, perms } = await getMe();
  const isBoss = profile.role === "pimpinan";
  const [{ data: users }, { data: roles }, { data: matrix }, { count: demoCount }] = await Promise.all([
    supabase.from("profiles").select("id, username, full_name, role, title, is_active, must_change_password").order("full_name"),
    supabase.from("roles").select("role, label, description, sort").order("sort"),
    supabase.from("permissions").select("role, module, can_read, can_write"),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("is_demo", true),
  ]);
  const roleList = (roles ?? []).map((r) => ({ value: r.role as string, label: (r.label as string) ?? ROLE_LABEL[r.role as string], description: r.description as string | null }));
  const canImport = ["siswa", "pendidik", "ppdb", "keuangan"].some((m) => perms[m]?.write);

  return (
    <div className="space-y-4">
      <PageHeader title="Pengaturan" subtitle={`${profile.full_name} · ${ROLE_LABEL[profile.role] ?? profile.role}`} icon="Settings" />
      {(sp.wajib || profile.must_change_password) && (
        <div className="flex items-start gap-3 rounded-[22px] border border-amber-400/50 bg-amber-400/15 p-4 text-sm">
          <ShieldAlert size={20} className="mt-0.5 shrink-0 text-amber-700" />
          <p><b>Ganti password sementara Anda dulu.</b> Setelah password baru disimpan, semua menu aplikasi terbuka.</p>
        </div>
      )}
      <AccountForms fullName={profile.full_name} title={profile.title ?? ""} username={profile.username} avatar={profile.avatar_path ?? null} />
      <DisplayPrefs />
      {isBoss && <UserAdmin users={(users ?? []) as U[]} roles={roleList} me={profile.id} />}
      <PermMatrix roles={roleList} modules={MODULES} matrix={(matrix ?? []) as { role: string; module: string; can_read: boolean; can_write: boolean }[]}
        editable={isBoss} myRole={profile.role} />
      {(isBoss || canImport) && <DataTools isBoss={isBoss} demoCount={demoCount ?? 0} perms={perms} />}
    </div>
  );
}
