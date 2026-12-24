# Aplikasi HP CGI Homeschool (Android & iOS)

Cangkang aplikasi (Capacitor) yang membuka aplikasi web live
`https://cgi-school-management.vercel.app`. Semua fitur, data, dan pembaruan berasal dari
web, jadi setiap deploy ke `main` langsung terasa di aplikasi tanpa perlu instal ulang.

- **Android**: GitHub Actions (`.github/workflows/mobile-app.yml`) membangun APK uji coba setiap
  ada perubahan di folder ini, lalu menaruhnya di release **app-preview**
  (`CGI-Homeschool.apk`). Jalankan manual: tab Actions → *Mobile app* → *Run workflow*.
- **iPhone**: workflow yang sama membangun `CGI-Homeschool-iOS.ipa` (belum ditandatangani) dan menaruhnya di
  release yang sama. iPhone hanya mau memasang aplikasi yang ditandatangani. Pilihannya:

  | Cara | Perlu | Catatan |
  | --- | --- | --- |
  | Layar Utama | iPhone saja | Safari → Bagikan → *Tambah ke Layar Utama*. Tanpa fitur khusus aplikasi di bawah. |
  | Sideloadly / AltStore | komputer + Apple ID gratis | Untuk uji coba. Berlaku 7 hari, lalu pasang ulang. |
  | TestFlight / App Store | akun Apple Developer (US$99/tahun) | Untuk dibagikan ke tim. Belum disiapkan di workflow. |

  Job **ios-check** menjalankan aplikasinya di Simulator iPhone dengan kode dari commit itu (`check-ios/run.sh`):
  pembuka, tautan tab baru, berkas PDF, cetak, halaman offline, dan game. Hasil dan tangkapan layarnya ada di log.

Yang khusus di dalam aplikasi (`lib/native.ts`, `components/native/NativeApp.tsx`):
PDF, ekspor Excel/CSV/.docx, dan unduhan dibuka lewat lembar Bagikan bawaan HP; tautan "tab baru" tetap di dalam
aplikasi; status bar mengikuti tema; splash disembunyikan setelah halaman siap; halaman offline bawaan
(`www/offline.html`) kalau aplikasi belum pernah tersambung. Geser dari tepi kiri untuk kembali di iOS (Android
memakai tombol Kembali).

Khusus iPhone: `ios/App/App/PhonePlugin.swift` (cetak lewat AirPrint / simpan PDF, dan getaran saat menyentuh
tombol). Domain web didaftarkan di `WKAppBoundDomains` (`Info.plist`) bersama `limitsNavigationsToAppBoundDomains`,
karena tanpa itu iPhone mematikan service worker di dalam aplikasi (halaman offline + game). Kalau domainnya
berganti, ubah di sana dan di `capacitor.config.json`.

Perintah lokal (Node 24+, Android Studio / Xcode):

```bash
npm ci && npx cap sync
npm run assets          # ikon & splash dari assets/
npx cap open android    # atau: npx cap open ios
```
