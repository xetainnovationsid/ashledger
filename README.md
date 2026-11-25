# Ashledger

*Assessing loss with accuracy and care.*

Aplikasi web mobile-first (PWA) untuk petugas investigasi DPKP Kota Surabaya: mencatat, menilai, dan memvalidasi kerugian materiil akibat kebakaran secara terstandar dan dapat dipertanggungjawabkan.

> Status: **Fase 1 selesai** (fondasi: skema database, RLS, modul kalkulasi, impor baseline). Wizard input, auth, PDF, dashboard, dan PWA dikerjakan di fase berikutnya. README lengkap menyusul di Fase 5.

## Menjalankan
```bash
npm install
npm run dev        # http://localhost:3000
npm run test       # unit test + test migration/RLS (PGlite, tanpa database eksternal)
npm run lint
npm run build
npm run import:baseline   # membuat supabase/seed/baseline_statistik.sql dari data/*.csv
```
Salin `.env.example` ke `.env.local` hanya setelah proyek Supabase tersedia. Jangan commit `.env.local`.

## Database
`supabase/migrations/` berisi SQL Postgres murni yang kompatibel Supabase, berurutan dan bisa diulang. Untuk memindahkannya ke proyek Supabase baru: jalankan berkas-berkas itu berurutan (SQL Editor atau `supabase db push`), lalu `supabase/seed/baseline_statistik.sql`. Data referensi awal adalah **placeholder ilustrasi** berstatus “perlu divalidasi DPKP”.

## Dokumen
- [Metodologi](docs/metodologi.md) · [Kamus data](docs/kamus-data.md)
