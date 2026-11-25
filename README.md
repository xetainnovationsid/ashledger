# Ashledger

*Assessing loss with accuracy and care.*

Aplikasi web mobile-first (PWA) untuk petugas investigasi DPKP Kota Surabaya: mencatat, menilai, dan memvalidasi kerugian materiil akibat kebakaran secara terstandar dan dapat dipertanggungjawabkan.

> Status: **Fase 4 selesai** (ekspor PDF per kejadian, dashboard rekap + ekspor CSV, dashboard kualitas data, PWA dan sinkronisasi offline-first). Fase 5: polish, halaman Metodologi dan kamus data in-app, README lengkap.

Tanpa proyek Supabase, aplikasi berjalan dalam **mode lokal**: data di IndexedDB perangkat dan akun demo (bukan autentikasi sungguhan). Setelah `.env.local` diisi dan login dengan akun sungguhan, sinkronisasi otomatis aktif. Bagian Supabase (login dan sinkron) **belum diuji terhadap proyek sungguhan**; alur sinkronnya diuji dengan server tiruan yang meniru aturan database.

## Menjalankan
```bash
npm install
npm run dev        # http://localhost:3000
npm run test       # unit test + test migration/RLS (PGlite, tanpa database eksternal)
npm run lint
npm run build
npm run import:baseline   # membuat supabase/seed/baseline_statistik.sql dari data/*.csv
node scripts/make-icons.mjs  # (opsional) membuat ulang ikon PWA
```
Salin `.env.example` ke `.env.local` hanya setelah proyek Supabase tersedia. Jangan commit `.env.local`.

## Database
`supabase/migrations/` berisi SQL Postgres murni yang kompatibel Supabase, berurutan dan bisa diulang. Untuk memindahkannya ke proyek Supabase baru: jalankan berkas-berkas itu berurutan (SQL Editor atau `supabase db push`), lalu `supabase/seed/baseline_statistik.sql`. Data referensi awal adalah **placeholder ilustrasi** berstatus “perlu divalidasi DPKP”.

## Dokumen
- [Metodologi](docs/metodologi.md) · [Kamus data](docs/kamus-data.md)

## Offline dan PWA
- Semua halaman statis; id kejadian dibawa lewat `?id=`, sehingga halaman dapat disimpan service worker dan dibuka tanpa sinyal.
- Service worker (`public/sw.js`) hanya aktif pada build produksi (`npm run build` lalu `npm run start`). Buka aplikasi sekali saat online agar halaman dan skripnya tersimpan.
- Draf dan data contoh tidak dikirim ke server; kejadian dikirim saat diajukan. Perubahan di dua tempat tidak saling menimpa: ditandai konflik dan dipilih manual.
- Data referensi (harga, depresiasi, aturan) belum disinkronkan; di Supabase diedit langsung di database.
- Riwayat perubahan lokal tidak ikut terkirim; di server, riwayat dicatat oleh trigger database.

## Data contoh
Admin dapat memuat 10 kejadian dummy dari halaman Data referensi. Semuanya bertanda "Data contoh" dan tidak ikut disinkronkan.
