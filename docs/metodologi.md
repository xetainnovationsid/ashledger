# Metodologi penilaian (draf kerja)

Dokumen ini menjelaskan rumus dan asumsi yang dipakai Ashledger. **Angka referensi untuk bangunan (harga satuan, faktor depresiasi, pita persentase kerusakan) dan harga tanah ditandai tervalidasi atas konfirmasi DPKP (Desember 2026), tetapi dokumen rujukannya belum dilampirkan; angka kendaraan dan non-bangunan belum masuk lingkup dan tetap “perlu divalidasi DPKP”.** Ashledger tidak mengklaim standar atau tarif resmi pemerintah. Angka dapat diubah admin, dan setiap perubahan tercatat bersama versi referensinya.

## Prinsip
1. Setiap nilai kerugian memuat: basis penilaian, nilai awal, nilai final, penilai, validator, tanggal validasi.
2. Hasil selalu berupa **rentang** (minimum, tengah, maksimum) dengan rincian rumus per komponen.
3. Kekosongan adalah keputusan yang tercatat (“tidak ditaksir” + alasan), bukan data yang hilang.
4. Record tidak dapat ditutup sebelum kolom wajib terisi dan nilai final divalidasi oleh orang selain penilai.
5. Semua perubahan tercatat di audit trail (siapa, kapan, nilai lama dan baru, versi referensi).

## Rumus
Semua uang dihitung sebagai bilangan bulat rupiah; pembulatan dilakukan satu kali, di akhir (setengah ke atas).

**Bangunan**

```
nilai = luas terdampak (m²) × harga satuan per m² × persentase kerusakan × faktor depresiasi umur
```

Tingkat kerusakan memberi rentang (min / tengah / maks) dari tabel `ref_kategori_kerusakan`; faktor depresiasi dan harga satuan dari tabel referensi aktif.

**Isi bangunan, kendaraan, mesin, stok**

```
nilai = Σ ( jumlah × nilai pasar satuan × persentase kerusakan )
```

**Total kejadian** = jumlah rentang tiap komponen yang ditaksir. Komponen “tidak ditaksir” tidak dihitung sebagai nol; ia ditampilkan terpisah beserta alasannya.

## Pita kerusakan, nilai sebelum kejadian, dan pengelompokan
**Pita persentase kerusakan** (data referensi, dapat diubah admin, berversi):

| Tingkat | Min | Tengah (bawaan) | Maks |
|---|---|---|---|
| Tidak ada kerusakan | 0% | 0% | 0% |
| Terdampak | 0% | 5% | 10% |
| Ringan | 10% | 17,5% | 25% |
| Berat | 25% | 37,5% | 50% |
| Hancur | 50% | 75% | 100% |

- Nilai tengah pita dipakai bila petugas tidak mengisi persentase sendiri.
- Petugas boleh mengisi persentase manual **di dalam pita** yang dipilih (batas pita inklusif). Persentase itu menjadi nilai tengah; **batas bawah dan atas pita tetap menjadi minimum dan maksimum**, sehingga hasil tetap berupa rentang. Persentase di luar pita ditolak.
- Versi referensi lama (empat tingkat: ringan, sedang, berat, hangus total) tetap tersimpan dan terkunci agar record lama tidak berubah; di versi baru, “sedang” dipetakan ke “berat” dan “hangus total” ke “hancur”.

**Nilai sebelum kejadian dan aset diselamatkan**
- `nilai sebelum kejadian` per komponen dihitung otomatis: bangunan = luas × harga satuan × faktor depresiasi; item = jumlah × nilai pasar. Petugas boleh menggantinya dengan angka dari dokumen atau penilai; penggantian ditandai “manual” dan tercatat di audit trail.
- `aset diselamatkan = nilai sebelum kejadian − kerugian`, per komponen, tidak kurang dari nol. Tanpa nilai final, hasilnya rentang (kerugian terbesar memberi aset diselamatkan terkecil); dengan nilai final tervalidasi, dipakai nilai final. Aset diselamatkan tidak lagi diisi manual.
- Kerugian yang lebih besar dari nilai sebelum kejadian ditolak saat pengajuan (periksa luas, jumlah, atau nilai).

**Bangunan, isi, dan total**
- Ringkasan dan PDF memisahkan **Bangunan** dan **Isi** (isi bangunan, mesin, stok), ditambah **Lainnya** (kendaraan, lahan, sampah), masing-masing dengan subtotal. **Total** berada di bawahnya dan menjumlahkan semua kelompok (kerugian, nilai sebelum kejadian, aset diselamatkan).
- **Kerugian tidak langsung** (mis. gangguan usaha) **tidak dihitung**; hanya dicatat pada kolom catatan, ditampilkan di detail dan PDF dengan keterangan tidak termasuk total, dan tidak diekspor ke CSV.

## Basis penilaian (urutan keandalan bukan peringkat resmi)
`verifikasi_lapangan`, `dokumen_pemilik`, `data_asuransi`, `penilai_independen`, `taksiran_cepat`, `keterangan_pemilik`. Taksir cepat dan keterangan pemilik wajib ditinjau validator sebelum final.

