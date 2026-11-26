# Kamus data

Dihasilkan dari `src/lib/content/kamus.ts` (`npm run docs:kamus`); tampilan yang dapat dicari ada di halaman **Kamus data** pada aplikasi.
Sumber kebenaran skema: `supabase/migrations/`. Uang = rupiah bulat (`bigint`). Rasio = basis poin (10000 = 100%).
Sebuah tes memastikan setiap kolom di database tercatat di kamus ini.

## Kejadian (`kejadian`)

Satu baris per kejadian kebakaran (bukan agregat). Kolom wajib sebelum ditutup: jam, lat, lng, luas_terdampak_m2, penyebab, atau alasan tercatat di kolom_tidak_diisi.

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `id` | Pengenal unik baris. | UUID |  |
| `kode` | Kode kejadian untuk pelaporan (opsional, unik). | Teks |  |
| `tanggal` | Tanggal kejadian. | Tanggal | 2026-11-01 |
| `jam` | Jam kejadian. Perkiraan terbaik dari saksi atau laporan. | Jam (HH:MM) | 19:30 |
| `lat` | Lintang lokasi. Surabaya berada di sekitar -7,2 (nilai negatif). | Angka -90 s.d. 90 | -7.2575 |
| `lng` | Bujur lokasi. | Angka -180 s.d. 180 | 112.7521 |
| `alamat` | Alamat lokasi tertulis. | Teks |  |
| `kecamatan` | Kecamatan lokasi kejadian. | Teks | Gubeng |
| `jenis_objek` | Jenis objek yang terbakar. | bangunan_perumahan, bangunan_industri, bangunan_umum_dagang, kendaraan_roda_kurang_4, kendaraan_roda_4, kendaraan_roda_lebih_4, non_bangunan_alang_alang, non_bangunan_sampah, non_bangunan_lain_lain |  |
| `penyebab` | Penyebab kebakaran. Gunakan dalam_penyelidikan bila belum dapat ditentukan, lalu perbarui. | api_terbuka, listrik, api_mekanik, dalam_penyelidikan, lainnya |  |
| `luas_terdampak_m2` | Luas bagian yang terdampak, bukan seluruh persil. | Angka (m²), 2 desimal | 80 |
| `korban_luka` | Jumlah korban luka-luka pada kejadian ini. | Bilangan bulat ≥ 0 |  |
| `korban_meninggal` | Jumlah korban meninggal dunia pada kejadian ini. | Bilangan bulat ≥ 0 |  |
| `nilai_aset_diselamatkan` | Aset yang diselamatkan = nilai sebelum kejadian dikurangi kerugian, dijumlahkan per komponen (diturunkan, bukan isian). Disimpan sebagai salinan saat record diajukan; record lama dapat memuat angka yang dulu diisi manual. | Rupiah bulat |  |
| `kolom_tidak_diisi` | Keputusan tercatat untuk kolom wajib yang kosong: pasangan nama kolom dan alasannya. Kekosongan bukan data hilang. | JSON | {"jam":"Saksi tidak dapat memastikan"} |
| `catatan_kerugian_tidak_langsung` | Kerugian tidak langsung (mis. gangguan usaha, biaya tempat tinggal sementara). Hanya dicatat sebagai keterangan; tidak dihitung dalam angka kerugian atau total mana pun dan tidak ikut diekspor ke CSV. | Teks | Usaha berhenti beroperasi dua minggu |
| `status` | Tahap alur: draft, diajukan, divalidasi, dikembalikan, ditutup. | draft, diajukan, divalidasi, dikembalikan, ditutup |  |
| `catatan_pengembalian` | Komentar validator saat mengembalikan record. Wajib saat dikembalikan. | Teks |  |
| `pendataan_berlanjut` | Menandai kerugian yang masih didata (status Dalam pendataan) sampai nilai final terisi. | Ya atau tidak |  |
| `tindak_lanjut_tanggal` | Tanggal pengingat tindak lanjut pendataan. Wajib bila pendataan berlanjut. | Tanggal |  |
| `is_dummy` | Menandai data contoh untuk demonstrasi. | Ya atau tidak |  |
| `ref_versi_id` | Versi data referensi yang berlaku saat record dibuat. | UUID → ref_versi |  |
| `dibuat_oleh` | Petugas yang membuat record. | UUID → profiles |  |
| `ditutup_pada` | Waktu record ditutup. Record yang ditutup tidak dapat diubah. | Tanggal dan jam |  |
| `created_at` | Waktu baris dibuat. | Tanggal dan jam |  |
| `updated_at` | Waktu perubahan terakhir. | Tanggal dan jam |  |
| `meta` | Data pendukung dari aplikasi (mode taksir cepat, nama penilai, hasil beku saat diajukan) untuk sinkronisasi antarperangkat. | JSON |  |

