# Ashledger

Web app mobile-first (PWA) untuk petugas investigasi DPKP Kota Surabaya: mencatat, menilai, dan memvalidasi kerugian materiil akibat kebakaran secara terstandar dan bisa dipertanggungjawabkan.
Tagline: "Assessing loss with accuracy and care."

## Konteks masalah
- DPKP belum punya metode/SOP baku. Kerugian hanya satu angka taksiran tanpa dasar, kosong di 73% record 2022, banyak angka bulat berulang.
- AKAR KUNCI: basis penilaian dan validator tidak dicatat.
- Tidak ada validasi wajib sebelum record ditutup, tidak ada kamus data.
- Kerugian lahan, sampah, kendaraan tidak ditaksir (tidak ada aturan kapan wajib).
- Taksiran awal tidak pernah diperbarui jadi nilai final.
- Petugas tidak dilatih menaksir; penilaian bangunan butuh keahlian teknik sipil.
- Usaha kecil tidak punya catatan stok/aset.

## Aturan yang tidak boleh dilanggar
1. JANGAN mengarang standar resmi atau tarif pemerintah. Semua angka referensi (harga satuan, faktor depresiasi) harus editable oleh admin, berversi, dan berlabel "perlu divalidasi DPKP".
2. Data per kejadian untuk demo harus DUMMY dan ditandai jelas. Statistik baseline dihitung dari file CSV di `data/`, jangan hardcode angkanya.
3. Setiap nilai kerugian WAJIB punya: basis_penilaian, nilai_awal, nilai_final, penilai, validator, tanggal_validasi.
4. Record tidak boleh ditutup sebelum kolom wajib terisi dan nilai final divalidasi.
5. Kekosongan harus berupa keputusan tercatat ("tidak ditaksir" + alasan), bukan data hilang.
6. Hasil penilaian selalu RENTANG (min, tengah, max) dengan rincian rumus transparan.
7. Setiap perubahan tercatat di audit trail (siapa, kapan, nilai lama/baru, versi referensi).
8. Jangan commit secret. Pakai `.env.local`, sediakan `.env.example`.

## Nada & bahasa
Subjeknya musibah: bahasa netral, tenang, empatik. Tanpa gamifikasi (badge, skor, emoji perayaan), tanpa istilah dramatis. UI berbahasa Indonesia; kode, nama variabel, dan komentar dalam bahasa Inggris. Desain bersih, warna kalem, tombol besar untuk dipakai di lapangan, kontras baik.

## Role
Petugas Investigasi (input di lokasi, sering offline), Validator (idealnya teknik sipil), Pimpinan (dashboard), Admin (data referensi & aturan).

## Tech stack
Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, Supabase (Postgres, Auth, Storage, RLS per role), Zod, @react-pdf/renderer, Recharts, service worker (PWA/offline), Vitest.

## Konvensi kode
- Logic perhitungan = fungsi murni di `src/lib/calc/`, tanpa dependensi UI/DB, wajib punya unit test.
- Validasi input dengan Zod, skema dibagi pakai di client dan server.
- Akses data lewat Supabase dengan RLS; jangan percaya cek role di client saja.
- Migration SQL di `supabase/migrations/`, berurutan dan bisa diulang.
- Komponen kecil, server components bila bisa, client components hanya bila perlu interaksi.
- Format uang Rupiah lewat satu helper; hindari floating point untuk uang (pakai integer rupiah).

## Struktur folder (target)
- `src/app/` halaman dan route
- `src/lib/calc/` perhitungan kerugian (+ `*.test.ts`)
- `src/lib/db/` klien dan query Supabase
- `src/components/` UI
- `supabase/migrations/` skema
- `data/` CSV statistik kebakaran Surabaya (Jan 2025 - Okt 2026)
- `docs/` metodologi dan kamus data

## Perintah
- `npm run dev` jalankan lokal
- `npm run test` unit test
- `npm run lint` dan `npm run build` harus lolos sebelum commit

## Batasan UI/UX Redesign
- Perubahan redesign hanya menyentuh lapisan visual (layout, navigasi, tipografi, palet warna, konsistensi komponen, responsivitas).
- JANGAN mengubah rumus kalkulasi/depresiasi (`src/lib/calc/`), skema DB/RLS, autentikasi/hak akses, mekanisme offline/sinkronisasi, maupun alur kerja pencatatan dan validasi.
- Sebelum mengubah tampilan halaman atau komponen UI, baca `docs/redesign-guidelines.md` untuk daftar perbaikan per halaman, 10 komponen UI standar, dan kriteria verifikasi pasca-redesign.

## Cara kerja
Kerjakan bertahap per fase. Selesai tiap fase: berhenti, ringkas hasil dan asumsi, jalankan test/lint/build, commit, baru lanjut.
1. Setup, skema DB + migration + RLS, modul kalkulasi + test, impor CSV baseline
2. Wizard input kejadian dan aset, hasil rentang, foto bukti
3. Auth/role, alur validasi + validasi wajib sebelum tutup, audit trail, tabel referensi admin
4. Ekspor PDF, dashboard rekap, dashboard kualitas data, PWA/offline
5. Polish, seed demo, halaman Metodologi dan kamus data, README