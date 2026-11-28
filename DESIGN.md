# Ashledger: Design Document

> *"Assessing loss with accuracy and care"*

Dokumen ini merangkum desain Ashledger, aplikasi web dan PWA *offline-first* untuk DPKP Kota Surabaya. Aplikasi ini membantu petugas investigasi mencatat, menghitung, memvalidasi, dan mendokumentasikan kerugian materiil akibat kebakaran secara terstandar.

Status: **Draft**. Bagian bertanda **[Perlu Dikonfirmasi]** belum final dan perlu diverifikasi terhadap kode atau keputusan tim.

---

## 1. Latar Belakang & Masalah

- Pencatatan taksiran kerugian sebelumnya berupa satu angka agregat bulanan tanpa basis yang jelas (terlihat pada data historis di `/kondisi-saat-ini`).
- Angka tanpa rincian tidak bisa diaudit, sehingga sulit dipakai untuk evaluasi internal dinas.
- Warga terdampak membutuhkan dokumen rinci untuk mengurus klaim asuransi dan bantuan pemulihan.

## 2. Tujuan dan Non-Goals

**Tujuan**
- Menghasilkan penilaian kerugian yang terstandar, transparan, dan dapat ditelusuri.
- Tetap bisa dipakai di lapangan tanpa sinyal.
- Menegakkan alur validasi dan pemisahan peran dengan jaminan di level database.

**Non-goals (saat ini)**
- Bukan sistem klaim asuransi atau sistem pembayaran bantuan.
- Bukan pengganti penilaian profesional; hasil berupa rentang untuk didukung keputusan petugas.

## 3. Peran Pengguna

| Peran | Tanggung jawab utama |
|---|---|
| Petugas Investigasi | Membuat dan mengisi penilaian, mengajukan untuk validasi |
| Validator | Memvalidasi atau mengembalikan penilaian (komentar wajib saat dikembalikan) |
| Pimpinan | Melihat dashboard dan ringkasan, menutup penilaian yang sudah divalidasi |
| Admin | Mengelola data referensi (harga satuan, depresiasi) dan pengguna |

**Aturan inti:** penilai tidak boleh sama dengan validator.

## 4. Alur Status Penilaian

```
draft ──► diajukan ──► divalidasi ──► ditutup
                 │
                 └──► dikembalikan (wajib komentar) ──► draft
```

- Transisi hanya boleh dilakukan oleh peran yang berwenang.
- Setiap transisi tercatat di audit log.
- Penutupan hanya dari status `divalidasi`.

## 5. Alur Penilaian (Wizard 4 Langkah)

1. **Kejadian**: lokasi, waktu, dan informasi umum kejadian.
2. **Aset terdampak**: bangunan, isi (isi bangunan, mesin, stok), dan kelompok lainnya.
3. **Tingkat kerusakan**: pita kerusakan per aset.
4. **Hasil dan basis**: perhitungan rentang dan dasar perhitungannya.

**Prinsip "Kosong bukan hilang"**
- Komponen yang tidak diisi harus dicatat sebagai keputusan eksplisit, yaitu *"tidak ditaksir"* dengan alasan.
- Komponen kosong tidak boleh diam-diam dihitung sebagai Rp0.

## 6. Model Perhitungan

**Input**
- Pita kerusakan: *Tidak ada kerusakan, Terdampak, Ringan, Berat, Hancur*.
- Harga satuan per m².
- Faktor depresiasi berdasarkan umur bangunan.
- Nilai pasar barang atau isi.

**Output**
- **Minimum**, **Nilai Tengah**, dan **Maksimum** kerugian (rentang terbuka, bukan angka tunggal).
- **Nilai Sebelum Kejadian** (dihitung otomatis).
- **Aset Diselamatkan** = Nilai Sebelum Kejadian − Kerugian.

**Aturan**
- Kerugian tidak langsung (keterangan) dicatat terpisah dan **tidak** masuk hitungan.
- Rumus lengkap per pita dan per kelompok **[Perlu Dikonfirmasi]**, cukup dirujuk dari halaman `/metodologi` dan diuji dengan test unit.

**Data referensi**
- Harga satuan dan depresiasi dikelola di `/admin/referensi` dan **diversioning** (lihat bagian 13).

## 7. Arsitektur

```
┌──────────────────────────────────────────────┐
│ Client (PWA, Next.js App Router)             │
│  - UI wizard, hasil, validasi, dashboard     │
│  - Kalkulasi rentang (pure function)         │
│  - Dexie (IndexedDB): penyimpanan lokal      │
│  - Sync engine: outbox → Supabase            │
└───────────────┬──────────────────────────────┘
                │ HTTPS (Supabase client)
┌───────────────▼──────────────────────────────┐
│ Supabase                                     │
│  - Postgres: tabel penilaian, referensi,     │
│    audit log                                 │
│  - RLS: akses per peran                      │
│  - Trigger: validasi status, pemisahan       │
│    peran, audit log                          │
│  - Auth                                      │
└──────────────────────────────────────────────┘
```

- **Modul kalkulasi** harus murni (tanpa side effect) agar bisa diuji dan dipakai ulang di client maupun server.
- **Laporan PDF** dibuat di client dengan `@react-pdf/renderer` dengan format A4 siap cetak.

## 8. Offline-First dan Sinkronisasi

- Semua perubahan ditulis ke Dexie lebih dulu, lalu masuk ke *outbox* untuk dikirim ke Supabase saat online.
- Setiap entitas memiliki `version` (atau `updated_at`) untuk *optimistic locking*.
- Halaman `/offline` menampilkan status antrean dan data yang belum tersinkron.

