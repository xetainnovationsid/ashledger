/**
 * Data dictionary shown in the app (/kamus-data). One entry per database column.
 * supabase/tests/kamus.test.ts checks that it matches the real schema, so it cannot silently drift.
 */
export interface KolomKamus {
  nama: string;
  arti: string;
  /** Plain-language type or allowed values. */
  nilai?: string;
  contoh?: string;
}

export interface TabelKamus {
  tabel: string;
  judul: string;
  deskripsi: string;
  kolom: KolomKamus[];
}

const id = (arti = "Pengenal unik baris."): KolomKamus => ({ nama: "id", arti, nilai: "UUID" });
const dibuat: KolomKamus = { nama: "created_at", arti: "Waktu baris dibuat.", nilai: "Tanggal dan jam" };
const sumber: KolomKamus = { nama: "sumber", arti: "Dokumen atau pihak yang menjadi dasar angka ini. Wajib diisi saat angka diberi status tervalidasi.", nilai: "Teks" };
const statusRef: KolomKamus = { nama: "status", arti: "Status validasi angka referensi. Semua angka awal berstatus perlu divalidasi DPKP.", nilai: "perlu_divalidasi atau tervalidasi" };

const OBJEK = [
  ["bangunan_perumahan", "bangunan perumahan"], ["bangunan_industri", "bangunan industri"],
  ["bangunan_umum_dagang", "bangunan umum dan dagang"], ["kendaraan_roda_kurang_4", "kendaraan roda kurang dari 4"],
  ["kendaraan_roda_4", "kendaraan roda 4"], ["kendaraan_roda_lebih_4", "kendaraan roda lebih dari 4"],
  ["non_bangunan_alang_alang", "non-bangunan lahan/alang-alang"], ["non_bangunan_sampah", "non-bangunan sampah"],
  ["non_bangunan_lain_lain", "non-bangunan lain-lain"],
] as const;
const PENYEBAB = [
  ["api_terbuka", "api terbuka"], ["listrik", "listrik"], ["api_mekanik", "api mekanik"], ["dalam_penyelidikan", "masih dalam penyelidikan"],
] as const;

