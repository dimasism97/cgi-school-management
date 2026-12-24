import { getMe } from "@/lib/data";
import { parseFilter } from "@/lib/activity";
import { loadFeed, loadPeople, moduleOptions } from "@/lib/activity-server";
import { ActivityView } from "@/components/activity/ActivityView";

export const metadata = { title: "Log Aktivitas" };

/** Who did what, when: people on the left, their timeline on the right. RLS (audit_read) decides which lines come back. */
export default async function Aktivitas({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { profile, perms } = await getMe();
  const filter = parseFilter(await searchParams, profile.id);
  const [people, feed, modules] = await Promise.all([loadPeople(filter), loadFeed(filter), moduleOptions()]);
  return <ActivityView filter={filter} people={people} feed={feed} modules={modules} all={!!perms.pengaturan?.write} now={Date.now()} />;
}
