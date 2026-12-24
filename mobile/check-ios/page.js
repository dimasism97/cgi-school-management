(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const post = (path, body) => fetch(path, { method: "POST", body });
  const report = (name, value) => post("/__report", JSON.stringify({ name, value }));
  const shot = (name) => fetch(`/__shot?name=${name}`);
  const phase = await (await fetch("/__phase")).text();
  const finish = () => post("/__done", phase);
  const link = (href, blank) => {
    const a = Object.assign(document.createElement("a"), { href, textContent: "uji" });
    if (blank) a.target = "_blank";
    document.body.append(a); a.click(); a.remove();
  };
  const until = async (test, ms) => { for (let t = 0; t < ms; t += 200) { if (await test()) return true; await wait(200); } return false; };
  try {
    if (phase === "open") {
      await shot("1opening");
      await wait(5500);
      const probe = document.body.appendChild(Object.assign(document.createElement("div"), { style: "position:fixed;height:var(--sat)" }));
      const cap = window.Capacitor;
      await report("app", {
        native: cap?.isNativePlatform?.(), platform: cap?.getPlatform?.(), plugins: Object.keys(cap?.Plugins ?? {}).sort().join(","),
        statusBar: probe.offsetHeight, width: innerWidth, overflow: document.documentElement.scrollWidth - innerWidth,
        serviceWorker: "serviceWorker" in navigator, speech: "webkitSpeechRecognition" in window, html: document.documentElement.className,
      });
      await shot("2login");
    } else if (phase === "link") {
      await wait(4500);
      window.__sama = true;
      link("/offline?dari=tab-baru", true);
      await until(() => location.pathname === "/offline", 6000);
      await wait(800);
      await report("new-tab link stays in the app", { path: location.pathname + location.search, samePage: window.__sama === true, visible: document.visibilityState });
      await window.Capacitor.Plugins.Phone.haptic({ strong: true });
      await report("haptic", "ok");
    } else if (phase === "file") {
      await wait(4500);
      link("/api/jadwal/pdf?k=semua", true);
      await wait(5000);
      await report("file link", { path: location.pathname });
      await shot("3berkas");
    } else if (phase === "print") {
      if (location.pathname !== "/daftar") { location.href = "/daftar"; return; }
      await wait(3500);
      window.print();
      await wait(7000);
      await shot("4cetak");
    } else if (phase === "offline") {
      if (location.pathname === "/login") {
        await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        await until(() => navigator.serviceWorker.controller, 15000);
        await wait(1500);
        await report("service worker", { controls: !!navigator.serviceWorker.controller });
        await fetch("/__offline");
        location.href = "/dashboard";
        return;
      }
      await wait(2500);
      const games = [...document.querySelectorAll("button")].filter((b) => /Ular|2048|Tebak Kata/.test(b.textContent));
      await report("without a connection", { path: location.pathname, title: document.querySelector("h1")?.textContent, games: games.length });
      await shot("5offline");
      games[1]?.click();
      await wait(2500);
      await shot("6game");
    }
  } catch (e) { await report("error", String(e?.stack ?? e)); }
  await finish();
})();
