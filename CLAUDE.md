# CGI School Management System

School management app for **CGI Homeschool** (Yayasan Cendekia Global Intrapersona, Jakarta). Owner: Dimas Ismanto (address him as "Lord Dimas"; he writes in Indonesian or English). UI copy is **Bahasa Indonesia**.

Live: https://cgi-school-management.vercel.app · Repo: dimasism97/cgi-school-management · Vercel team `dimasism97-5489s-projects`, project `cgi-school-management` (every push to `main` deploys **production**; use a branch for previews).

## Stack
- Next.js 15 App Router, React 19, TypeScript, Tailwind v4 (`app/globals.css`, component classes inside `@layer components`), motion (`motion/react`), lucide-react (only icons listed in `components/glass/Icon.tsx` are bundled — add new names there).
- Supabase project `cmxozemscmdlynjcnpad` (region ap-southeast-1). Vercel functions pinned to `sin1` (`vercel.json`) — keep them next to the DB.
- Office: TipTap v3 (docs), @fortune-sheet/react (sheets), ExcelJS + papaparse (import/export), mammoth (.docx import), html-to-docx (`/api/export/docx`).
- TypeScript must stay on **5.9** (TS 7 breaks `next.config.ts`).

## Architecture
- `lib/resources.ts` — single config for every data module (fields, sections, list columns, filters, children). Generic pages `app/(console)/[res]/…` (list, new, [id], edit, impor) render from it.
- `app/(console)/@sheet` — parallel slot with intercepting routes: add/edit/import open as a right **side sheet** (`components/shell/SideSheet.tsx`); `[...rest]` returns null to close it.
- `components/shell/StackView.tsx` — stack navigation; keys on the main slot's segments; `FrozenRouter` freezes only the exiting page.
- `components/shell/ContextMenu.tsx` — global right-click menu (links/rows via `data-href`, phones via `data-ctx-phone`), element menus via `useContextMenu().open(e, items)`.
- `lib/data.ts` — `getMe()` (cached; `auth.getClaims()` + one RPC `me()` for profile+permissions), `listRows`, `getRow`, `resolveRefs`.
- Access: role → module permission matrix in table `permissions`, enforced by RLS via `can_read/can_write` (wrapped as `(select …)`). Approvals (cash, payroll) only by `pimpinan` (DB triggers). Roles: pimpinan, akademik, operasional, manager, admin_akademik, admin_keuangan, pendidik (portal), orang_tua (portal).
- Users are `<username>@cgi-sms.local`; created via RPC `admin_create_user`. Never put passwords in code or chat.
- DB changes: add a numbered file in `supabase/migrations/` and apply it (Supabase MCP `apply_migration` or `supabase db push`). New module tables: `select public.setup_table('<table>', '<module>')` adds std columns, RLS, touch + audit triggers.
- Demo data: rows flagged `is_demo`; `seed_demo()` / `purge_demo()` (pimpinan only).

## Done (as of 18 Dec 2026)
All modules CRUD, PPDB kanban, week calendar with clash detection, finance (invoices → payments → cash, payroll from attendance, P&L export), docs & sheets with versions/locks, print pages (invoice, receipt, reports), settings (users, permission matrix, demo data, Excel import), audit log, side-sheet forms, right-click menus, Excel/CSV import + .xlsx export for every module, WhatsApp contact buttons/templates, STIFIn profiles for student/guardians/teachers/leads (`lib/stifin.ts`, `components/stifin/StifinBadge.tsx`), notification center with one-click actions (`app/(console)/notify-actions.ts`, `components/shell/Notifications.tsx`, bell in header).
- **Mobile bottom nav** (`components/shell/BottomNav.tsx`, phones only): 3 pages picked from the user's permissions (Beranda/Siswa/Kalender first), centre "+" quick-add sheet (writable modules → `/<res>/new` side sheet, Cari, Impor data), Menu opens the sidebar drawer. `main` and toasts are padded for it; viewport uses `viewportFit: "cover"` for safe areas.
- **Ctrl+K command palette + shortcuts** (`components/shell/CommandPalette.tsx`, server action `app/(console)/search-actions.ts`): pages, actions (Tambah/Impor per writable module, tema, sidebar, notifikasi, keluar), data search over students, teachers, leads, invoice numbers and documents (RLS-scoped, skips modules without read), recents in localStorage `cgi-recent`. Shortcuts: Ctrl/⌘K and `/` search, `?` help, `N` new / `I` import in the current module (kalender→jadwal, papan-ppdb→ppdb, keuangan→tagihan), `E` edit on a record page, `g d/k/t/s/p` (t = Tagihan until To Do exists). Single-key shortcuts are off while typing, in the editors, or when any `[role=dialog]` is open. Other components open them with `window.dispatchEvent(new Event("cgi:search" | "cgi:shortcuts"))`.
- **UI/UX overhaul (mobile + desktop, 5 bundles)**:
  - Display prefs `lib/prefs.tsx` (localStorage `cgi-prefs`; settings section `#tampilan` in `components/settings/DisplayPrefs.tsx`): collapse header/nav on scroll, nav size, reduced motion, text size, glass on/off, bottom-nav slots, quick-add favourites, sidebar width + pinned favourites, split view, phone tour. `useMediaNow()` for SSR-safe media queries, `haptic()`.
  - Hold = second menu: `lib/hold.ts` (`useHold`, ring overlay), `components/glass/HoldMenu.tsx` (popover desktop / bottom sheet phone). Morphs: `lib/morph.ts` (`setMorphOrigin` → sheet/palette/detail title grow from the tapped element; clip-path goes on the glass element itself, never an ancestor).
  - Sheets: `components/shell/BottomSheet.tsx`; SideSheet is a draggable bottom sheet on phones. Focus is trapped in sheets/palette (`lib/focus.ts`).
  - Lists (`components/data/ListView.tsx`): phone cards with swipe Edit/Hapus + infinite scroll, filter sheet with live count, desktop table with sticky first column, column chooser (`cgi-cols-<res>`), checkbox/Shift/⌘A selection + bulk bar (status, CSV, delete with undo), inline status menu, month headers for kas/pembayaran, invoice progress bars, empty states. Saved views tabs (`components/data/ViewTabs.tsx`, table `saved_views`). Split view `?peek=<id>` on ≥1280px (`PeekShell`). Server actions in `app/(console)/list-actions.ts`.
  - Delete = soft delete + "Urungkan" toast (`softDelete`/`restoreRecord`, `useUndoDelete`). Toasts support actions; post-redirect toasts via sessionStorage `cgi-flash`.
  - Forms (`RecordForm`): Combobox for long ref lists, Rp-formatted money input, date chips, phone normalising (08…), inline field errors, local drafts (`cgi-draft-<res>[-id]`) with restore, unsaved-changes warning, section jump strip, split Simpan (tambah lagi / ke daftar), Ctrl+Enter.
  - Detail pages: phone action bar + section tabs (`components/data/DetailBar.tsx`), change history from `audit_log`, prev/next record (`[` `]`, order remembered from the list), hover cards on linked records (`components/data/RecordExtras.tsx`).
  - Screens: dashboard "Hari ini" strip + role-ordered clickable KPIs; calendar phone day view, desktop drag-to-move (15-min snap) and click-empty-slot to add, remembered filters; PPDB board phone tabs + "Pindah tahap" sheet + overdue badges; documents read-first on phones.
  - Shell: resizable sidebar with favourites, pull-to-refresh, long-press = context menu, edge-swipe back (standalone), voice search (hold search), offline banner, first-run phone tour, loading skeletons for lists/records/calendar. Ctrl+K has Edit (Shift+Enter) and copy-link on records.
