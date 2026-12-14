# Ashledger

*Assessing loss with accuracy and care.*

Aplikasi web mobile-first (PWA) untuk petugas investigasi **DPKP Kota Surabaya**: mencatat, menilai, dan memvalidasi
kerugian materiil akibat kebakaran secara terstandar, objektif, dan dapat dipertanggungjawabkan.

## Masalah yang ditangani

DPKP belum punya metode baku menaksir kerugian. Kerugian hanya tercatat sebagai satu angka taksiran tanpa dasar (kosong
pada 73% record 2022, banyak angka bulat berulang). **Akar masalahnya: basis penilaian dan validator tidak dicatat.**
Ashledger menjawabnya dengan:

- setiap nilai memuat **basis penilaian, nilai awal, nilai final, penilai, validator, tanggal validasi**;
- hasil selalu berupa **rentang** (minimum, tengah, maksimum) dengan rumus yang terbuka;
- kekosongan adalah **keputusan tercatat** ("tidak ditaksir" + alasan), bukan data hilang;
- record **tidak dapat ditutup** sebelum kolom wajib terisi dan nilai final divalidasi orang selain penilai;
- setiap perubahan masuk **audit trail** (siapa, kapan, nilai lama dan baru, versi referensi);
- angka referensi (harga satuan, depresiasi, rentang kerusakan) **bisa diedit admin, berversi, dan berlabel "perlu divalidasi DPKP"**.

Nada aplikasi netral dan tenang: tanpa gamifikasi, tanpa istilah dramatis.

## Fitur

| Area | Isi |
|---|---|
| Input | Wizard 4 langkah (Kejadian → Aset terdampak → Tingkat kerusakan → Hasil dan basis), checklist kerusakan bergambar, tooltip dan contoh pengisian, taksir cepat, inventaris terpandu usaha kecil, foto bukti, "Gunakan lokasi saat ini" (mengisi koordinat, alamat, kecamatan, dan kelurahan; keduanya wajib) |
| Lahan | Harga tanah referensi per kelurahan (NJOP 2024) dan harga pasar per kecamatan; komponen Lahan ditambahkan otomatis saat kelurahan dipilih; hanya nilai tengah yang masuk hitungan |
| Bantuan AI | Usulan isian dari catatan teks, deskripsi foto, dan draf narasi laporan. Hanya mengusulkan: tidak pernah menentukan kerusakan atau nilai ([detail](docs/ai-deskripsi.md)) |
| Penilaian | Bangunan (luas × harga satuan × kerusakan × depresiasi), isi bangunan/kendaraan/mesin/stok (item × nilai pasar × % rusak), kerusakan sebagai pita persentase (tidak ada, terdampak, ringan, berat, hancur) dengan persentase manual di dalam pita, nilai sebelum kejadian dan aset diselamatkan (diturunkan), bangunan dan isi terpisah dengan total, hasil rentang dengan rincian rumus |
| Alur | Draft → Diajukan → Divalidasi / Dikembalikan (dengan komentar) → Ditutup; status "Dalam pendataan" dengan pengingat tindak lanjut |
| Peran | Petugas Investigasi, Validator, Pimpinan, System Admin; tingkatnya System Admin > Pimpinan > Validator > Petugas. Akun baru didaftarkan manual oleh System Admin atau Pimpinan (akses dijaga RLS di database) |
| Admin | Data referensi berversi (terkunci setelah aktif), aturan kapan taksiran wajib/opsional/tidak ditaksir, kelola pengguna dan peran, audit trail |
| Keluaran | Laporan PDF per kejadian, berkas terverifikasi dengan token dan QR (halaman `/verifikasi`), rekap (per bulan, kecamatan, jenis objek, penyebab, per kejadian dan per m², aset diselamatkan) dengan ekspor CSV, dashboard kualitas data. Rekap untuk akun yang tersinkron hanya menghitung catatan yang sudah sampai di server, agar sama di semua akun |
| Offline | Simpan lokal (IndexedDB), PWA, sinkronisasi otomatis saat tersambung, deteksi konflik, Background Sync dan lencana jumlah catatan belum terkirim di ikon aplikasi (Chrome/Edge; tidak berjalan bila aplikasi ditutup sepenuhnya) |
| Informasi | Halaman Kondisi Saat Ini (statistik 2025–2026 dihitung dari CSV), Metodologi (termasuk harga tanah dan sinkronisasi), Panduan petugas, Kamus data |

## Tech stack

