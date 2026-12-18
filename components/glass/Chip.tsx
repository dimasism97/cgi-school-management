import { TONE } from "@/lib/format";
export function Chip({ value, label }: { value: string; label?: string }) {
  const tone = TONE[value] ?? "gray";
  return <span className={`chip chip-${tone}`}>{label ?? value.replace(/_/g, " ")}</span>;
}
