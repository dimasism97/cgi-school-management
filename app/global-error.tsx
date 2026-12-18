"use client";

/** Last-resort error page (the root layout itself failed): plain HTML, no app styles available. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="id">
      <body style={{ margin: 0, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui, sans-serif", background: "#F5F6F4", color: "#153B59" }}>
        <div style={{ maxWidth: 360, padding: 32, textAlign: "center", background: "#fff", borderRadius: 24, boxShadow: "0 20px 50px -20px rgba(21,59,89,.35)" }}>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>Aplikasi gagal dimuat</h1>
          <p style={{ fontSize: 14, color: "#4a6074", margin: "0 0 20px" }}>Coba muat ulang. Bila terus terjadi, hubungi admin CGI Homeschool.</p>
          <button onClick={() => reset()} style={{ border: 0, borderRadius: 999, padding: "10px 20px", background: "#153B59", color: "#fff", fontWeight: 600, cursor: "pointer" }}>Muat ulang</button>
        </div>
      </body>
    </html>
  );
}
