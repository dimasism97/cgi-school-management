import "server-only";
import { getMe } from "./data";
import { RES } from "./resources";
import { emptyFor, emptyNeeds, type EmptyInfo } from "./empty";

/** The empty page of a module, with a look at what has to exist first (a lesson needs a student and a teacher). `back`: the board it was opened from. */
export async function emptyInfo(key: string, back?: string): Promise<EmptyInfo> {
  const { supabase, perms } = await getMe();
  if (!perms[RES[key].module]?.write) return emptyFor(key, perms);
  // only modules this person can read: a count of 0 would otherwise just mean "not allowed to see them"
  const needs = emptyNeeds(key).filter((k) => perms[RES[k].module]?.read);
  const n = await Promise.all(needs.map((k) => supabase.from(RES[k].table).select("id", { count: "exact", head: true }).is("deleted_at", null)));
  return emptyFor(key, perms, needs.find((_, i) => !n[i].error && n[i].count === 0), back);
}
