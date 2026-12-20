# Aplikasi HP CGI Homeschool (Android & iOS)

Cangkang aplikasi (Capacitor) yang membuka aplikasi web live
`https://cgi-school-management.vercel.app`. Semua fitur, data, dan pembaruan berasal dari
web, jadi setiap deploy ke `main` langsung terasa di aplikasi tanpa perlu instal ulang.

- **Android**: GitHub Actions (`.github/workflows/mobile-app.yml`) membangun APK uji coba setiap
  ada perubahan di folder ini, lalu menaruhnya di release **app-preview**
  (`CGI-Homeschool.apk`). Jalankan manual: tab Actions → *Mobile app* → *Run workflow*.
- **iOS**: proyek Xcode ada di `ios/`. Untuk memasang di iPhone perlu akun Apple Developer
  (TestFlight). Workflow bisa membangun versi Simulator (centang *Also build iOS*).

Yang khusus di dalam aplikasi (`lib/native.ts`, `components/native/NativeApp.tsx`):
PDF dibuka lewat lembar Bagikan bawaan HP, status bar mengikuti tema, splash disembunyikan
setelah halaman siap, halaman offline bawaan (`www/offline.html`), dan geser dari tepi kiri
untuk kembali di iOS (Android memakai tombol Kembali).

Perintah lokal (Node 24+, Android Studio / Xcode):

```bash
npm ci && npx cap sync
npm run assets          # ikon & splash dari assets/
npx cap open android    # atau: npx cap open ios
```
