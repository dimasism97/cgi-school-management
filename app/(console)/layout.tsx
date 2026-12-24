import { redirect } from "next/navigation";
import { Shell } from "@/components/shell/Shell";
import { getMe, ROLE_LABEL } from "@/lib/data";
import { buildNav, NAV_GROUPS } from "@/lib/resources";
import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { logActivity } from "@/lib/activity-log";
import { SpacePreview } from "@/components/shell/SpacePreview";
import { spaceScript } from "@/lib/space-preview";

/** the spacing proposals can be tried on preview deployments only */
const PREVIEW = process.env.VERCEL_ENV === "preview" || process.env.NODE_ENV === "development";

async function signOut() {
  "use server";
  const supabase = await createClient();
  await logActivity(supabase, "logout");
  await supabase.auth.signOut();
  redirect("/login");
}

export default async function ConsoleLayout({ children, sheet }: { children: React.ReactNode; sheet: React.ReactNode }) {
  const { profile, perms } = await getMe();
  const h = await headers();
  const path = h.get("x-pathname") ?? "";
  // teachers and parents use the read-only portal
  if (profile.role === "pendidik" || profile.role === "orang_tua") redirect("/portal");
  if (profile.must_change_password && !path.startsWith("/pengaturan")) redirect("/pengaturan?wajib=1");
  const groups = buildNav();
  const nav = NAV_GROUPS.map((g) => [g, groups[g].filter((it) => perms[it.module]?.read)] as [string, typeof groups[string]]).filter(([, items]) => items.length);
  return (
    <>
    {PREVIEW && <><script dangerouslySetInnerHTML={{ __html: spaceScript }} /><SpacePreview /></>}
    <Shell nav={nav} perms={perms} user={{ name: profile.full_name, role: ROLE_LABEL[profile.role] ?? profile.role, roleKey: profile.role, title: profile.title, avatar: profile.avatar_path ?? null }} signOut={signOut} sheet={sheet}>
      {children}
    </Shell>
    </>
  );
}