## Komponen kerugian (`komponen_kerugian`)

Banyak komponen per kejadian. Setiap nilai wajib memiliki basis penilaian, nilai awal, nilai final, penilai, validator, dan tanggal validasi.

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `id` | Pengenal unik baris. | UUID |  |
| `kejadian_id` | Kejadian induk. | UUID → kejadian |  |
| `kategori` | Kelompok aset. | bangunan, isi_bangunan, kendaraan, mesin, stok, lahan, sampah, lainnya |  |
| `deskripsi` | Keterangan komponen. | Teks |  |
| `keputusan` | Ditaksir atau sengaja tidak ditaksir. Komponen tidak ditaksir wajib beralasan. | ditaksir, tidak_ditaksir |  |
| `alasan_tidak_ditaksir` | Alasan komponen tidak ditaksir. Kekosongan adalah keputusan tercatat. | Teks | Lahan terbuka tanpa nilai ekonomi tercatat |
| `basis_penilaian` | Dasar nilai. | verifikasi_lapangan, dokumen_pemilik, data_asuransi, penilai_independen, taksiran_cepat, keterangan_pemilik |  |
| `nilai_awal` | Taksiran awal penilai (nilai tengah hasil hitung). | Rupiah bulat |  |
| `nilai_min` | Batas bawah rentang taksiran. | Rupiah bulat |  |
| `nilai_max` | Batas atas rentang taksiran. | Rupiah bulat |  |
| `nilai_sebelum_kejadian` | Nilai komponen sebelum kejadian: dihitung otomatis (bangunan: luas × harga × depresiasi; item: jumlah × nilai pasar) atau diisi petugas dari dokumen. Aset diselamatkan = nilai ini dikurangi kerugian. | Rupiah bulat |  |
| `nilai_sebelum_manual` | Menandai bahwa nilai sebelum kejadian diisi petugas, bukan dihitung. | Ya atau tidak |  |
| `nilai_final` | Nilai yang ditetapkan validator. Berbeda dari nilai awal hanya dengan alasan revisi. | Rupiah bulat |  |
| `rincian` | Rumus transparan per komponen dan seluruh masukan penilai, agar nilai dapat ditelusuri dan dibangun ulang. | JSON |  |
| `alasan_revisi` | Alasan nilai final berbeda dari nilai awal. | Teks |  |
| `penilai` | Petugas yang menaksir (diisi dari akun yang masuk). | UUID → profiles |  |
| `tanggal_penilaian` | Tanggal penaksiran. | Tanggal |  |
| `validator` | Validator yang menetapkan nilai final; tidak boleh sama dengan penilai (diisi otomatis). | UUID → profiles |  |
| `tanggal_validasi` | Waktu nilai final ditetapkan (diisi otomatis). | Tanggal dan jam |  |
| `sumber_pembanding` | Sumber nilai pembanding, mis. polis asuransi atau laporan penilai aset. | Teks |  |
| `nilai_pembanding` | Nilai dari sumber pembanding. | Rupiah bulat |  |
| `status_verifikasi` | Penanda keterangan pemilik atau terverifikasi. Keterangan pemilik dan taksiran cepat tidak dapat ditandai terverifikasi. | keterangan_pemilik, terverifikasi |  |
| `taksir_cepat` | Penilaian cepat di lokasi; wajib ditinjau validator sebelum final. | Ya atau tidak |  |
| `ref_versi_id` | Versi data referensi yang dipakai menghitung komponen ini. | UUID → ref_versi |  |
| `created_at` | Waktu baris dibuat. | Tanggal dan jam |  |
| `updated_at` | Waktu perubahan terakhir. | Tanggal dan jam |  |
| `validator_nama` | Nama validator, disalin otomatis agar terbaca petugas. | Teks |  |

## Foto bukti (`foto_bukti`)

Foto kondisi lokasi, nota, atau dokumen. Berkas disimpan di bucket bukti dengan jalur <kejadian_id>/<nama berkas>.

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `id` | Pengenal unik baris. | UUID |  |
| `kejadian_id` | Kejadian terkait. | UUID → kejadian |  |
| `komponen_id` | Komponen terkait (opsional). | UUID → komponen_kerugian |  |
| `storage_path` | Jalur berkas di penyimpanan. | Teks |  |
| `keterangan` | Keterangan foto. | Teks | Nota pembelian mesin jahit |
| `diunggah_oleh` | Pengunggah. | UUID → profiles |  |
| `created_at` | Waktu baris dibuat. | Tanggal dan jam |  |

## Komentar validasi (`komentar_validasi`)

Catatan antara validator dan petugas. Hanya dapat ditambah, tidak diubah.

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `id` | Pengenal unik baris. | UUID |  |
| `kejadian_id` | Kejadian terkait. | UUID → kejadian |  |
| `penulis` | Penulis komentar. | UUID → profiles |  |
| `isi` | Isi komentar. | Teks, tidak kosong |  |
| `created_at` | Waktu baris dibuat. | Tanggal dan jam |  |