Next.js 16 (App Router) + TypeScript + Tailwind 4, Supabase (Postgres, Auth, Storage, RLS), Zod, `@react-pdf/renderer`,
Recharts, KaTeX, Dexie (IndexedDB), service worker, Vitest. Komponen UI ditulis sendiri dengan pola shadcn
(class-variance-authority + tailwind-merge); CLI shadcn tidak dipakai.

## Menjalankan

Prasyarat: Node.js 24 dan npm.

```bash
npm install
npm run dev        # http://localhost:3000
npm run test       # seluruh tes (kalkulasi, database/RLS di PGlite, sinkronisasi, PDF, service worker)
npm run lint
npm run build      # build produksi (service worker hanya aktif pada build produksi)
npm run start
```

Perintah lain:

```bash
npm run import:baseline   # membuat supabase/seed/baseline_statistik.sql dari data/*.csv
npm run docs:kamus        # membuat ulang docs/kamus-data.md dari kamus di aplikasi
node scripts/make-icons.mjs   # membuat ulang ikon PWA
npm run gen:harga-tanah   # membuat ulang data harga tanah bawaan dari data/referensi/*.csv
npm run ai:worker         # memproses antrean deskripsi foto (lihat docs/ai-deskripsi.md)
```

### Mode lokal (tanpa Supabase)

Tanpa `.env.local`, aplikasi berjalan **sepenuhnya di perangkat**: data di IndexedDB dan masuk dengan **akun demo**
(Petugas, Validator, Pimpinan, Admin). Akun demo hanya untuk mencoba alur; bukan autentikasi sungguhan. Admin dapat
memuat **10 kejadian contoh (dummy)** dari halaman Data referensi untuk melihat rekap dan dashboard; semuanya bertanda
"Data contoh" dan tidak ikut disinkronkan.

### Memindahkan ke Supabase

Skema ditulis sebagai SQL Postgres murni yang kompatibel Supabase, jadi tinggal dijalankan di proyek baru.

1. Buat proyek Supabase.
2. Jalankan berkas `supabase/migrations/*.sql` **berurutan** (SQL Editor, atau `supabase link` lalu `supabase db push`).
   Semuanya idempoten. Migration `…0400_storage.sql` membuat bucket privat `bukti` bila Storage tersedia.
3. Muat statistik baseline: jalankan `supabase/seed/baseline_statistik.sql` (dihasilkan dari CSV oleh `npm run import:baseline`).
4. Salin `.env.example` menjadi `.env.local` dan isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   `SUPABASE_SERVICE_ROLE_KEY` hanya untuk skrip server dan **jangan pernah** dimasukkan ke klien atau repo.
5. Buat pengguna di Supabase Auth. Profil dibuat otomatis dengan peran `petugas`; naikkan peran lewat SQL:
   `update profiles set role = 'admin' where id = '<id pengguna>';`
6. Ganti data referensi placeholder: buat versi baru dari halaman Data referensi (atau SQL), isi angka yang divalidasi DPKP
   beserta sumbernya, lalu aktifkan (`select aktifkan_versi('<id versi>')` atau tombol di aplikasi).

7. Variabel lingkungan lain bersifat opsional (lihat `.env.example`): `NEXT_PUBLIC_APP_URL` (tautan verifikasi),
   `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (masuk dengan Google), `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (CAPTCHA),
   `AI_API_KEY`/`AI_MODEL`/`AI_BASE_URL`/`AI_WORKER_SECRET`/`CRON_SECRET` (bantuan AI; kosong = AI nonaktif), dan
   `GEOCODER_URL` (pencari alamat untuk "Gunakan lokasi saat ini"; kosong memakai OpenStreetMap Nominatim, cukup untuk
   pemakaian ringan). Hanya koordinat yang dikirim ke layanan peta.

> Aplikasi ini sudah dijalankan terhadap Supabase sungguhan (login, sinkronisasi, dan RLS), tetapi **checklist
> [uji Supabase](docs/uji-supabase.md) belum diselesaikan seluruhnya** dan belum ada uji otomatis terhadap proyek live.
> Skema, RLS, dan trigger diuji di Postgres in-memory (PGlite); mesin sinkronisasi diuji dengan server tiruan yang meniru
> aturan database. Lanjutkan checklist itu sebelum dipakai untuk data sungguhan.

## Struktur

