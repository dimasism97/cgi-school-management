"use client";
import { useState, useTransition } from "react";
import { EmptyState } from "@/components/data/EmptyState";
import { useToast } from "@/components/glass/Toast";
import { createDocument } from "@/app/(console)/doc-actions";
import { STARTERS } from "@/lib/office/starters";

/** No documents yet: the bar above makes an empty one, this offers three that are already laid out. */
export function DocStarters() {
  const toast = useToast();
  const [busy, start] = useTransition();
  const [key, setKey] = useState<string | null>(null);
  return (
    <EmptyState icon="FileText" title="Belum ada dokumen" text="Beri judul di atas untuk mulai dari halaman kosong, atau pilih contoh yang sudah tertata." moreTitle="Mulai dari contoh"
      more={STARTERS.map((s) => ({
        label: s.title, hint: s.hint, icon: s.icon, busy: busy && key === s.key,
        onClick: () => { setKey(s.key); start(async () => { const r = await createDocument("doc", s.title, s.folder, { html: s.html }); if (r?.error) toast(r.error, "err"); }); },
      }))} />
  );
}
