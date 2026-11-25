# Kamus data

Sumber kebenaran skema: `supabase/migrations/`. Uang = rupiah bulat (`bigint`). Rasio = basis poin (10000 = 100%).

## kejadian
| Kolom | Arti |
|---|---|
| tanggal, jam | Waktu kejadian. `jam` wajib sebelum tutup, atau alasan tercatat di `kolom_tidak_diisi`. |
| lat, lng | Koordinat. Wajib sebelum tutup atau beralasan. |
| alamat, kecamatan | Lokasi tertulis. |
| jenis_objek | Bangunan (perumahan, industri, umum & dagang), kendaraan (roda <4, 4, >4), non-bangunan (lahan/alang-alang, sampah, lain-lain). |
| penyebab | api_terbuka, listrik, api_mekanik, dalam_penyelidikan, lainnya. |
| luas_terdampak_m2 | Luas terdampak dalam m². |
| korban_luka, korban_meninggal | Jumlah korban per kejadian. |
| nilai_aset_diselamatkan | Nilai aset yang berhasil diselamatkan (rupiah). |
| kolom_tidak_diisi | JSON `{kolom: alasan}`: keputusan tercatat untuk kolom wajib yang kosong. |
| status | draft, diajukan, divalidasi, dikembalikan, ditutup. |
| catatan_pengembalian | Komentar validator saat mengembalikan. |
| pendataan_berlanjut, tindak_lanjut_tanggal | Status “Dalam pendataan” dan tanggal pengingat tindak lanjut. |
| is_dummy | Data contoh untuk demo; ditandai jelas. |
| ref_versi_id | Versi referensi yang berlaku saat dicatat. |

## komponen_kerugian
| Kolom | Arti |
|---|---|
| kategori | bangunan, isi_bangunan, kendaraan, mesin, stok, lahan, sampah, lainnya. |
| keputusan | `ditaksir` atau `tidak_ditaksir` (wajib disertai `alasan_tidak_ditaksir`). |
| basis_penilaian | verifikasi_lapangan, dokumen_pemilik, data_asuransi, penilai_independen, taksiran_cepat, keterangan_pemilik. |
| nilai_awal / nilai_final | Taksiran awal dan nilai yang divalidasi. Jika berbeda, `alasan_revisi` wajib. |
| nilai_min / nilai_max | Batas rentang; nilai tengah mengikuti rincian di `rincian`. |
| rincian | JSON rumus transparan per komponen. |
| penilai, tanggal_penilaian | Siapa dan kapan menaksir (diisi dari sesi login). |
| validator, tanggal_validasi | Diisi otomatis dari sesi saat nilai final ditetapkan; validator ≠ penilai. |
| sumber_pembanding, nilai_pembanding | Pembanding dari data asuransi atau penilai. |
| status_verifikasi | keterangan_pemilik atau terverifikasi. |
| taksir_cepat | Penilaian cepat di lokasi; wajib ditinjau validator. |

## Tabel referensi (admin, berversi)
`ref_versi`, `ref_harga_satuan`, `ref_depresiasi`, `ref_kategori_kerusakan`, `ref_aturan_taksiran`. Setiap baris punya `sumber` dan `status` (`perlu_divalidasi` / `tervalidasi`).

## Lainnya
- `foto_bukti`: foto per kejadian/komponen (berkas di bucket `bukti`, jalur `<kejadian_id>/<nama berkas>`).
- `komentar_validasi`: komentar (hanya tambah).
- `audit_log`: siapa, kapan, nilai lama dan baru, versi referensi. Hanya ditulis trigger.
- `statistik_bulanan`: statistik agregat dari `data/*.csv` (bukan data per kejadian).
- `profiles`: pengguna dan peran (petugas, validator, pimpinan, admin).
