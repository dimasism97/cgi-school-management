import { PrintBar } from "@/components/print/PrintBar";

export default function CetakLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#e9edf1] pt-[max(1.5rem,calc(var(--sat)+10px))] pb-6 print:bg-white print:py-0 dark:bg-[#0d1b26]">
      <PrintBar />
      {children}
    </div>
  );
}
