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

## Alur status
Draft → Diajukan → Divalidasi / Dikembalikan (dengan komentar) → Ditutup. Aturan ini ditegakkan di database (trigger), bukan hanya di antarmuka.

## Asumsi yang perlu divalidasi DPKP
- Nilai contoh pada `ref_harga_satuan`, `ref_depresiasi`, dan `ref_kategori_kerusakan`.
- Aturan kapan taksiran wajib / opsional (`ref_aturan_taksiran`); nilai awal hanya draf kerja.
- Daftar kolom wajib sebelum penutupan: jam, koordinat (lintang dan bujur), luas terdampak, penyebab.
- Validator tidak boleh sama dengan penilai.
- Record yang sudah ditutup tidak dapat diubah (pembukaan kembali belum disediakan).
- Dasar pedoman: Permendagri 114/2018 hanya mencontohkan taksiran tanpa metode baku; Ashledger melengkapinya dengan pencatatan basis dan validasi, bukan menggantikannya.