export const KAMUS: TabelKamus[] = [
  {
    tabel: "kejadian",
    judul: "Kejadian",
    deskripsi: "Satu baris per kejadian kebakaran (bukan agregat). Kolom wajib sebelum ditutup: jam, lat, lng, luas_terdampak_m2, penyebab, atau alasan tercatat di kolom_tidak_diisi.",
    kolom: [
      id(),
      { nama: "kode", arti: "Kode kejadian untuk pelaporan (opsional, unik).", nilai: "Teks" },
      { nama: "tanggal", arti: "Tanggal kejadian.", nilai: "Tanggal", contoh: "2026-11-01" },
      { nama: "jam", arti: "Jam kejadian. Perkiraan terbaik dari saksi atau laporan.", nilai: "Jam (HH:MM)", contoh: "19:30" },
      { nama: "lat", arti: "Lintang lokasi. Surabaya berada di sekitar -7,2 (nilai negatif).", nilai: "Angka -90 s.d. 90", contoh: "-7.2575" },
      { nama: "lng", arti: "Bujur lokasi.", nilai: "Angka -180 s.d. 180", contoh: "112.7521" },
      { nama: "alamat", arti: "Alamat lokasi tertulis.", nilai: "Teks" },
      { nama: "kecamatan", arti: "Kecamatan lokasi kejadian.", nilai: "Teks", contoh: "Gubeng" },
      { nama: "jenis_objek", arti: "Jenis objek yang terbakar.", nilai: OBJEK.map((o) => o[0]).join(", ") },
      { nama: "penyebab", arti: "Penyebab kebakaran. Gunakan dalam_penyelidikan bila belum dapat ditentukan, lalu perbarui.", nilai: "api_terbuka, listrik, api_mekanik, dalam_penyelidikan, lainnya" },
      { nama: "luas_terdampak_m2", arti: "Luas bagian yang terdampak, bukan seluruh persil.", nilai: "Angka (m²), 2 desimal", contoh: "80" },
      { nama: "korban_luka", arti: "Jumlah korban luka-luka pada kejadian ini.", nilai: "Bilangan bulat ≥ 0" },
      { nama: "korban_meninggal", arti: "Jumlah korban meninggal dunia pada kejadian ini.", nilai: "Bilangan bulat ≥ 0" },
      { nama: "persetujuan_korban_pada", arti: "Waktu korban atau keluarga memberikan persetujuan penerbitan berkas terverifikasi. Null jika belum setuju. Digunakan untuk menentukan apakah nilai kerugian dapat ditampilkan di halaman verifikasi publik.", nilai: "Tanggal dan jam (atau kosong)" },
      { nama: "nilai_aset_diselamatkan", arti: "Aset yang diselamatkan = nilai sebelum kejadian dikurangi kerugian, dijumlahkan per komponen (diturunkan, bukan isian). Disimpan sebagai salinan saat record diajukan; record lama dapat memuat angka yang dulu diisi manual.", nilai: "Rupiah bulat" },
      { nama: "kolom_tidak_diisi", arti: "Keputusan tercatat untuk kolom wajib yang kosong: pasangan nama kolom dan alasannya. Kekosongan bukan data hilang.", nilai: "JSON", contoh: '{"jam":"Saksi tidak dapat memastikan"}' },
      { nama: "catatan_kerugian_tidak_langsung", arti: "Kerugian tidak langsung (mis. gangguan usaha, biaya tempat tinggal sementara). Hanya dicatat sebagai keterangan; tidak dihitung dalam angka kerugian atau total mana pun dan tidak ikut diekspor ke CSV.", nilai: "Teks", contoh: "Usaha berhenti beroperasi dua minggu" },
      { nama: "status", arti: "Tahap alur: draft, diajukan, divalidasi, dikembalikan, ditutup.", nilai: "draft, diajukan, divalidasi, dikembalikan, ditutup" },
      { nama: "catatan_pengembalian", arti: "Komentar validator saat mengembalikan record. Wajib saat dikembalikan.", nilai: "Teks" },
      { nama: "pendataan_berlanjut", arti: "Menandai kerugian yang masih didata (status Dalam pendataan) sampai nilai final terisi.", nilai: "Ya atau tidak" },
      { nama: "tindak_lanjut_tanggal", arti: "Tanggal pengingat tindak lanjut pendataan. Wajib bila pendataan berlanjut.", nilai: "Tanggal" },
      { nama: "is_dummy", arti: "Menandai data contoh untuk demonstrasi.", nilai: "Ya atau tidak" },
      { nama: "ref_versi_id", arti: "Versi data referensi yang berlaku saat record dibuat.", nilai: "UUID → ref_versi" },
      { nama: "dibuat_oleh", arti: "Petugas yang membuat record.", nilai: "UUID → profiles" },
      { nama: "ditutup_pada", arti: "Waktu record ditutup. Record yang ditutup tidak dapat diubah.", nilai: "Tanggal dan jam" },
      dibuat,
      { nama: "updated_at", arti: "Waktu perubahan terakhir.", nilai: "Tanggal dan jam" },
      { nama: "meta", arti: "Data pendukung dari aplikasi (mode taksir cepat, nama penilai, hasil beku saat diajukan) untuk sinkronisasi antarperangkat.", nilai: "JSON" },
      { nama: "sync_revision", arti: "Nomor versi untuk sinkronisasi draf: increment setiap ada perubahan pada record atau komponennya. Mencegah konflik revisi saat sync otomatis.", nilai: "Bilangan bulat ≥ 0" },
    ],
  },
  {
    tabel: "komponen_kerugian",
    judul: "Komponen kerugian",
    deskripsi: "Banyak komponen per kejadian. Setiap nilai wajib memiliki basis penilaian, nilai awal, nilai final, penilai, validator, dan tanggal validasi.",
    kolom: [
      id(),
      { nama: "kejadian_id", arti: "Kejadian induk.", nilai: "UUID → kejadian" },
      { nama: "kategori", arti: "Kelompok aset.", nilai: "bangunan, isi_bangunan, kendaraan, mesin, stok, lahan, sampah, lainnya" },
      { nama: "deskripsi", arti: "Keterangan komponen.", nilai: "Teks" },
      { nama: "keputusan", arti: "Ditaksir atau sengaja tidak ditaksir. Komponen tidak ditaksir wajib beralasan.", nilai: "ditaksir, tidak_ditaksir" },
      { nama: "alasan_tidak_ditaksir", arti: "Alasan komponen tidak ditaksir. Kekosongan adalah keputusan tercatat.", nilai: "Teks", contoh: "Lahan terbuka tanpa nilai ekonomi tercatat" },
      { nama: "basis_penilaian", arti: "Dasar nilai.", nilai: "verifikasi_lapangan, dokumen_pemilik, data_asuransi, penilai_independen, taksiran_cepat, keterangan_pemilik" },
      { nama: "nilai_awal", arti: "Taksiran awal penilai (nilai tengah hasil hitung).", nilai: "Rupiah bulat" },
      { nama: "nilai_min", arti: "Batas bawah rentang taksiran.", nilai: "Rupiah bulat" },
      { nama: "nilai_max", arti: "Batas atas rentang taksiran.", nilai: "Rupiah bulat" },
      { nama: "nilai_sebelum_kejadian", arti: "Nilai komponen sebelum kejadian: dihitung otomatis (bangunan: luas × harga × depresiasi; item: jumlah × nilai pasar) atau diisi petugas dari dokumen. Aset diselamatkan = nilai ini dikurangi kerugian.", nilai: "Rupiah bulat" },
      { nama: "nilai_sebelum_manual", arti: "Menandai bahwa nilai sebelum kejadian diisi petugas, bukan dihitung.", nilai: "Ya atau tidak" },
      { nama: "nilai_final", arti: "Nilai yang ditetapkan validator. Berbeda dari nilai awal hanya dengan alasan revisi.", nilai: "Rupiah bulat" },
      { nama: "rincian", arti: "Rumus transparan per komponen dan seluruh masukan penilai, agar nilai dapat ditelusuri dan dibangun ulang.", nilai: "JSON" },
      { nama: "alasan_revisi", arti: "Alasan nilai final berbeda dari nilai awal.", nilai: "Teks" },
      { nama: "penilai", arti: "Petugas yang menaksir (diisi dari akun yang masuk).", nilai: "UUID → profiles" },
      { nama: "tanggal_penilaian", arti: "Tanggal penaksiran.", nilai: "Tanggal" },
      { nama: "validator", arti: "Validator yang menetapkan nilai final; tidak boleh sama dengan penilai (diisi otomatis).", nilai: "UUID → profiles" },
      { nama: "tanggal_validasi", arti: "Waktu nilai final ditetapkan (diisi otomatis).", nilai: "Tanggal dan jam" },
      { nama: "sumber_pembanding", arti: "Sumber nilai pembanding, mis. polis asuransi atau laporan penilai aset.", nilai: "Teks" },
      { nama: "nilai_pembanding", arti: "Nilai dari sumber pembanding.", nilai: "Rupiah bulat" },
      { nama: "status_verifikasi", arti: "Penanda keterangan pemilik atau terverifikasi. Keterangan pemilik dan taksiran cepat tidak dapat ditandai terverifikasi.", nilai: "keterangan_pemilik, terverifikasi" },
      { nama: "taksir_cepat", arti: "Penilaian cepat di lokasi; wajib ditinjau validator sebelum final.", nilai: "Ya atau tidak" },
      { nama: "ref_versi_id", arti: "Versi data referensi yang dipakai menghitung komponen ini.", nilai: "UUID → ref_versi" },
      dibuat,
      { nama: "updated_at", arti: "Waktu perubahan terakhir.", nilai: "Tanggal dan jam" },
      { nama: "validator_nama", arti: "Nama validator, disalin otomatis agar terbaca petugas.", nilai: "Teks" },
    ],
  },
  {
    tabel: "foto_bukti",
    judul: "Foto bukti",
    deskripsi: "Foto kondisi lokasi, nota, atau dokumen. Berkas disimpan di bucket bukti dengan jalur <kejadian_id>/<nama berkas>.",
    kolom: [
      id(),
      { nama: "kejadian_id", arti: "Kejadian terkait.", nilai: "UUID → kejadian" },
      { nama: "komponen_id", arti: "Komponen terkait (opsional).", nilai: "UUID → komponen_kerugian" },
      { nama: "storage_path", arti: "Jalur berkas di penyimpanan.", nilai: "Teks" },
      { nama: "keterangan", arti: "Keterangan foto.", nilai: "Teks", contoh: "Nota pembelian mesin jahit" },
      { nama: "diunggah_oleh", arti: "Pengunggah.", nilai: "UUID → profiles" },
      dibuat,
    ],
  },
  {
    tabel: "draft_sync_requests",
    judul: "Permintaan sinkronisasi draf",
    deskripsi: "Catatan permintaan sinkronisasi draf untuk mencegah duplikasi. Setiap sync berhasil menyimpan satu baris; perangkat lain dapat mendeteksi duplikasi dan skip ulang jika request_id sama.",
    kolom: [
      { nama: "request_id", arti: "Pengenal unik permintaan sinkronisasi.", nilai: "UUID" },
      { nama: "kejadian_id", arti: "Kejadian yang disinkronkan.", nilai: "UUID → kejadian" },
      { nama: "user_id", arti: "Petugas pemilik draf.", nilai: "UUID → profiles" },
      { nama: "accepted_revision", arti: "Nomor revisi server saat sync diterima. Mencegah konflik revisi jika ada perubahan server sesudah sync.", nilai: "Bilangan bulat ≥ 0" },
      dibuat,
    ],
  },
  {
    tabel: "komentar_validasi",
    judul: "Komentar validasi",
    deskripsi: "Catatan antara validator dan petugas. Hanya dapat ditambah, tidak diubah.",
    kolom: [
      id(),
      { nama: "kejadian_id", arti: "Kejadian terkait.", nilai: "UUID → kejadian" },
      { nama: "penulis", arti: "Penulis komentar.", nilai: "UUID → profiles" },
      { nama: "isi", arti: "Isi komentar.", nilai: "Teks, tidak kosong" },
      dibuat,
    ],
  },
  {
    tabel: "audit_log",
    judul: "Riwayat perubahan (audit trail)",
    deskripsi: "Ditulis otomatis oleh database untuk setiap perubahan; tidak dapat diubah atau dihapus pengguna.",
    kolom: [
      { nama: "id", arti: "Nomor urut riwayat.", nilai: "Bilangan bulat" },
      { nama: "tabel", arti: "Tabel yang berubah.", nilai: "Teks" },
      { nama: "record_id", arti: "Baris yang berubah.", nilai: "UUID" },
      { nama: "aksi", arti: "Jenis perubahan.", nilai: "INSERT, UPDATE, DELETE" },
      { nama: "user_id", arti: "Siapa yang mengubah.", nilai: "UUID" },
      { nama: "waktu", arti: "Kapan perubahan terjadi.", nilai: "Tanggal dan jam" },
      { nama: "nilai_lama", arti: "Nilai sebelum perubahan (hanya kolom yang berubah).", nilai: "JSON" },
      { nama: "nilai_baru", arti: "Nilai sesudah perubahan.", nilai: "JSON" },
      { nama: "ref_versi_id", arti: "Versi data referensi yang berlaku saat itu.", nilai: "UUID → ref_versi" },
    ],
  },
  {
    tabel: "berkas_verifikasi",
    judul: "Berkas terverifikasi",
    deskripsi: "Dokumen terverifikasi yang diterbitkan untuk kejadian sudah divalidasi. Setiap berkas memiliki nomor unik dan token untuk verifikasi publik tanpa login. Halaman publik hanya menampilkan kolom whitelisted (no alamat, foto, atau detail pribadi).",
    kolom: [
      id(),
      { nama: "kejadian_id", arti: "Kejadian terkait.", nilai: "UUID → kejadian" },
      { nama: "nomor_berkas", arti: "Nomor berkas terverifikasi (unik). Format: DPKP-AL-YYYY-NNNN (auto-generated).", nilai: "Teks", contoh: "DPKP-AL-2026-0001" },
      { nama: "snapshot_hash", arti: "SHA-256 hash snapshot saat publikasi (kejadian_id|ref_versi|validator|tanggal|komponen). Digunakan untuk verifikasi integritas: jika nilai diubah, hash tidak cocok.", nilai: "Teks (64 hex chars)" },
      { nama: "status", arti: "Status berkas: aktif atau dibatalkan.", nilai: "aktif, dibatalkan" },
      { nama: "diterbitkan_oleh", arti: "Validator atau admin yang menerbitkan.", nilai: "UUID → profiles" },
      { nama: "diterbitkan_pada", arti: "Waktu publikasi.", nilai: "Tanggal dan jam" },
      { nama: "dibatalkan_pada", arti: "Waktu pembatalan (auto-set jika kejadian dikembalikan). Null jika masih aktif.", nilai: "Tanggal dan jam (atau kosong)" },
      { nama: "alasan_batal", arti: "Alasan pembatalan.", nilai: "Teks", contoh: "Record dikembalikan" },
      { nama: "tampilkan_nilai", arti: "Apakah nilai kerugian ditampilkan di halaman verifikasi publik. True jika persetujuan_korban_pada di kejadian IS NOT NULL.", nilai: "Ya atau tidak" },
      dibuat,
      { nama: "updated_at", arti: "Waktu perubahan terakhir.", nilai: "Tanggal dan jam" },
    ],
  },
  {
    tabel: "berkas_token",
    judul: "Token berkas terverifikasi",
    deskripsi: "Menyimpan token unik untuk verifikasi publik berkas terverifikasi. Tabel ini tidak dapat diakses langsung; token hanya diperoleh dari RPC terbitkan_berkas() dan digunakan dengan RPC verifikasi_berkas().",
    kolom: [
      { nama: "berkas_id", arti: "Berkas terkait.", nilai: "UUID → berkas_verifikasi (primary key)" },
      { nama: "token", arti: "Token unik untuk verifikasi publik (64 hex chars). Gunakan untuk QR code.", nilai: "Teks (UUID pair tanpa dash)" },
    ],
  },
  {
    tabel: "ref_versi",
    judul: "Versi data referensi",
    deskripsi: "Admin mengelola angka referensi per versi. Versi yang sudah diaktifkan terkunci; perubahan dibuat sebagai versi baru. Hanya satu versi aktif.",
    kolom: [
      id(),
      { nama: "label", arti: "Nama versi (unik).", nilai: "Teks" },
      { nama: "sumber", arti: "Dasar atau asal versi ini.", nilai: "Teks" },
      { nama: "catatan", arti: "Catatan admin.", nilai: "Teks" },
      statusRef,
      { nama: "aktif", arti: "Versi yang dipakai untuk penilaian baru.", nilai: "Ya atau tidak" },
      { nama: "terkunci", arti: "Aktif atau pernah aktif; tidak dapat diubah atau dihapus.", nilai: "Ya atau tidak" },
      { nama: "dibuat_oleh", arti: "Admin pembuat versi.", nilai: "UUID → profiles" },
      dibuat,
    ],
  },
  {
    tabel: "ref_harga_satuan",
    judul: "Harga satuan bangunan",
    deskripsi: "Harga per m² untuk setiap kelas bangunan. Angka awal hanya contoh ilustrasi, bukan tarif resmi.",
    kolom: [
      id(),
      { nama: "versi_id", arti: "Versi referensi.", nilai: "UUID → ref_versi" },
      { nama: "kelas_bangunan", arti: "Kelas bangunan.", nilai: "Teks", contoh: "Hunian sederhana" },
      { nama: "harga_per_m2", arti: "Harga satuan per m².", nilai: "Rupiah bulat" },
      sumber, statusRef,
    ],
  },
  {
    tabel: "ref_depresiasi",
    judul: "Faktor depresiasi umur",
    deskripsi: "Faktor pengali menurut rentang umur bangunan. Rentang harus berurutan tanpa celah, dimulai dari umur 0, dan yang terakhir tanpa batas atas.",
    kolom: [
      id(),
      { nama: "versi_id", arti: "Versi referensi.", nilai: "UUID → ref_versi" },
      { nama: "umur_min", arti: "Umur awal rentang (tahun).", nilai: "Bilangan bulat ≥ 0" },
      { nama: "umur_max", arti: "Umur akhir rentang; kosong berarti tanpa batas atas.", nilai: "Bilangan bulat" },
      { nama: "faktor_bp", arti: "Faktor dalam basis poin (10000 = 100%).", nilai: "0 s.d. 10000", contoh: "8500 = 85%" },
      sumber, statusRef,
    ],
  },
  {
    tabel: "ref_kategori_kerusakan",
    judul: "Kategori kerusakan",
    deskripsi: "Pita persentase kerusakan: Tidak ada kerusakan 0%, Terdampak 0–10%, Ringan 10–25%, Berat 25–50%, Hancur 50–100% (angka awal contoh, perlu divalidasi DPKP). Pita harus berurutan tanpa celah; batas pita menjadi minimum dan maksimum hasil.",
    kolom: [
      id(),
      { nama: "versi_id", arti: "Versi referensi.", nilai: "UUID → ref_versi" },
      { nama: "tingkat", arti: "Pita kerusakan. Versi referensi lama memakai sedang dan hangus_total.", nilai: "tidak_ada, terdampak, ringan, berat, hancur (lama: sedang, hangus_total)" },
      { nama: "persen_min_bp", arti: "Batas bawah pita (basis poin), inklusif.", nilai: "0 s.d. 10000", contoh: "1000 = 10%" },
      { nama: "persen_tengah_bp", arti: "Titik tengah pita (basis poin). Dipakai sebagai persentase bawaan; petugas boleh mengisi persentase sendiri di dalam pita.", nilai: "0 s.d. 10000", contoh: "1750 = 17,5%" },
      { nama: "persen_max_bp", arti: "Batas atas pita (basis poin), inklusif.", nilai: "0 s.d. 10000", contoh: "2500 = 25%" },
      { nama: "deskripsi", arti: "Penjelasan untuk petugas non-teknik sipil.", nilai: "Teks" },
      sumber, statusRef,
    ],
  },
  {
    tabel: "ref_aturan_taksiran",
    judul: "Aturan taksiran wajib",
    deskripsi: "Kapan taksiran wajib, opsional, atau tidak ditaksir untuk setiap jenis objek.",
    kolom: [
      id(),
      { nama: "versi_id", arti: "Versi referensi.", nilai: "UUID → ref_versi" },
      { nama: "jenis_objek", arti: "Jenis objek.", nilai: OBJEK.map((o) => o[0]).join(", ") },
      { nama: "kewajiban", arti: "Ketentuan taksiran.", nilai: "wajib, opsional, tidak_ditaksir" },
      { nama: "alasan", arti: "Alasan; wajib bila tidak_ditaksir.", nilai: "Teks" },
      statusRef,
    ],
  },
  {
    tabel: "profiles",
    judul: "Pengguna dan peran",
    deskripsi: "Satu baris per akun. Peran menentukan hak akses (dijaga oleh RLS di database).",
    kolom: [
      { nama: "id", arti: "Sama dengan id akun masuk.", nilai: "UUID" },
      { nama: "nama", arti: "Nama tampilan.", nilai: "Teks" },
      { nama: "role", arti: "Peran akun.", nilai: "petugas, validator, pimpinan, system_admin (admin lama dialihkan ke system_admin)" },
      { nama: "nip", arti: "Nomor Induk Pegawai; opsional, diisi pemilik akun.", nilai: "18 angka atau kosong" },
      { nama: "jabatan", arti: "Jabatan pemilik akun; opsional.", nilai: "Teks, maksimal 120 karakter" },
      { nama: "pangkat_golongan", arti: "Pangkat/golongan; opsional.", nilai: "Teks, maksimal 60 karakter" },
      { nama: "status_kepegawaian", arti: "Status kepegawaian; opsional.", nilai: "pns, pppk, non_asn atau kosong" },
      { nama: "unit_kerja", arti: "Bidang, seksi, atau divisi tempat bertugas; opsional.", nilai: "Teks, maksimal 120 karakter" },
      { nama: "telepon", arti: "Nomor telepon; opsional.", nilai: "6–20 karakter: angka, spasi, +, -, kurung" },
      { nama: "foto_path", arti: "Lokasi foto profil di penyimpanan privat.", nilai: "Teks atau kosong" },
      { nama: "dinonaktifkan_pada", arti: "Waktu akun dinonaktifkan oleh pemiliknya; akun tetap tersimpan agar riwayat dapat ditelusuri.", nilai: "Waktu atau kosong (aktif)" },
      dibuat,
    ],
  },
  {
    tabel: "statistik_bulanan",
    judul: "Statistik bulanan (kondisi saat ini)",
    deskripsi: "Statistik agregat Kota Surabaya Jan 2025 – Okt 2026, diimpor dari berkas CSV di folder data. Bukan data per kejadian.",
    kolom: [
      { nama: "tahun", arti: "Tahun.", nilai: "Bilangan bulat" },
      { nama: "bulan", arti: "Nomor bulan.", nilai: "1 s.d. 12" },
      { nama: "periode", arti: "Nama bulan pada berkas sumber.", nilai: "Teks", contoh: "JANUARI" },
      ...OBJEK.map(([k, label]): KolomKamus => ({ nama: `objek_${k}`, arti: `Jumlah kejadian ${label}.`, nilai: "Bilangan bulat" })),
      ...PENYEBAB.map(([k, label]): KolomKamus => ({ nama: `penyebab_${k}`, arti: `Jumlah kejadian dengan penyebab ${label}.`, nilai: "Bilangan bulat" })),
      { nama: "luas_bangunan", arti: "Total luas bangunan terbakar (m²).", nilai: "Bilangan bulat" },
      { nama: "korban_luka", arti: "Total korban luka-luka.", nilai: "Bilangan bulat" },
      { nama: "korban_meninggal", arti: "Total korban meninggal dunia.", nilai: "Bilangan bulat" },
      { nama: "taksiran_kerugian", arti: "Total taksiran kerugian bulan itu, tanpa basis penilaian dan validator yang tercatat.", nilai: "Rupiah bulat" },
    ],
  },
];