```
src/app/            halaman dan route (id kejadian lewat ?id=); src/app/api: geocode, AI, login Google
src/components/     UI (wizard, dashboard, PDF, panel validasi, editor referensi, ...)
src/lib/calc/       perhitungan murni tanpa UI/DB: bangunan, isi, rentang, aturan, status, penutupan, kualitas, dashboard
src/lib/db/         penyimpanan lokal (Dexie), alur validasi, versi referensi, data contoh
src/lib/sync/       pemeta data, mesin sinkron, adapter Supabase, Background Sync dan lencana aplikasi
src/lib/ref/        data referensi bawaan (placeholder) dan harga tanah per kelurahan
src/lib/pdf/        model dan dokumen laporan PDF
src/lib/content/    kamus data
supabase/migrations/  skema, trigger, RLS, storage, referensi placeholder, versioning, dukungan sinkron
supabase/tests/     tes database (PGlite): RLS, alur status, penutupan, audit, kamus
data/               CSV statistik kebakaran Surabaya (Jan 2025 – Okt 2026); data/referensi: NJOP dan harga pasar tanah
docs/               metodologi dan kamus data
public/sw.js        service worker
```

## Pengujian

`npm run test` menjalankan, antara lain:

- unit test seluruh modul kalkulasi (termasuk statistik baseline yang dihitung ulang dari CSV: 602 kejadian, Rp38,858 miliar, 51% non-bangunan, 56% penyebab dalam penyelidikan);
- seluruh migration di Postgres in-memory dengan peran dan RLS: siapa boleh apa, alur status, validator ≠ penilai, penutupan ditolak bila kolom wajib kosong, audit trail, penguncian versi referensi;
- kamus data dicocokkan dengan skema database;
- alur validasi, audit, versi referensi, dan sinkronisasi dua perangkat (IndexedDB tiruan);
- PDF terbentuk untuk semua kejadian contoh, logika service worker, dan kontras warna WCAG AA yang dibaca dari `globals.css`.

Tidak ada tes otomatis untuk tampilan di perangkat sungguhan; antarmuka diperiksa manual di browser.

## Daftar asumsi yang perlu divalidasi DPKP

Semua ini adalah pilihan kerja saya, bukan ketentuan resmi.

**Data referensi**
1. Angka harga satuan, faktor depresiasi, dan rentang persentase kerusakan untuk **bangunan** ditandai tervalidasi DPKP atas konfirmasi pengelola proyek (Desember 2026); dokumen rujukannya belum dilampirkan, dan angkanya masih sama dengan contoh ilustrasi awal. Lampirkan sumbernya dengan membuat versi baru.
2. Rentang minimum dan maksimum hasil mengikuti rentang persentase tingkat kerusakan (bukan sebaran statistik); harga satuan dan depresiasi diperlakukan sebagai satu nilai.
3. Kelas bangunan, jumlah tingkat kerusakan (empat), dan pita umur depresiasi hanyalah draf kerja.
4. Aturan kapan taksiran wajib: hanya bangunan yang wajib (minimal satu komponen ditaksir). Kendaraan dan objek non-bangunan (lahan, sampah, lain-lain) belum masuk lingkup penilaian DPKP saat ini, jadi berstatus "tidak ditaksir" dan tetap berlabel perlu divalidasi. Petugas masih boleh menaksirnya bila perlu.

**Alur dan validasi**
5. Kolom wajib sebelum ditutup: jam, koordinat (lintang dan bujur), luas terdampak, penyebab. Kolom boleh kosong bila ada alasan tercatat.
6. Validator tidak boleh sama dengan penilai, termasuk admin yang kebetulan menilai sendiri.
7. Record yang ditutup tidak dapat dibuka kembali (belum ada mekanisme pembukaan).
8. Mengubah dasar penilaian setelah dikembalikan membatalkan validasi sebelumnya.
9. `nilai_awal` adalah nilai tengah hasil hitung; nilai final hanya ditetapkan validator.
10. Taksir cepat dan keterangan pemilik tidak dapat ditandai "terverifikasi".
11. Draf hanya dapat dibaca pemiliknya; validator, pimpinan, dan admin dapat melihat kejadian setelah diajukan. Pimpinan hanya membaca.

