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
