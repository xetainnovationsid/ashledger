/**
 * Ten DUMMY incidents for demonstration. Every record is flagged `isDummy` and shown as "Data contoh" in the UI.
 * Inputs (areas, ages, item counts) are invented for illustration; every value is computed by the same calc modules
 * and the reference data in force, never typed in as a result.
 */
import {
  assessIncident, emptyComponent, type BasisPenilaian, type ComponentDraft, type ItemDraft, type KategoriAset,
} from "./calc/assess";
import type { ReferenceData } from "./calc/reference";
import type { TingkatKerusakan } from "./calc/types";
import { emptyKejadian, type KejadianLocal, type StatusLokal } from "./db/local";
import { buildSnapshot } from "./snapshot";

export const DEMO_PETUGAS = { userId: "demo-petugas", nama: "Petugas Demo" };
export const DEMO_VALIDATOR = { userId: "demo-validator", nama: "Validator Demo" };

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const CAT_INDEX: Record<KategoriAset, number> = { bangunan: 0, isi_bangunan: 1, stok: 2, mesin: 3, kendaraan: 4, lahan: 5, sampah: 6, lainnya: 7 };
/** Component ids are valid UUIDs (unique per incident and category) so they can sync to the database unchanged. */
const cid = (n: number, kategori: KategoriAset) => `00000000-0000-4000-8${CAT_INDEX[kategori]}00-${String(n).padStart(12, "0")}`;

/** `persen` = the officer's own percentage (basis points) inside the band; omitted = the band's default middle. */
const bangunan = (n: number, luas: number, kelas: string, umur: number, tingkat: TingkatKerusakan, basis: BasisPenilaian, verif = true, persen: number | null = null): ComponentDraft => ({
  ...emptyComponent(cid(n, "bangunan"), "bangunan"),
  luasM2: luas, kelasBangunan: kelas, umurTahun: umur, tingkat, persenManualBp: persen, basis, terverifikasi: verif,
});

const item = (n: number, nama: string, jumlah: number, nilai: number, tingkat: TingkatKerusakan, terverifikasi: boolean, persen: number | null = null): ItemDraft => ({
  id: `item-${n}-${nama.toLowerCase().replace(/\W+/g, "-")}`, nama, jumlah, nilaiPasarSatuan: nilai, tingkat, persenManualBp: persen, terverifikasi,
});

/** `sebelumManual` = value before the incident taken from a document (instead of the computed figure). */
const isi = (n: number, kategori: KategoriAset, items: ItemDraft[], basis: BasisPenilaian, verif: boolean, sebelumManual: number | null = null): ComponentDraft => ({
  ...emptyComponent(cid(n, kategori), kategori), items, basis, terverifikasi: verif, nilaiSebelumManual: sebelumManual,
});

const skipped = (n: number, kategori: KategoriAset, alasan: string): ComponentDraft => ({
  ...emptyComponent(cid(n, kategori), kategori), keputusan: "tidak_ditaksir", alasanTidakDitaksir: alasan,
});

interface Spec {
  n: number;
  tanggal: string;
  jam: string | null;
  kecamatan: string;
  jenis: KejadianLocal["jenisObjek"];
  penyebab: KejadianLocal["penyebab"];
  luas: number | null;
  status: StatusLokal;
  komponen: ComponentDraft[];
  /** "awal" = final equals the estimate; a number = final is that fraction of it, with a recorded reason. */
  final?: "awal" | number;
  over?: Partial<KejadianLocal>;
}