**Pita kerusakan, nilai sebelum kejadian, dan kelompok**
21. Pita awal: tidak ada 0%, terdampak 0–10%, ringan 10–25%, berat 25–50%, hancur 50–100% (angka contoh; batas pita inklusif dan dapat diubah admin).
22. Persentase manual menjadi nilai tengah; batas pita tetap menjadi minimum dan maksimum, sehingga hasil tetap berupa rentang.
23. Aset diselamatkan = nilai sebelum kejadian − kerugian per komponen (tidak di bawah nol), tanpa isian manual. Nilai sebelum kejadian dihitung otomatis dan boleh diganti petugas dari dokumen (ditandai manual dan tercatat).
24. Kelompok “isi” = isi bangunan + mesin + stok; kendaraan, lahan, dan sampah masuk “lainnya”. Kerugian yang lebih besar dari nilai sebelum kejadian ditolak saat pengajuan.
25. Kerugian tidak langsung (gangguan usaha, dsb.) hanya dicatat dan tidak dihitung; tidak diekspor ke CSV.

**Data dan laporan**
12. Dashboard memisahkan nilai final dari taksiran awal dan tidak menjumlahkannya. Nilai per kejadian memakai nilai final bila ada, selain itu nilai tengah taksiran.
13. Ekspor CSV hanya sampai tingkat kecamatan (tanpa alamat dan koordinat) untuk melindungi korban.
14. Angka "bulat" pada kualitas data didefinisikan sebagai kelipatan Rp1.000.000 untuk nilai komponen dan Rp500.000 untuk taksiran bulanan baseline.
15. Statistik baseline (Kondisi Saat Ini) dihitung dari CSV pada folder `data/`; data per kejadian pada demo seluruhnya dummy.
16. Dasar pedoman: Permendagri 114/2018 hanya mencontohkan taksiran tanpa metode baku (temuan kajian). Aplikasi ini tidak mengklaim standar resmi apa pun.

**Offline dan sinkronisasi**
17. Draf disimpan lokal lebih dulu, lalu disinkronkan berkala saat ada jaringan; draf dapat dilanjutkan kembali dari server dengan akun pemilik yang sama.
18. Perubahan di dua tempat tidak saling menimpa: ditandai konflik dan dipilih manual.
19. Data referensi belum disinkronkan; setelah migrasi diubah langsung di database. Riwayat perubahan lokal tidak ikut terkirim, dan di server riwayat dicatat oleh trigger sesuai waktu sinkron.
20. Foto yang sudah diunggah belum diunduh ke perangkat lain.

## Batasan yang diketahui

- Migrasi, RPC Draft, trigger, dan RLS diuji di PGlite; sync engine diuji dengan fake remote dan fake-indexeddb. Adapter Supabase/PostgREST dan Storage belum diverifikasi terhadap proyek Supabase live.
- Service worker diuji logikanya dengan tiruan Cache API; Background Sync dan lencana aplikasi baru diuji logikanya dan belum dicoba di perangkat sungguhan. Keduanya hanya Chrome/Edge dan tidak dapat mengirim data bila aplikasi sudah ditutup sepenuhnya. Coba pada build produksi: buka aplikasi saat online, lalu matikan jaringan.
- Tata letak PDF belum diperiksa secara visual; isinya diuji dan PDF terbentuk valid.
- Belum diuji pada perangkat Android/iOS fisik, termasuk pengambilan foto lewat kamera dan lokasi saat ini.
- Harga tanah belum dapat diubah atau diaktifkan admin dari aplikasi; angkanya dibundel dari CSV. Rentang harga tanah bersifat informasi, hanya nilai tengah yang masuk hitungan.
- Isian rupiah dibatasi Rp 100 miliar hanya di formulir (bukan di database), dan hasil kali jumlah × nilai belum dibatasi.
- Rekap membaca salinan lokal (jeda sekitar 30 detik), bukan agregat langsung dari server. Penghapusan seluruh record langsung di server belum terdeteksi sinkronisasi.
- Akun demo bukan autentikasi; jangan dipakai di lingkungan produksi (otomatis tidak tersedia setelah Supabase dikonfigurasi).

## Keamanan dan privasi

- Tidak ada secret di repositori: gunakan `.env.local` (diabaikan git); `.env.example` hanya berisi nama variabel.
- Akses data dijaga RLS dan trigger di database; pemeriksaan peran di klien hanya mengatur tampilan.
- Data korban sensitif: ekspor dan laporan dirancang seminimal mungkin; foto disimpan di bucket privat.

## Dokumen

- [Metodologi](docs/metodologi.md) · [Kamus data](docs/kamus-data.md) · [Bantuan AI](docs/ai-deskripsi.md) · [Checklist uji Supabase](docs/uji-supabase.md) (juga tersedia di aplikasi: `/metodologi`, `/kamus-data`, `/panduan`)
