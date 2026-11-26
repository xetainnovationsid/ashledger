import type { ReferenceData } from "../calc/reference";

const SUMBER = "Contoh ilustrasi, bukan tarif/standar resmi. Perlu divalidasi DPKP.";

/**
 * The first working-draft reference version (four damage levels). Kept only so records assessed with it stay valid
 * and tests can cover older data. Mirrors supabase/migrations/20261125000500_reference_placeholder.sql.
 * NOT an official standard or government tariff.
 */
export const PLACEHOLDER_REFERENCE_V0: ReferenceData = {
  versi: { id: "placeholder-v0", label: "Draf awal (placeholder)", status: "perlu_divalidasi", sumber: SUMBER },
  hargaSatuan: [
    { kelas: "Hunian sederhana", hargaPerM2: 2_000_000, sumber: SUMBER, status: "perlu_divalidasi" },
    { kelas: "Hunian menengah", hargaPerM2: 3_500_000, sumber: SUMBER, status: "perlu_divalidasi" },
    { kelas: "Hunian mewah", hargaPerM2: 5_500_000, sumber: SUMBER, status: "perlu_divalidasi" },
    { kelas: "Komersial / ruko", hargaPerM2: 4_000_000, sumber: SUMBER, status: "perlu_divalidasi" },
    { kelas: "Industri / gudang", hargaPerM2: 3_000_000, sumber: SUMBER, status: "perlu_divalidasi" },
  ],
  depresiasi: [
    { umurMin: 0, umurMax: 5, faktorBp: 9500, sumber: SUMBER, status: "perlu_divalidasi" },
    { umurMin: 6, umurMax: 15, faktorBp: 8500, sumber: SUMBER, status: "perlu_divalidasi" },
    { umurMin: 16, umurMax: 30, faktorBp: 7000, sumber: SUMBER, status: "perlu_divalidasi" },
    { umurMin: 31, umurMax: null, faktorBp: 5500, sumber: SUMBER, status: "perlu_divalidasi" },
  ],
  kerusakan: [
    { tingkat: "ringan", min: 0, tengah: 1250, max: 2500, deskripsi: "Kerusakan terbatas: noda asap, sebagian finishing; struktur utuh.", sumber: SUMBER, status: "perlu_divalidasi" },
    { tingkat: "sedang", min: 2500, tengah: 3750, max: 5000, deskripsi: "Sebagian dinding, plafon, atau atap rusak; struktur utama masih berdiri.", sumber: SUMBER, status: "perlu_divalidasi" },
    { tingkat: "berat", min: 5000, tengah: 6500, max: 8000, deskripsi: "Struktur utama terdampak; sebagian besar bagian perlu dibangun ulang.", sumber: SUMBER, status: "perlu_divalidasi" },
    { tingkat: "hangus_total", min: 8000, tengah: 9500, max: 10000, deskripsi: "Hampir seluruh bagian hangus atau runtuh.", sumber: SUMBER, status: "perlu_divalidasi" },
  ],
  aturan: [
    { jenisObjek: "bangunan_perumahan", kewajiban: "wajib", alasan: "", sumber: SUMBER, status: "perlu_divalidasi" },
    { jenisObjek: "bangunan_industri", kewajiban: "wajib", alasan: "", sumber: SUMBER, status: "perlu_divalidasi" },
    { jenisObjek: "bangunan_umum_dagang", kewajiban: "wajib", alasan: "", sumber: SUMBER, status: "perlu_divalidasi" },
    { jenisObjek: "kendaraan_roda_kurang_4", kewajiban: "wajib", alasan: "", sumber: SUMBER, status: "perlu_divalidasi" },
    { jenisObjek: "kendaraan_roda_4", kewajiban: "wajib", alasan: "", sumber: SUMBER, status: "perlu_divalidasi" },
    { jenisObjek: "kendaraan_roda_lebih_4", kewajiban: "wajib", alasan: "", sumber: SUMBER, status: "perlu_divalidasi" },
    { jenisObjek: "non_bangunan_alang_alang", kewajiban: "opsional", alasan: "", sumber: SUMBER, status: "perlu_divalidasi" },
    { jenisObjek: "non_bangunan_sampah", kewajiban: "opsional", alasan: "", sumber: SUMBER, status: "perlu_divalidasi" },
    { jenisObjek: "non_bangunan_lain_lain", kewajiban: "opsional", alasan: "", sumber: SUMBER, status: "perlu_divalidasi" },
  ],
};

export const PLACEHOLDER_V1_ID = "placeholder-v1";
export const PLACEHOLDER_V1_LABEL = "Draf pita kerusakan (placeholder)";

const pita = (tingkat: "tidak_ada" | "terdampak" | "ringan" | "berat" | "hancur", min: number, tengah: number, max: number, deskripsi: string) =>
  ({ tingkat, min, tengah, max, deskripsi, sumber: SUMBER, status: "perlu_divalidasi" as const });

/**
 * The reference version used for new assessments: damage as percentage bands. The band middle is the default
 * percentage; the officer may enter their own inside the band.
 * Mirrors supabase/migrations/20261126000200_damage_bands_reference.sql (a test keeps them in sync).
 * NOT an official standard or government tariff; every row is flagged "perlu divalidasi DPKP".
 */
export const PLACEHOLDER_REFERENCE: ReferenceData = {
  ...PLACEHOLDER_REFERENCE_V0,
  versi: {
    id: PLACEHOLDER_V1_ID, label: PLACEHOLDER_V1_LABEL, status: "perlu_divalidasi", sumber: SUMBER,
  },
  kerusakan: [
    pita("tidak_ada", 0, 0, 0, "Tidak ada kerusakan; hanya dicatat agar kondisi aset yang utuh tetap terdokumentasi."),
    pita("terdampak", 0, 500, 1000, "Terkena asap, panas, atau air pemadaman; tidak tampak kerusakan pada struktur atau bahan."),
    pita("ringan", 1000, 1750, 2500, "Kerusakan terbatas: noda asap, sebagian finishing; struktur utuh."),
    pita("berat", 2500, 3750, 5000, "Sebagian dinding, plafon, atau atap rusak; struktur utama terdampak namun masih berdiri."),
    pita("hancur", 5000, 7500, 10000, "Sebagian besar bagian hangus, runtuh, atau tidak dapat dipakai lagi."),
  ],
};
