import { redirect } from "next/navigation";
import { getMe } from "@/lib/data";
import { jktToday } from "@/lib/calendar";
import { PortalApp, type PortalHome } from "@/components/portal/PortalApp";
import { PasswordFirst } from "@/components/portal/PasswordFirst";

export const metadata = { title: "Portal · CGI Homeschool" };
export const dynamic = "force-dynamic";

/** Read-only portal for teachers and parents. Data comes only from security-definer RPCs that check who is asking. */
export default async function Portal({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { supabase, profile } = await getMe();
  if (profile.role !== "pendidik" && profile.role !== "orang_tua") redirect("/dashboard");
  const sp = await searchParams;
  if (profile.must_change_password) return <PasswordFirst name={profile.full_name} />;
  const { data } = await supabase.rpc("portal_home");
  const home = data as PortalHome | null;
  return <PortalApp home={home} today={jktToday()} child={sp.anak} tab={sp.tab} />;
}
