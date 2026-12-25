import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { CalendarDays, Download, Info } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { jktYmd } from "@/lib/agenda";
import { jktToday } from "@/lib/calendar";
import type { SchedFeed } from "@/lib/schedule";
import { ScheduleDays } from "@/components/schedule/ScheduleDays";
import { Ribbons } from "@/components/brand/Ribbons";

export const dynamic = "force-dynamic";

const load = cache(async (token: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shared_schedule", { p_token: token });
  return error ? null : (data as (SchedFeed & { error?: string }) | null);
});

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const feed = await load((await params).token);
  const t = feed && !feed.error ? `Jadwal ${feed.label} · CGI Homeschool` : "Jadwal · CGI Homeschool";
  return { title: { absolute: t }, robots: { index: false, follow: false }, openGraph: { title: t, images: ["/brand/logo_lockup.png"] } };
}

const RANGE: Record<string, string> = { minggu: "Diperbarui otomatis tiap minggu", dua_minggu: "Minggu ini & minggu depan, diperbarui otomatis", bulan: "Diperbarui otomatis tiap bulan", tetap: "Rentang tanggal tetap" };
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", ...o }).format(new Date(d));

/** Public, read-only schedule link (no sign-in). Private details (meeting links, attendance, notes) are never sent here. */
export default async function SharedSchedule({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const feed = await load(token);
  if (!feed) notFound();
  if (feed.error) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <div className="glass max-w-sm rounded-[28px] p-8 text-center">
          <img src="/brand/icon_color.png" alt="" className="mx-auto h-11 w-auto dark:hidden" />
          <img src="/brand/icon_white.png" alt="" className="mx-auto hidden h-11 w-auto dark:block" />
          <h1 className="mt-4 text-lg font-bold text-[var(--color-navy)] dark:text-white">{feed.error}</h1>
          <p className="mt-2 text-sm text-[var(--ink-2)]">Minta link terbaru ke admin CGI Homeschool.</p>
        </div>
      </main>
    );
  }
  const from = jktYmd(feed.from), to = jktYmd(new Date(Date.parse(feed.to) - 1).toISOString());
  const live = feed.rows.filter((r) => r.status !== "batal");
  const hours = live.reduce((a, r) => a + (Date.parse(r.ends_at) - Date.parse(r.starts_at)) / 3_600_000, 0);
  const eyebrow = feed.kind === "pendidik" ? "Jadwal mengajar" : feed.kind === "siswa" ? "Jadwal belajar" : feed.kind === "kelompok" ? "Jadwal kelompok" : "Jadwal sesi";
  const period = from === to ? fmt(feed.from, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : `${fmt(feed.from, { day: "numeric", month: "short" })} – ${fmt(new Date(Date.parse(feed.to) - 1).toISOString(), { day: "numeric", month: "short", year: "numeric" })}`;
  return (
    <main className="mx-auto min-h-dvh max-w-[760px] px-[var(--sp-page)] pt-[max(12px,var(--sat))] pb-12 sm:px-6 sm:pt-8">
      <header className="rib-card rounded-[26px] bg-[var(--color-navy)] px-5 pt-5 pb-6 text-white shadow-[0_20px_50px_-24px_rgba(21,59,89,.8)] sm:px-8 sm:pt-7">
        <Ribbons id="jr" />
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--color-gold)]" />
        <div className="flex items-start justify-between gap-4">
          <img src="/brand/lockup_white.png" alt="CGI Homeschool" className="h-12 w-auto sm:h-14" />
          <a href={`/j/${token}/pdf?dl=1`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/12 px-3.5 text-[13px] font-semibold ring-1 ring-white/25 transition hover:bg-white/20">
            <Download size={15} /> PDF
          </a>
        </div>
        <p className="mt-5 text-[11px] font-bold tracking-[0.18em] text-[var(--color-gold)] uppercase">{eyebrow}</p>
        <h1 className="mt-1 text-[28px] leading-tight sm:text-[34px]" style={{ fontFamily: "var(--font-serif)" }}>{feed.label}</h1>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[13.5px] text-[var(--color-silver)]">
          {feed.sub && <span>{feed.sub}</span>}{feed.sub && <span aria-hidden>·</span>}
          <span className="inline-flex items-center gap-1"><CalendarDays size={14} /> {period}</span>
        </p>
        <div className="mt-4 flex gap-2">
          <Stat n={live.length} l="sesi" />
          <Stat n={hours.toLocaleString("id-ID", { maximumFractionDigits: 1 })} l="jam" />
          <Stat n={new Set(live.map((r) => r.subject).filter(Boolean)).size} l="mapel" />
        </div>
      </header>

      <div className="rise-in mt-[var(--sp-part)]">
        <ScheduleDays feed={feed} from={from} to={to} publicView today={jktToday()} />
      </div>

      <p className="mt-[var(--sp-head)] flex items-start gap-2 px-1 text-[12.5px] text-[var(--ink-2)]">
        <Info size={14} className="mt-0.5 shrink-0" />
        <span>{RANGE[feed.range_kind ?? ""] ?? ""}. Jadwal dapat berubah — untuk link kelas online, konfirmasi, atau perubahan, hubungi admin CGI Homeschool.
          {feed.expires_at ? ` Link berlaku sampai ${fmt(feed.expires_at, { day: "numeric", month: "long", year: "numeric" })}.` : ""}</span>
      </p>
      <footer className="mt-[var(--sp-sec)] text-center text-[11.5px] text-[var(--ink-2)]">
        <b className="font-semibold text-[var(--color-navy)] dark:text-white">CGI Homeschool</b> · Yayasan Cendekia Global Intrapersona · Jakarta
      </footer>
    </main>
  );
}

function Stat({ n, l }: { n: number | string; l: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-3.5 py-2 ring-1 ring-white/15">
      <b className="block text-[18px] leading-none font-bold" style={{ fontFamily: "var(--font-display)" }}>{n}</b>
      <span className="text-[11.5px] text-[var(--color-silver)]">{l}</span>
    </div>
  );
}
