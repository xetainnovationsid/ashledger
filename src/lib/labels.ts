/** Indonesian display labels for enum values. Kept in one place so the data dictionary and UI agree. */

export const JENIS_OBJEK_LABEL: Record<string, string> = {
  objek_bangunan_perumahan: "Bangunan – perumahan",
  objek_bangunan_industri: "Bangunan – industri",
  objek_bangunan_umum_dagang: "Bangunan – umum dan dagang",
  objek_kendaraan_roda_kurang_4: "Kendaraan – roda kurang dari 4",
  objek_kendaraan_roda_4: "Kendaraan – roda 4",
  objek_kendaraan_roda_lebih_4: "Kendaraan – roda lebih dari 4",
  objek_non_bangunan_alang_alang: "Non-bangunan – lahan/alang-alang",
  objek_non_bangunan_sampah: "Non-bangunan – sampah",
  objek_non_bangunan_lain_lain: "Non-bangunan – lain-lain",
};

export const PENYEBAB_LABEL: Record<string, string> = {
  penyebab_api_terbuka: "Api terbuka",
  penyebab_listrik: "Listrik",
  penyebab_api_mekanik: "Api mekanik",
  penyebab_dalam_penyelidikan: "Dalam penyelidikan",
};

export const BULAN_LABEL = [
  "", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const formatNumber = (n: number, digits = 0) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: digits, minimumFractionDigits: digits });

/** Labels for the enum values used in forms (no column prefix). */
export const jenisLabel = (v: string) => JENIS_OBJEK_LABEL[`objek_${v}`] ?? v;
export const penyebabLabel = (v: string) => (v === "lainnya" ? "Lainnya" : (PENYEBAB_LABEL[`penyebab_${v}`] ?? v));

export const BASIS_LABEL: Record<string, string> = {
  verifikasi_lapangan: "Verifikasi lapangan",
  dokumen_pemilik: "Dokumen pemilik (nota, kuitansi)",
  data_asuransi: "Data asuransi",
  penilai_independen: "Penilai independen",
  taksiran_cepat: "Taksiran cepat",
  keterangan_pemilik: "Keterangan pemilik",
};

export const BASIS_HINT: Record<string, string> = {
  verifikasi_lapangan: "Petugas atau ahli memeriksa langsung kondisi dan ukuran di lokasi.",
  dokumen_pemilik: "Nilai didukung nota, kuitansi, atau dokumen kepemilikan yang dapat dilampirkan.",
  data_asuransi: "Nilai mengacu pada polis atau laporan klaim asuransi.",
  penilai_independen: "Nilai berasal dari laporan penilai aset yang bukan petugas DPKP.",
  taksiran_cepat: "Perkiraan cepat di lokasi. Wajib ditinjau validator sebelum final.",
  keterangan_pemilik: "Nilai berdasarkan penyampaian pemilik tanpa dokumen pendukung.",
};

export const STATUS_LABEL: Record<string, string> = {
  draft: "Draf",
  diajukan: "Diajukan",
  divalidasi: "Divalidasi",
  dikembalikan: "Dikembalikan",
  ditutup: "Ditutup",
};

/** Strip internal "(placeholder)" suffix when rendering reference version labels in the UI/PDF. */
export const cleanVersionLabel = (label: string): string =>
  label.replace(/\s*\(placeholder\)/gi, "").trim();
