# Panduan & Batasan UI/UX Redesign Ashledger

Dokumen ini menjadi acuan tunggal (*single source of truth*) dari hasil **Screening UI/UX Redesign Ashledger** agar seluruh perubahan antarmuka tetap terarah pada *Visual Improvement* tanpa mengubah logika inti sistem.

## 1. Tujuan & Pendekatan
- **Fokus**: *Visual Improvement* di seluruh halaman PWA Ashledger agar tampil lebih sederhana, modern, konsisten, mudah dipahami pengguna non-teknis, serta nyaman digunakan di lapangan (desktop, tablet, smartphone).
- **Prinsip utama**: Perbaiki tata letak, navigasi, tipografi, palet warna, konsistensi komponen, dan responsivitas tanpa menghilangkan ciri khas Ashledger maupun mengubah fungsi sistem.

## 2. Batasan Keras (Tidak Boleh Diubah)
Saat melakukan redesign, perubahan hanya boleh menyentuh lapisan presentasi/UI. Hal berikut **dilarang diubah**:
1. **Rumus & kalkulasi kerugian**: mekanisme perhitungan kerugian bangunan/isi dan faktor depresiasi (`src/lib/calc/`). Input yang sama wajib menghasilkan output yang identik.
2. **Struktur database & relasi data**: skema Postgres, migration (`supabase/migrations/`), maupun kebijakan RLS.
3. **Autentikasi & hak akses**: alur login, peran pengguna, dan pemisahan peran penilai vs validator.
4. **Penyimpanan offline & sinkronisasi**: mekanisme Dexie/IndexedDB, outbox, dan sync engine.
5. **Alur kerja & fungsi fitur**: alur pencatatan, pengajuan, validasi, pengembalian revisi, penutupan, serta seluruh fitur yang sudah tersedia.

## 3. Target Pengguna
- **Utama**: Petugas Investigasi DPKP (lapangan/sering offline), Validator DPKP, Pimpinan DPKP, Admin.
- **Sekunder**: Pemilik Usaha Kecil Korban Kebakaran, Ahli Teknik Sipil, Pemerintah Kota / Pengelola Data.

## 4. Cakupan Halaman & Fokus Perbaikan
| Halaman | Fokus Perbaikan UI/UX |
|---|---|
| **Landing Page (`/`)** | Perjelas pembagian *section* dan hierarki informasi utama vs pendukung; optimalkan *card* statistik; rapikan pengelompokan input & hasil kalkulator; seragamkan ukuran judul/teks; perjelas navigasi ke halaman pendukung. |
| **Metodologi Penilaian (`/metodologi`)** | Pisahkan rumus dan penjelasan variabel secara visual; susun contoh perhitungan berurutan; perbaiki hierarki tabel referensi; seragamkan format catatan keterbatasan referensi tanpa menghapus informasi metodologi. |
| **Panduan Petugas (`/panduan`)** | Gunakan *layout* langkah-langkah dengan penanda visual; kelompokkan instruksi berdasarkan aktivitas; bedakan catatan khusus dari instruksi umum; optimalkan tampilan kategori kerusakan dan keterbacaan di *mobile*. |
| **Kamus Data (`/kamus-data`)** | Perjelas hierarki header vs isi tabel dan perbedaan visual nama atribut vs deskripsi; seragamkan jarak antar elemen; perjelas pengelompokan kategori; optimalkan fitur pencarian; buat tabel responsif untuk layar kecil. |
| **Kondisi Saat Ini (`/kondisi-saat-ini`)** | Gunakan *card* untuk ringkasan statistik dengan penekanan angka yang konsisten; perjelas label dan legenda grafik; seragamkan format dan *alignment* angka pada tabel; pisahkan informasi sumber/periode dari informasi utama tanpa mengubah nilai/makna data. |
| **Dashboard Petugas (`/dashboard`)** | Perjelas hierarki informasi ringkasan aktivitas dan status pekerjaan; seragamkan komponen statistik; perbaiki penempatan menu; pastikan akses ke fitur utama mudah ditemukan. |
| **Pengelolaan Data (`/kejadian`)** | Perbaiki struktur tabel daftar data; seragamkan komponen formulir input, tombol tindakan, serta label dan petunjuk pengisian; perjelas informasi status data dan fitur pencarian/filter. |
| **Validasi Data (`/validasi`)** | Kelompokkan informasi yang akan divalidasi berdasarkan kategori; perjelas status data; seragamkan tombol tindakan; perjelas area catatan revisi dan informasi validasi. |

## 5. Komponen UI yang Diseragamkan
Pastikan desain sistem dan komponen di `src/components/` konsisten dalam ukuran, warna, bentuk, *spacing*, dan penempatan untuk 10 komponen berikut:
1. **Navigation Bar** — perpindahan antar halaman jelas di semua ukuran layar.
2. **Statistics Card** — angka dan label statistik terbaca jelas dan seragam.
3. **Information Card** — penyajian informasi terstruktur dengan hierarki visual tegas.
4. **Form Input** — kolom pengisian rapi, label dan petunjuk pengisian jelas, nyaman disentuh di *mobile*.
5. **Dropdown** — pemilihan opsi mudah dipahami dan konsisten.
6. **Button** — bentuk, warna, ukuran, dan hierarki aksi utama/sekunder seragam.
7. **Table** — header tegas, *alignment* angka seragam, dan adaptif di layar kecil.
8. **Badge** — pembeda kategori dan status data yang konsisten.
9. **Alert** — pemberitahuan, catatan revisi, atau peringatan penting mudah dikenali.
10. **Grafik & Visualisasi Data** — memiliki label, legenda, dan kontras yang jelas.

## 6. Kriteria Verifikasi Pasca-Redesign
Setiap perubahan redesign dianggap selesai hanya jika memenuhi seluruh cek berikut:
1. Semua fitur utama, tombol, dan tautan berfungsi sebagaimana mestinya.
2. Formulir tetap dapat menerima dan memproses input dengan validasi yang sama.
3. Hasil perhitungan kerugian tetap **identik** dengan versi sebelumnya untuk data input yang sama.
4. Tidak ada data yang berubah, hilang, atau terpotong.
5. Tampilan rapi, terbaca, dan tidak tumpang-tindih di desktop, tablet, dan smartphone.
6. Fitur *offline* dan sinkronisasi tetap berjalan normal.
7. Seluruh pemeriksaan kode (`npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`) lolos.
