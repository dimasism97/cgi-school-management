"use client";
import { Plus, Upload, Maximize2 } from "lucide-react";
import { GlassLink } from "@/components/glass/GlassButton";
import { HoldMenu } from "@/components/glass/HoldMenu";
import { setMorphOrigin } from "@/lib/morph";

/** "Tambah …" on list pages: the form sheet grows out of the button; hold for import / full-page form. */
export function AddButton({ resKey, singular }: { resKey: string; singular: string }) {
  return (
    <HoldMenu align="right" title={`Tambah ${singular.toLowerCase()}`} items={[
      { label: "Impor dari Excel / CSV", icon: Upload, href: `/${resKey}/impor` },
      { label: "Buka formulir di halaman penuh", icon: Maximize2, onSelect: () => { location.href = `/${resKey}/new`; } },
    ]}>
      <span onClickCapture={(e) => setMorphOrigin((e.currentTarget.firstElementChild ?? e.currentTarget).getBoundingClientRect())}>
        <GlassLink href={`/${resKey}/new`} variant="primary" title="Tambah (N) · tahan untuk pilihan lain"><Plus size={16} /> Tambah {singular.toLowerCase()}</GlassLink>
      </span>
    </HoldMenu>
  );
}
