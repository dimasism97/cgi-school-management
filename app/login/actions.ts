"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity-log";

export async function login(_: unknown, fd: FormData) {
  const username = String(fd.get("username") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!/^[a-z0-9._-]{3,32}$/.test(username) || !password) return { error: "Isi username dan password." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: `${username}@cgi-sms.local`, password });
  if (error) return { error: "Username atau password salah." };
  await logActivity(supabase, "login");
  redirect("/dashboard");
}