## Riwayat perubahan (audit trail) (`audit_log`)

Ditulis otomatis oleh database untuk setiap perubahan; tidak dapat diubah atau dihapus pengguna.

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `id` | Nomor urut riwayat. | Bilangan bulat |  |
| `tabel` | Tabel yang berubah. | Teks |  |
| `record_id` | Baris yang berubah. | UUID |  |
| `aksi` | Jenis perubahan. | INSERT, UPDATE, DELETE |  |
| `user_id` | Siapa yang mengubah. | UUID |  |
| `waktu` | Kapan perubahan terjadi. | Tanggal dan jam |  |
| `nilai_lama` | Nilai sebelum perubahan (hanya kolom yang berubah). | JSON |  |
| `nilai_baru` | Nilai sesudah perubahan. | JSON |  |
| `ref_versi_id` | Versi data referensi yang berlaku saat itu. | UUID → ref_versi |  |

## Versi data referensi (`ref_versi`)

Admin mengelola angka referensi per versi. Versi yang sudah diaktifkan terkunci; perubahan dibuat sebagai versi baru. Hanya satu versi aktif.

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `id` | Pengenal unik baris. | UUID |  |
| `label` | Nama versi (unik). | Teks |  |
| `sumber` | Dasar atau asal versi ini. | Teks |  |
| `catatan` | Catatan admin. | Teks |  |
| `status` | Status validasi angka referensi. Semua angka awal berstatus perlu divalidasi DPKP. | perlu_divalidasi atau tervalidasi |  |
| `aktif` | Versi yang dipakai untuk penilaian baru. | Ya atau tidak |  |
| `terkunci` | Aktif atau pernah aktif; tidak dapat diubah atau dihapus. | Ya atau tidak |  |
| `dibuat_oleh` | Admin pembuat versi. | UUID → profiles |  |
| `created_at` | Waktu baris dibuat. | Tanggal dan jam |  |

## Harga satuan bangunan (`ref_harga_satuan`)

Harga per m² untuk setiap kelas bangunan. Angka awal hanya contoh ilustrasi, bukan tarif resmi.

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `id` | Pengenal unik baris. | UUID |  |
| `versi_id` | Versi referensi. | UUID → ref_versi |  |
| `kelas_bangunan` | Kelas bangunan. | Teks | Hunian sederhana |
| `harga_per_m2` | Harga satuan per m². | Rupiah bulat |  |
| `sumber` | Dokumen atau pihak yang menjadi dasar angka ini. Wajib diisi saat angka diberi status tervalidasi. | Teks |  |
| `status` | Status validasi angka referensi. Semua angka awal berstatus perlu divalidasi DPKP. | perlu_divalidasi atau tervalidasi |  |

## Faktor depresiasi umur (`ref_depresiasi`)

Faktor pengali menurut rentang umur bangunan. Rentang harus berurutan tanpa celah, dimulai dari umur 0, dan yang terakhir tanpa batas atas.

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `id` | Pengenal unik baris. | UUID |  |
| `versi_id` | Versi referensi. | UUID → ref_versi |  |
| `umur_min` | Umur awal rentang (tahun). | Bilangan bulat ≥ 0 |  |
| `umur_max` | Umur akhir rentang; kosong berarti tanpa batas atas. | Bilangan bulat |  |
| `faktor_bp` | Faktor dalam basis poin (10000 = 100%). | 0 s.d. 10000 | 8500 = 85% |
| `sumber` | Dokumen atau pihak yang menjadi dasar angka ini. Wajib diisi saat angka diberi status tervalidasi. | Teks |  |
| `status` | Status validasi angka referensi. Semua angka awal berstatus perlu divalidasi DPKP. | perlu_divalidasi atau tervalidasi |  |

## Kategori kerusakan (`ref_kategori_kerusakan`)

Pita persentase kerusakan: Tidak ada kerusakan 0%, Terdampak 0–10%, Ringan 10–25%, Berat 25–50%, Hancur 50–100% (angka awal contoh, perlu divalidasi DPKP). Pita harus berurutan tanpa celah; batas pita menjadi minimum dan maksimum hasil.

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `id` | Pengenal unik baris. | UUID |  |
| `versi_id` | Versi referensi. | UUID → ref_versi |  |
| `tingkat` | Pita kerusakan. Versi referensi lama memakai sedang dan hangus_total. | tidak_ada, terdampak, ringan, berat, hancur (lama: sedang, hangus_total) |  |
| `persen_min_bp` | Batas bawah pita (basis poin), inklusif. | 0 s.d. 10000 | 1000 = 10% |
| `persen_tengah_bp` | Titik tengah pita (basis poin). Dipakai sebagai persentase bawaan; petugas boleh mengisi persentase sendiri di dalam pita. | 0 s.d. 10000 | 1750 = 17,5% |
| `persen_max_bp` | Batas atas pita (basis poin), inklusif. | 0 s.d. 10000 | 2500 = 25% |
| `deskripsi` | Penjelasan untuk petugas non-teknik sipil. | Teks |  |
| `sumber` | Dokumen atau pihak yang menjadi dasar angka ini. Wajib diisi saat angka diberi status tervalidasi. | Teks |  |
| `status` | Status validasi angka referensi. Semua angka awal berstatus perlu divalidasi DPKP. | perlu_divalidasi atau tervalidasi |  |

