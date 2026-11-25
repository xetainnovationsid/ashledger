# Metodologi penilaian (draf kerja)

Dokumen ini menjelaskan rumus dan asumsi yang dipakai Ashledger. **Seluruh angka referensi (harga satuan, faktor depresiasi, rentang tingkat kerusakan) adalah contoh ilustrasi dan berstatus “perlu divalidasi DPKP”.** Ashledger tidak mengklaim standar atau tarif resmi apa pun. Angka dapat diubah admin, dan setiap perubahan tercatat bersama versi referensinya.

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
nilai = luas terdampak (m²) × harga satuan per m² × tingkat kerusakan (%) × faktor depresiasi umur
```

Tingkat kerusakan memberi rentang (min / tengah / maks) dari tabel `ref_kategori_kerusakan`; faktor depresiasi dan harga satuan dari tabel referensi aktif.

**Isi bangunan, kendaraan, mesin, stok**

```
nilai = Σ ( jumlah × nilai pasar satuan × persentase kerusakan )
```

**Total kejadian** = jumlah rentang tiap komponen yang ditaksir. Komponen “tidak ditaksir” tidak dihitung sebagai nol; ia ditampilkan terpisah beserta alasannya.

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

## Alur status
Draft → Diajukan → Divalidasi / Dikembalikan (dengan komentar) → Ditutup. Aturan ini ditegakkan di database (trigger), bukan hanya di antarmuka.

## Asumsi yang perlu divalidasi DPKP
- Nilai contoh pada `ref_harga_satuan`, `ref_depresiasi`, dan `ref_kategori_kerusakan`.
- Aturan kapan taksiran wajib / opsional (`ref_aturan_taksiran`); nilai awal hanya draf kerja.
- Daftar kolom wajib sebelum penutupan: jam, koordinat (lintang dan bujur), luas terdampak, penyebab.
- Validator tidak boleh sama dengan penilai.
- Record yang sudah ditutup tidak dapat diubah (pembukaan kembali belum disediakan).
- Dasar pedoman: Permendagri 114/2018 hanya mencontohkan taksiran tanpa metode baku; Ashledger melengkapinya dengan pencatatan basis dan validasi, bukan menggantikannya.