const SPECS = (): Spec[] => [
  { n: 1, tanggal: "2026-01-14", jam: "02:40", kecamatan: "Rungkut", jenis: "bangunan_perumahan", penyebab: "listrik", luas: 72, status: "ditutup", final: 0.92,
    komponen: [bangunan(1, 72, "Hunian sederhana", 18, "hancur", "verifikasi_lapangan", true, 6500),
      isi(1, "isi_bangunan", [item(1, "Lemari kayu", 2, 1_500_000, "hancur", false), item(1, "Televisi", 1, 2_000_000, "hancur", true), item(1, "Kulkas", 1, 3_000_000, "tidak_ada", true)], "dokumen_pemilik", false)],
    over: { korbanLuka: 1 } },
  { n: 2, tanggal: "2026-02-03", jam: "21:05", kecamatan: "Gubeng", jenis: "bangunan_umum_dagang", penyebab: "api_terbuka", luas: 45, status: "divalidasi", final: "awal",
    komponen: [bangunan(2, 45, "Komersial / ruko", 10, "berat", "verifikasi_lapangan"),
      isi(2, "stok", [item(2, "Kain batik", 40, 180_000, "berat", true), item(2, "Benang", 25, 40_000, "hancur", false), item(2, "Rak pajang", 4, 600_000, "terdampak", true)], "dokumen_pemilik", false),
      isi(2, "mesin", [item(2, "Mesin jahit", 3, 1_800_000, "berat", true)], "verifikasi_lapangan", true)],
    over: { catatanTidakLangsung: "Usaha konveksi berhenti beroperasi sekitar dua minggu (gangguan usaha). Hanya dicatat; tidak dihitung dalam kerugian. (data contoh)" } },
  { n: 3, tanggal: "2026-02-21", jam: null, kecamatan: "Tambaksari", jenis: "bangunan_perumahan", penyebab: "dalam_penyelidikan", luas: 30, status: "diajukan",
    komponen: [bangunan(3, 30, "Hunian menengah", 6, "ringan", "keterangan_pemilik", false)],
    over: { lat: null, lng: null, kolomTidakDiisi: { jam: "Saksi tidak dapat memastikan", lat: "Tidak ada sinyal GPS di lokasi", lng: "Tidak ada sinyal GPS di lokasi" } } },
  { n: 4, tanggal: "2026-03-09", jam: "14:20", kecamatan: "Sukolilo", jenis: "kendaraan_roda_4", penyebab: "api_mekanik", luas: null, status: "ditutup", final: "awal",
    // Value before the incident taken from the insurance document (135 juta), instead of the computed figure.
    komponen: [isi(4, "kendaraan", [item(4, "Minibus", 1, 120_000_000, "hancur", true, 9500)], "data_asuransi", true, 135_000_000)],
    over: { kolomTidakDiisi: { luasTerdampakM2: "Tidak relevan untuk kendaraan" } } },
  { n: 5, tanggal: "2026-04-17", jam: "13:10", kecamatan: "Kenjeran", jenis: "non_bangunan_alang_alang", penyebab: "api_terbuka", luas: 2500, status: "ditutup",
    komponen: [skipped(5, "lahan", "Lahan terbuka tanpa nilai ekonomi yang tercatat")] },
  { n: 6, tanggal: "2026-05-06", jam: "23:50", kecamatan: "Wonokromo", jenis: "bangunan_industri", penyebab: "listrik", luas: 320, status: "diajukan",
    komponen: [bangunan(6, 320, "Industri / gudang", 25, "hancur", "penilai_independen"),
      isi(6, "mesin", [item(6, "Mesin pres", 2, 45_000_000, "berat", true)], "penilai_independen", true)],
    over: { korbanLuka: 2 } },
  { n: 7, tanggal: "2026-06-25", jam: "16:30", kecamatan: "Benowo", jenis: "non_bangunan_sampah", penyebab: "api_terbuka", luas: 120, status: "ditutup",
    komponen: [skipped(7, "sampah", "Sampah tidak memiliki nilai ekonomi yang dapat ditaksir")] },
  { n: 8, tanggal: "2026-07-12", jam: "04:15", kecamatan: "Semampir", jenis: "bangunan_perumahan", penyebab: "listrik", luas: 55, status: "diajukan",
    komponen: [bangunan(8, 55, "Hunian sederhana", 22, "berat", "taksiran_cepat", false)],
    over: { taksirCepat: true, pendataanBerlanjut: true, tindakLanjutTanggal: "2026-08-01" } },
  { n: 9, tanggal: "2026-09-02", jam: "18:00", kecamatan: "Mulyorejo", jenis: "kendaraan_roda_kurang_4", penyebab: "listrik", luas: null, status: "dikembalikan",
    komponen: [isi(9, "kendaraan", [item(9, "Sepeda motor", 3, 12_000_000, "berat", false, 4000)], "keterangan_pemilik", false)],
    over: { kolomTidakDiisi: { luasTerdampakM2: "Tidak relevan untuk kendaraan" }, catatanPengembalian: "Mohon lampirkan foto STNK atau dokumen kendaraan." } },
  { n: 10, tanggal: "2026-10-19", jam: "11:25", kecamatan: "Tegalsari", jenis: "bangunan_perumahan", penyebab: "api_mekanik", luas: 64, status: "draft",
    komponen: [{ ...bangunan(10, 64, "Hunian menengah", 12, "berat", "verifikasi_lapangan"), basis: null }] },
];

/** Builds the ten dummy incidents. Deterministic ids, so loading twice never duplicates. */
export function buildDemoIncidents(ref: ReferenceData, nowIso: string): KejadianLocal[] {
  return SPECS().map((s) => {
    const base = emptyKejadian(DEMO_PETUGAS);
    const k: KejadianLocal = {
      ...base,
      id: id(s.n),
      tanggal: s.tanggal, jam: s.jam, kecamatan: s.kecamatan, alamat: "Alamat contoh (data dummy)",
      lat: s.jam === null ? null : -7.25 - s.n * 0.004, lng: s.jam === null ? null : 112.74 + s.n * 0.004,
      jenisObjek: s.jenis, penyebab: s.penyebab, luasTerdampakM2: s.luas,
      komponen: s.komponen, isDummy: true, status: s.status,
      penilai: DEMO_PETUGAS.nama, penilaiId: DEMO_PETUGAS.userId, dibuatOleh: DEMO_PETUGAS.userId,
      createdAt: nowIso, updatedAt: nowIso, step: 3, taksirCepat: false,
      ...s.over,
    };
    if (s.status === "draft") return k;

    const a = assessIncident(k.jenisObjek, k.komponen, ref);
    if (a.belumSiap.length > 0) throw new Error(`Demo incident ${s.n} is incomplete: ${a.belumSiap.join(", ")}`);
    k.snapshot = buildSnapshot(k, ref, nowIso);
    k.refVersiId = ref.versi.id;

    if (s.final !== undefined && (s.status === "divalidasi" || s.status === "ditutup")) {
      k.komponen = k.komponen.map((c) => {
        const awal = k.snapshot?.komponen.find((x) => x.id === c.id)?.nilaiAwal;
        if (c.keputusan !== "ditaksir" || awal === null || awal === undefined) return c;
        const revised = typeof s.final === "number" && c.kategori === "bangunan";
        return {
          ...c,
          nilaiFinal: revised ? Math.floor(awal * (s.final as number)) : awal,
          alasanRevisi: revised ? "Disesuaikan berdasarkan hasil verifikasi lapangan (data contoh)" : "",
          validatorId: DEMO_VALIDATOR.userId, validatorNama: DEMO_VALIDATOR.nama, tanggalValidasi: nowIso,
        };
      });
    }
    if (s.status === "ditutup") k.ditutupPada = nowIso;
    return k;
  });
}