**Keputusan yang harus jelas [Perlu Dikonfirmasi]**
- Strategi konflik jika dua perangkat mengubah penilaian yang sama. Rekomendasi: tolak penulisan yang versinya usang, lalu tampilkan layar penyelesaian konflik. Hindari *last-write-wins* untuk data investigasi.
- Batas umur data offline dan cara membersihkan data yang sudah tersinkron.

## 9. Keamanan dan Audit

- **Autentikasi** lewat Supabase Auth (`@supabase/ssr`).
- **Otorisasi** ditegakkan di RLS, bukan hanya di UI. Pemeriksaan di UI hanya untuk pengalaman pengguna.
- **Audit log** bersifat append-only: tidak ada `UPDATE` atau `DELETE` untuk peran mana pun.
- **Validasi input** di client (untuk UX) dan di server/DB (untuk integritas). Hasil kalkulasi yang disimpan harus dihitung ulang atau diverifikasi di server saat submit.
- **Mode demo** (`login-form.tsx`) harus dinonaktifkan secara build-time di produksi.

## 10. Tech Stack

| Area | Teknologi |
|---|---|
| Framework | Next.js 16.4.6 (App Router, Turbopack) |
| UI | React 19.3.0, TypeScript, Tailwind CSS 4.3.3 |
| Ikon, motion, grafik | `lucide-react`, `motion`, `recharts` |
| Laporan | `@react-pdf/renderer` |
| Penyimpanan lokal | Dexie (IndexedDB) |
| Backend | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) |
| Pengujian | Vitest (22 file, 257 test termasuk PGlite untuk uji DB) |

## 11. Peta Halaman

**Publik / dokumentasi**
- `/` landing
- `/metodologi`, `/panduan`, `/kamus-data`, `/kondisi-saat-ini`

**Operasional**
- `/masuk`
- `/kejadian` (daftar), `/kejadian/baru`, `/kejadian/[id]/ubah`, `/kejadian/[id]/lihat`
- `/validasi`
- `/dashboard`
- `/kualitas-data`
- `/audit`
- `/admin/referensi`
- `/offline`

## 12. Strategi Pengujian

- **Unit**: modul kalkulasi (tiap pita, batas nilai, aset kosong, depresiasi).
- **DB**: trigger, RLS, dan aturan status menggunakan PGlite.
- **Komponen**: wizard, validasi form, dan alur kembalikan dengan komentar.
- **Aksesibilitas**: kontras WCAG AA (sudah ada di `contrast.test.ts`).
- **Offline**: skenario putus sinyal lalu sinkron ulang, termasuk konflik versi.

## 13. Risiko dan Trade-off

1. **Konflik sinkronisasi offline.** Risiko data hilang bila tidak ada penanganan versi. Mitigasi: optimistic locking dan layar resolusi konflik.
2. **Kalkulasi di client.** Hasil bisa diubah lewat devtools atau dimanipulasi sebelum submit. Mitigasi: server menghitung ulang dan membandingkan dengan nilai yang dikirim.
3. **Referensi harga berubah.** Jika harga diperbarui, penilaian lama bisa berubah hasilnya. Mitigasi: simpan snapshot referensi (versi harga dan depresiasi) pada setiap penilaian.
4. **Mode demo di produksi.** Risiko bypass autentikasi. Mitigasi: nonaktifkan lewat build flag dan tambahkan test.
5. **Ukuran bundle PWA.** `motion`, `recharts`, dan `@react-pdf/renderer` berat untuk perangkat lapangan. Mitigasi: *dynamic import* untuk PDF dan grafik, serta ukur dengan analyzer.
6. **Sinkronisasi skema.** Skema Dexie dan Postgres bisa tidak selaras. Mitigasi: satu sumber definisi tipe, dan test kontrak untuk payload.
7. **Salah tafsir rentang.** Pengguna atau pembaca PDF bisa menganggap rentang sebagai angka pasti. Mitigasi: label jelas di UI dan laporan, serta penjelasan di `/metodologi`.
8. **Audit log dapat dimanipulasi jika trigger dilewati.** Mitigasi: cabut hak `UPDATE`/`DELETE` dari role aplikasi.

## 14. Pertanyaan Terbuka

- Apakah penilaian boleh diedit setelah `divalidasi` atau hanya bisa dibuka sebagai revisi baru?
- Siapa yang berwenang mengubah data referensi, dan apakah perlu persetujuan dua pihak?
- Berapa lama data offline boleh disimpan di perangkat, dan bagaimana kebijakan saat perangkat hilang?
- Apakah ada kebutuhan multi-kota di masa depan, atau cukup Surabaya saja?
- Apakah hasil PDF perlu tanda tangan digital atau cukup tanda tangan basah?

## 15. Keputusan Desain Utama

| Keputusan | Alasan | Alternatif yang ditolak |
|---|---|---|
| Hasil berupa rentang terbuka | Mencerminkan ketidakpastian taksiran | Satu angka tunggal (menyesatkan) |
| Offline-first dengan Dexie | Petugas bekerja di lokasi tanpa sinyal | Online-only (tidak praktis di lapangan) |
| Aturan validasi di DB | Integritas tidak bergantung pada klien | Hanya validasi di UI (mudah dilewati) |
| Kalkulasi sebagai fungsi murni | Mudah diuji dan dipakai ulang | Logika tersebar di komponen |
| Referensi bervesi | Penilaian lama tetap dapat direproduksi | Tabel referensi yang ditimpa |
