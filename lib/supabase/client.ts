import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/config";
"use client";
import { createBrowserClient } from "@supabase/ssr";
export function createClient() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
