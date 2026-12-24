// Runs the iPhone app's own checks (see run.sh). A small proxy in front of `next start`: it adds page.js to every
// page, takes a Simulator screenshot when the page asks for one, and prints what the page reports.
import http from "node:http";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const [, , outDir, upstreamPort = "3000", port = "8099"] = process.argv;
mkdirSync(outDir, { recursive: true });
let phase = "open", offline = false;
const done = new Set();
const page = readFileSync(new URL("./page.js", import.meta.url), "utf8");
const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF");

const read = (req) => new Promise((ok) => { let s = ""; req.on("data", (d) => (s += d)); req.on("end", () => ok(s)); });

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const end = (body = "", type = "text/plain") => { res.writeHead(200, { "content-type": type, "cache-control": "no-store" }); res.end(body); };
  if (url.pathname === "/__phase") {
    if (url.searchParams.has("set")) phase = url.searchParams.get("set");
    return end(phase);
  }
  if (url.pathname === "/__done") {
    if (req.method === "POST") done.add(await read(req));
    return end(done.has(url.searchParams.get("phase")) ? "yes" : "no");
  }
  if (url.pathname === "/__report") { console.log("REPORT", await read(req)); return end(); }
  if (url.pathname === "/__offline") { offline = true; return end(); }
  if (url.pathname === "/__shot") {
    const file = `${outDir}/${url.searchParams.get("name").replace(/\W/g, "")}.png`;
    execFileSync("xcrun", ["simctl", "io", "booted", "screenshot", file], { stdio: "ignore" });
    return end();
  }
  if (offline) return req.socket.destroy();
  if (url.pathname === "/api/jadwal/pdf") {
    res.writeHead(200, { "content-type": "application/pdf", "content-disposition": 'inline; filename="Jadwal contoh.pdf"' });
    return res.end(pdf);
  }
  const up = http.request({ port: upstreamPort, path: req.url, method: req.method, headers: { ...req.headers, "accept-encoding": "identity" } }, (r) => {
    const html = (r.headers["content-type"] ?? "").includes("text/html");
    const headers = { ...r.headers };
    if (headers.location) headers.location = headers.location.replace(`http://localhost:${upstreamPort}`, "");
    if (!html) { res.writeHead(r.statusCode, headers); return r.pipe(res); }
    const parts = [];
    r.on("data", (d) => parts.push(d));
    r.on("end", () => {
      delete headers["content-length"]; delete headers["transfer-encoding"]; delete headers["content-security-policy"];
      res.writeHead(r.statusCode, headers);
      res.end(Buffer.concat(parts).toString("utf8").replace("</body>", `<script>${page}</script></body>`));
    });
  });
  up.on("error", () => req.socket.destroy());
  req.pipe(up);
}).listen(Number(port), () => writeFileSync(`${outDir}/ready`, "1"));
