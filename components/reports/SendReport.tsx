"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Loader2, Send } from "lucide-react";
import { quickUpdate } from "@/app/(console)/actions";
import { useToast } from "@/components/glass/Toast";
import { WaIcon } from "@/components/contact/WaIcon";
import { reportMessage } from "@/lib/report";
import { waLink } from "@/lib/wa";

export type SendInfo = { id: string; siswa: string; wali: string | null; phone: string | null; period: string; term: string | null; /** the parents have a portal account for this child */ portal: boolean };

/** Tell the parents a finished report is ready, then mark it as sent. Opening WhatsApp proves nothing, so marking stays a separate tap. */
export function SendReport({ info, sent, canWrite, small }: { info: SendInfo; sent: boolean; canWrite: boolean; small?: boolean }) {
  const [opened, setOpened] = useState(false);
  const [saving, setSaving] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(location.origin), []);
  const router = useRouter();
  const toast = useToast();
  const mark = async (status: "terkirim" | "final") => {
    setSaving(true);
    const r = await quickUpdate("laporan", info.id, { status }).catch(() => ({ error: "Tidak tersambung. Coba lagi." }));
    setSaving(false);
    if ("error" in r && r.error) { toast(r.error, "err"); return; }
    if (status === "terkirim") toast(`Laporan ${info.siswa} ditandai terkirim`, "ok", { action: { label: "Urungkan", onClick: () => mark("final") } });
    else toast("Tanda terkirim dibatalkan");
    router.refresh();
  };
  const text = reportMessage({ ...info, url: info.portal && origin ? `${origin}/portal/laporan/${info.id}` : null });
  return (
    <span className="flex shrink-0 items-center gap-2">
      {info.phone && (
        <a href={waLink(info.phone, text)} target="_blank" rel="noreferrer" onClick={() => setOpened(true)} className={clsx("btn btn-sm btn-wa", small && "btn-icon")}
          aria-label={`Kabari ${info.wali ?? "orang tua"} lewat WhatsApp`} title={`Kabari ${info.wali ?? "orang tua"} lewat WhatsApp`}><WaIcon size={17} />{!small && " Kabari orang tua"}</a>
      )}
      {canWrite && !sent && <button type="button" disabled={saving} onClick={() => mark("terkirim")} className={clsx("btn btn-sm", opened && "btn-primary")}>{saving ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Tandai terkirim</button>}
    </span>
  );
}
