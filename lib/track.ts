/** Reports things only the browser knows (CSV export, print, document on screen) to the activity log. Fire and forget. */
type Detail = { res: string; id?: string; name?: string; format?: string; n?: number };

export function track(a: "export" | "print" | "open_document", d: Detail) {
  try { void fetch("/api/seen", { method: "POST", body: JSON.stringify({ a, ...d }), keepalive: true }).catch(() => {}); } catch { /* offline */ }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;
/** /cetak/<kind>/<id> → the module the printed page belongs to */
const PRINTED: Record<string, string> = { invoice: "tagihan", kuitansi: "pembayaran", laporan: "laporan", ringkasan: "ringkasan" };

/** Printing or saving a page as PDF, from a button or Ctrl+P. */
export function trackPrint(name?: string) {
  const seg = location.pathname.split("/").filter(Boolean);
  const res = seg[0] === "cetak" ? PRINTED[seg[1]] : seg[0];
  const id = seg[0] === "cetak" ? seg[2] : seg[1];
  if (!res) return;
  track("print", { res, id: id && UUID.test(id) ? id : undefined, name });
}
