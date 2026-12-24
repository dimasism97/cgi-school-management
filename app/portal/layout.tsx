import { ToastProvider } from "@/components/glass/Toast";

/** Portal pages: no console shell, just the brand frame (header lives in each page). */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <div data-lite className="mx-auto min-h-dvh max-w-[880px] px-[var(--sp-page)] pt-[max(10px,var(--sat))] pb-[max(28px,env(safe-area-inset-bottom))] sm:px-6 sm:pt-6">
        {children}
      </div>
    </ToastProvider>
  );
}