## Penerapan di wizard (Fase 2)
- Langkah: Kejadian → Aset terdampak → Tingkat kerusakan → Hasil dan basis. Draf tersimpan otomatis di perangkat.
- `nilai_awal` = nilai tengah hasil hitung; `nilai_min` dan `nilai_max` = batas rentang. Nilai final hanya ditetapkan validator.
- Aturan wajib/opsional dari `ref_aturan_taksiran` berlaku per jenis objek: jenis objek yang wajib ditaksir butuh minimal satu komponen ditaksir. Komponen yang dilewati selalu butuh alasan.
- Penanda “terverifikasi” tidak dapat dipakai bila basisnya keterangan pemilik atau taksiran cepat, atau bila ada item yang hanya berdasar keterangan pemilik.
- Taksir cepat mengunci basis menjadi “taksiran cepat” dan nilainya wajib ditinjau validator.
- Saat diajukan, hasil dibekukan (snapshot) bersama versi referensi yang dipakai.

## Validasi, penutupan, dan jejak audit (Fase 3)
- Nilai final hanya ditetapkan validator; validator dan tanggal validasi diambil dari akun yang masuk, bukan dari formulir. Validator tidak boleh sama dengan penilai.
- Jika nilai final berbeda dari nilai awal, alasan revisi wajib.
- Record tidak dapat divalidasi sebelum setiap komponen yang ditaksir bernilai final, dan tidak dapat ditutup sebelum kolom wajib (jam, koordinat, luas, penyebab) terisi atau diberi alasan serta pendataan selesai. Record yang ditutup tidak dapat diubah.
- Mengubah dasar penilaian (nilai awal, rentang, basis) setelah record dikembalikan membatalkan validasi sebelumnya.
- Data referensi berversi: versi yang pernah diaktifkan terkunci. Setiap record mencatat versi yang dipakai, sehingga perubahan aturan tidak mengubah record lama.
- Audit trail mencatat siapa, kapan, nilai lama dan baru, dan versi referensi. Pengeditan beruntun oleh orang yang sama dalam satu menit digabung agar simpan otomatis tidak membanjiri riwayat.

## Dashboard (Fase 4)
- Rekap memisahkan **nilai final tervalidasi** dari **taksiran awal (belum final)**; keduanya tidak dijumlahkan menjadi satu angka. Taksiran awal selalu ditampilkan sebagai rentang.
- Nilai per kejadian = nilai final bila semua komponen yang ditaksir sudah final, selain itu nilai tengah taksiran. Nilai per m² = total nilai ÷ total luas pada kejadian yang memiliki keduanya.
- Draf tidak dihitung. Ekspor CSV hanya memuat tingkat kecamatan (tanpa alamat dan koordinat) dan menetralkan sel yang diawali = + - @.
- Dashboard kualitas data bersifat deskriptif: kelengkapan kolom, persentase komponen berbasis dan tervalidasi, angka bulat berulang, serta selisih nilai awal dan final. Tanpa skor atau peringkat.
- Laporan PDF dibuat di perangkat (tanpa server) dan memuat ringkasan, rincian rumus, foto, rentang, basis, validator, dan metodologi singkat.

## Harga tanah (lahan)
- Sumber: NJOP bumi per blok dari Lampiran I Peraturan Wali Kota Surabaya 1/2024 (berlaku sejak 2 Januari 2024). Pencarian di JDIH Surabaya sampai Perwali 63/2026 (6 November 2026) tidak menemukan tabel NJOP yang lebih baru; perlu dikonfirmasi ke Bapenda.
- Disimpan per kelurahan di `ref_harga_tanah` sebagai ringkasan sebaran blok: terendah, persentil 25, median, persentil 75, tertinggi. Datanya juga ada di `data/referensi/njop-tanah-surabaya-2024.csv`.
- NJOP adalah nilai pajak, bukan harga pasar. Rumus (`src/lib/calc/land.ts`): luas × persentil 25 / median / persentil 75 per m² sebagai minimum / tengah / maksimum. Bila admin mengisi harga pasar (dengan sumber dan tanggal), harga pasar tertinggi dapat menaikkan batas atas, tidak pernah menurunkannya.
- Persentil dihitung antar blok, tidak dibobot luas, dan hanya sampai tingkat kelurahan. Lokasi persis (mis. cluster Citraland) memerlukan peta zona atau NOP dari SPPT; petugas mencatat alasan bila angka kelurahan kurang tepat.
- Harga pasar per kecamatan (`ref_harga_tanah_pasar`, `data/referensi/harga-pasar-tanah-kecamatan-2026-12.csv`): rentang persentil 10 sampai 90 dari iklan tanah 99.co (listing diperbarui 20 Juni sampai 14 Desember 2026). Sebelum dihitung, listing ganda, yang harga per m²-nya tidak sesuai harga dibagi luas, dan yang di luar Rp 1 juta sampai Rp 100 juta per m² dibuang (600 menjadi 560). Hanya agregatnya yang disimpan. Ini harga tawaran, bukan transaksi, dengan sampel 7 sampai 20 per kecamatan (Krembangan paling sedikit, 7).
- Harga pasar hanya menaikkan batas atas: batas atas = yang lebih tinggi antara persentil 75 NJOP kelurahan dan persentil 90 pasar kecamatan (atau harga pasar kelurahan bila admin mengisinya). Batas bawah dan nilai tengah tetap dari NJOP. Pembersihan dan cara pakainya perlu divalidasi DPKP.
- Pemakaian di aplikasi: petugas memilih kecamatan dan kelurahan di langkah Kejadian (kelurahan disimpan di `kejadian.meta`, bukan kolom baru). Pada komponen Lahan, kartu "Harga tanah referensi" menampilkan NJOP kelurahan, harga pasar kecamatan, dan rentang nilai untuk luas yang diisi. Tombol "Pakai nilai tengah" menyalin nilai tengah ke daftar item; tingkat kerusakan dipilih seperti item lain, jadi rumus kerugian tidak berubah. Data dibundel di aplikasi (`src/lib/ref/harga-tanah-data.ts`, dibuat dari CSV dengan `npm run gen:harga-tanah`) agar tetap bisa dipakai tanpa sinyal.
- Zona Nilai Tanah ATR/BPN (Bhumi, diperbarui Juni 2026) belum bisa diambil sebagai angka: layanan publiknya hanya menggambar peta berwarna. Bila datanya didapat, masuk sebagai versi referensi baru.
- Harga tanah ditandai tervalidasi atas konfirmasi DPKP (Desember 2026); dokumen rujukannya belum dilampirkan. Ekstraksi dari PDF dilakukan dengan skrip dan belum dicek sampel ke dokumen asli. Baris di tabel `ref_harga_tanah` di database masih berstatus `perlu_divalidasi`; aplikasi memakai salinan bawaan.