- **PWA**: `app/manifest.ts` (standalone, start `/dashboard`, shortcuts Beranda/Siswa/Kalender/Tagihan), icons in `public/pwa/` (192, 512, maskable 512, apple-touch 180; made from `public/icon.png` on ivory). Service worker `app/sw.js/route.ts` (built per deploy, version = commit SHA): navigations network-first with `/offline` fallback (signed-in pages are never cached), `/_next/static`, `/pwa`, `/brand` cache-first; registered from `ShellEffects` in production via `lib/pwa.ts`, toast "Versi baru… Muat ulang" when a new deploy takes over. `/offline` is static and reloads itself when back online. `middleware.ts` matcher skips `pwa/`, `manifest.webmanifest`, `sw.js`, `offline`. "Pasang aplikasi" row in Pengaturan → Tampilan (`useInstall`; iOS gets Share → Tambah ke Layar Utama steps).

Migration `010_features.sql` is **applied** and adds the DB side for: `todos`, `rooms`/`room_bookings` (clash trigger), `saved_views`, `log_activity()`, `public_register()` (anon PPDB form), `teacher_sessions()`/`teacher_mark()` (teacher portal), `parent_overview()` (parent portal), `admin_link_portal()`, photo columns (`students.photo_path`, `teachers.photo_path`, `profiles.avatar_path`, `payments.proof_path`, bucket `files`), `teachers.availability_grid`.

## Backlog requested by Lord Dimas (build in this order, deploy per phase)
1. ~~Mobile bottom nav bar (lg:hidden, safe-area, center "+" quick-add sheet), pad `main` for it.~~ Done.
2. ~~Global search Ctrl+K (students, teachers, leads, invoice numbers, documents, pages, actions) + keyboard shortcuts (N new, I import, E edit, / search, g d/k/t, ? help).~~ Done (switch `g t` to /todo in step 4).
3. ~~PWA: `app/manifest.ts`, 192/512 icons, minimal service worker + offline page.~~ Done.
4. To Do like Microsoft To Do on `/todo` (My Day, Important, Planned, Tasks, custom lists, shared lists, steps, notes, due date/time, reminder, repeat, assign) and todos shown on the calendar (personal + shared).
5. Photo upload (students, teachers, management profile avatars) to private bucket `files` with signed URLs; payment proof upload.
6. Office in 2 steps: `/dokumen/[id]` = viewer (read-only, export, print), `/dokumen/[id]/edit` = full editor (font family/size, colors, sub/superscript, task list, table merge/split/header, image upload, page break, find & replace, word count, zoom).
7. One-way Google Sheet → app sync per module (service account, "Sync now" + scheduled) and nightly .xlsx backup to a Drive folder. Needs a Google Cloud service account from Lord Dimas (env vars on Vercel).
8. Summary report for documentation (weekly/monthly: students, attendance, finance, PPDB, academics, incidents, complaints) printable + management dashboard.
9. Activity log for all staff (human-readable timeline per person, filters, login events via `log_activity`).
10. Earlier 20 suggestions: parent portal, teacher portal, reminders, report-ready WA, teacher matching, availability grid, room booking, payment proof, public registration form `/daftar`, management dashboard, Ctrl+K, inline quick edit, saved views, shortcuts, hover cards, undo delete, bulk actions, duplicate schedule week, bulk report autofill, PWA.

## Conventions
- Brand: navy #153B59, academic blue #6D91AC, silver #D4DDE5, ivory #F5F6F4, gold #CF9D46; Montserrat / Inter / DM Serif Display (self-hosted via next/font/local).
- Dates/times in Asia/Jakarta; datetime inputs saved with `+07:00`.
- Glass effects are expensive: avoid nested `backdrop-filter`, no animated backgrounds behind glass.
- Before pushing: `npx tsc --noEmit` and `npm run build` must pass.
