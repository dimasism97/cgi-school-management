const S = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];

function t(n: number): string {
  if (n < 12) return S[n];
  if (n < 20) return `${t(n - 10)} belas`;
  if (n < 100) return `${t(Math.floor(n / 10))} puluh ${t(n % 10)}`;
  if (n < 200) return `seratus ${t(n - 100)}`;
  if (n < 1000) return `${t(Math.floor(n / 100))} ratus ${t(n % 100)}`;
  if (n < 2000) return `seribu ${t(n - 1000)}`;
  if (n < 1e6) return `${t(Math.floor(n / 1000))} ribu ${t(n % 1000)}`;
  if (n < 1e9) return `${t(Math.floor(n / 1e6))} juta ${t(n % 1e6)}`;
  if (n < 1e12) return `${t(Math.floor(n / 1e9))} miliar ${t(n % 1e9)}`;
  return `${t(Math.floor(n / 1e12))} triliun ${t(n % 1e12)}`;
}

export function terbilang(n: number) {
  const v = Math.round(Math.abs(n));
  const s = v === 0 ? "nol" : t(v);
  const out = s.replace(/\s+/g, " ").trim() + " rupiah";
  return out.charAt(0).toUpperCase() + out.slice(1);
}