## Lokasi, rekap, dan sinkronisasi
- "Gunakan lokasi saat ini" mengisi koordinat dari perangkat, lalu meminta alamat ke layanan OpenStreetMap lewat `/api/geocode` (hanya koordinat yang dikirim). Kecamatan dan kelurahan dicocokkan ke daftar bawaan; yang tidak dikenali dibiarkan kosong. Kecamatan dan kelurahan wajib diisi di formulir.
- Untuk objek bangunan, komponen Lahan ditambahkan otomatis saat kelurahan yang memiliki harga referensi dipilih.
- Rekap dan dashboard kualitas untuk akun yang tersinkron hanya menghitung catatan yang sudah sampai di server (bukan draf, bukan data demo), supaya sama di semua akun. Catatan yang belum terkirim diberi keterangan.
- Sinkronisasi menarik perubahan berdasarkan waktu ubah; komponen yang dihapus di server dideteksi dengan membandingkan daftar komponen dan dihapus dari perangkat pada tarikan berikutnya. Penghapusan seluruh record di server belum dideteksi.
- Isian rupiah dibatasi Rp 100 miliar di formulir sebagai penjaga salah ketik. Bukan pernyataan tentang kerugian nyata dan belum diterapkan di database.
- Bila ada catatan belum terkirim, aplikasi meminta Background Sync (Chrome/Edge) dan menampilkan jumlahnya di ikon aplikasi. Layanan ini hanya membangunkan halaman yang masih terbuka; aplikasi yang sudah ditutup tidak mengirim sendiri.
- Peran: System Admin > Pimpinan > Validator > Petugas. Akun baru tidak punya peran sampai didaftarkan manual.

## Status data referensi
- Versi aktif "Lingkup bangunan (divalidasi DPKP)": harga satuan, faktor depresiasi, pita kerusakan, dan aturan untuk bangunan ditandai tervalidasi atas konfirmasi DPKP yang disampaikan pengelola proyek (Desember 2026). Dokumen rujukannya belum dilampirkan; angkanya sama dengan versi contoh sebelumnya.
- Kendaraan dan objek non-bangunan belum masuk lingkup penilaian DPKP saat ini: aturannya "tidak ditaksir" dengan alasan, dan statusnya tetap perlu divalidasi. Harga tanah ditandai tervalidasi.
- Data referensi disimpan per perangkat (belum disinkronkan). Perangkat dengan versi aktif milik admin sendiri tidak diganti otomatis.

## Alur status
Draft → Diajukan → Divalidasi / Dikembalikan (dengan komentar) → Ditutup. Aturan ini ditegakkan di database (trigger), bukan hanya di antarmuka.

## Asumsi yang perlu divalidasi DPKP
- Nilai contoh pada `ref_harga_satuan`, `ref_depresiasi`, dan `ref_kategori_kerusakan`.
- Aturan kapan taksiran wajib / opsional (`ref_aturan_taksiran`); nilai awal hanya draf kerja.
- Daftar kolom wajib sebelum penutupan: jam, koordinat (lintang dan bujur), luas terdampak, penyebab.
- Validator tidak boleh sama dengan penilai.
- Record yang sudah ditutup tidak dapat diubah (pembukaan kembali belum disediakan).
- Dasar pedoman: Permendagri 114/2018 hanya mencontohkan taksiran tanpa metode baku; Ashledger melengkapinya dengan pencatatan basis dan validasi, bukan menggantikannya.
