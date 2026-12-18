// Public values only: the publishable key is meant to ship to browsers; data is protected by RLS.
// Environment variables (Vercel project settings) override these defaults.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://cmxozemscmdlynjcnpad.supabase.co";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_-9W4xMFMKlJD4GtWI5F_pg_t-rWQq5T";