## Aturan taksiran wajib (`ref_aturan_taksiran`)

Kapan taksiran wajib, opsional, atau tidak ditaksir untuk setiap jenis objek.

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `id` | Pengenal unik baris. | UUID |  |
| `versi_id` | Versi referensi. | UUID → ref_versi |  |
| `jenis_objek` | Jenis objek. | bangunan_perumahan, bangunan_industri, bangunan_umum_dagang, kendaraan_roda_kurang_4, kendaraan_roda_4, kendaraan_roda_lebih_4, non_bangunan_alang_alang, non_bangunan_sampah, non_bangunan_lain_lain |  |
| `kewajiban` | Ketentuan taksiran. | wajib, opsional, tidak_ditaksir |  |
| `alasan` | Alasan; wajib bila tidak_ditaksir. | Teks |  |
| `status` | Status validasi angka referensi. Semua angka awal berstatus perlu divalidasi DPKP. | perlu_divalidasi atau tervalidasi |  |

## Pengguna dan peran (`profiles`)

Satu baris per akun. Peran menentukan hak akses (dijaga oleh RLS di database).

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `id` | Sama dengan id akun masuk. | UUID |  |
| `nama` | Nama tampilan. | Teks |  |
| `role` | Peran akun. | petugas, validator, pimpinan, admin |  |
| `created_at` | Waktu baris dibuat. | Tanggal dan jam |  |

## Statistik bulanan (kondisi saat ini) (`statistik_bulanan`)

Statistik agregat Kota Surabaya Jan 2025 – Okt 2026, diimpor dari berkas CSV di folder data. Bukan data per kejadian.

| Kolom | Arti | Nilai yang diterima | Contoh |
|---|---|---|---|
| `tahun` | Tahun. | Bilangan bulat |  |
| `bulan` | Nomor bulan. | 1 s.d. 12 |  |
| `periode` | Nama bulan pada berkas sumber. | Teks | JANUARI |
| `objek_bangunan_perumahan` | Jumlah kejadian bangunan perumahan. | Bilangan bulat |  |
| `objek_bangunan_industri` | Jumlah kejadian bangunan industri. | Bilangan bulat |  |
| `objek_bangunan_umum_dagang` | Jumlah kejadian bangunan umum dan dagang. | Bilangan bulat |  |
| `objek_kendaraan_roda_kurang_4` | Jumlah kejadian kendaraan roda kurang dari 4. | Bilangan bulat |  |
| `objek_kendaraan_roda_4` | Jumlah kejadian kendaraan roda 4. | Bilangan bulat |  |
| `objek_kendaraan_roda_lebih_4` | Jumlah kejadian kendaraan roda lebih dari 4. | Bilangan bulat |  |
| `objek_non_bangunan_alang_alang` | Jumlah kejadian non-bangunan lahan/alang-alang. | Bilangan bulat |  |
| `objek_non_bangunan_sampah` | Jumlah kejadian non-bangunan sampah. | Bilangan bulat |  |
| `objek_non_bangunan_lain_lain` | Jumlah kejadian non-bangunan lain-lain. | Bilangan bulat |  |
| `penyebab_api_terbuka` | Jumlah kejadian dengan penyebab api terbuka. | Bilangan bulat |  |
| `penyebab_listrik` | Jumlah kejadian dengan penyebab listrik. | Bilangan bulat |  |
| `penyebab_api_mekanik` | Jumlah kejadian dengan penyebab api mekanik. | Bilangan bulat |  |
| `penyebab_dalam_penyelidikan` | Jumlah kejadian dengan penyebab masih dalam penyelidikan. | Bilangan bulat |  |
| `luas_bangunan` | Total luas bangunan terbakar (m²). | Bilangan bulat |  |
| `korban_luka` | Total korban luka-luka. | Bilangan bulat |  |
| `korban_meninggal` | Total korban meninggal dunia. | Bilangan bulat |  |
| `taksiran_kerugian` | Total taksiran kerugian bulan itu, tanpa basis penilaian dan validator yang tercatat. | Rupiah bulat |  |
