import type { DamageRangeBp, Kewajiban, TingkatKerusakan } from "./types";
import type { TaksiranRule } from "./required-rules";

export const TINGKAT_ORDER: TingkatKerusakan[] = ["ringan", "sedang", "berat", "hangus_total"];

export type StatusReferensi = "perlu_divalidasi" | "tervalidasi";

/** Every row carries its own source label and validation status. */
interface Sourced {
  sumber: string;
  status: StatusReferensi;
}

/** Reference data snapshot (one version). Every value is editable by an admin and flagged for validation. */
export interface ReferenceData {
  versi: { id: string; label: string; status: StatusReferensi; sumber: string };
  hargaSatuan: (Sourced & { kelas: string; hargaPerM2: number })[];
  depresiasi: (Sourced & { umurMin: number; umurMax: number | null; faktorBp: number })[];
  kerusakan: (Sourced & { tingkat: TingkatKerusakan; min: number; tengah: number; max: number; deskripsi: string })[];
  aturan: (Sourced & { jenisObjek: string; kewajiban: Kewajiban; alasan: string })[];
}

export const JENIS_OBJEK_LIST = [
  "bangunan_perumahan", "bangunan_industri", "bangunan_umum_dagang",
  "kendaraan_roda_kurang_4", "kendaraan_roda_4", "kendaraan_roda_lebih_4",
  "non_bangunan_alang_alang", "non_bangunan_sampah", "non_bangunan_lain_lain",
] as const;

/** Percent (may have decimals) <-> basis points. */
export const percentToBp = (pct: number) => Math.round(pct * 100);
export const bpToPercent = (bp: number) => bp / 100;

/**
 * Checks a reference version before it can be activated. Returns messages in Indonesian; empty = valid.
 * Mirrors the CHECK constraints in the database so the same data is accepted on both sides.
 */
export function validateReference(ref: ReferenceData): string[] {
  const errors: string[] = [];
  if (ref.versi.label.trim() === "") errors.push("Label versi wajib diisi.");

  if (ref.hargaSatuan.length === 0) errors.push("Isi minimal satu harga satuan.");
  const kelas = new Set<string>();
  for (const h of ref.hargaSatuan) {
    if (h.kelas.trim() === "") errors.push("Nama kelas bangunan tidak boleh kosong.");
    if (kelas.has(h.kelas)) errors.push(`Kelas bangunan “${h.kelas}” terdaftar dua kali.`);
    kelas.add(h.kelas);
    if (!Number.isInteger(h.hargaPerM2) || h.hargaPerM2 < 0) errors.push(`Harga satuan “${h.kelas}” harus rupiah bulat, tidak negatif.`);
  }

  const bands = [...ref.depresiasi].sort((a, b) => a.umurMin - b.umurMin);
  if (bands.length === 0) errors.push("Isi minimal satu faktor depresiasi.");
  bands.forEach((b, i) => {
    if (!Number.isInteger(b.umurMin) || b.umurMin < 0) errors.push("Umur awal depresiasi harus bilangan bulat, tidak negatif.");
    if (b.umurMax !== null && b.umurMax < b.umurMin) errors.push(`Rentang umur ${b.umurMin}–${b.umurMax} tidak valid.`);
    if (b.faktorBp < 0 || b.faktorBp > 10000) errors.push("Faktor depresiasi harus antara 0% dan 100%.");
    const next = bands[i + 1];
    if (next) {
      if (b.umurMax === null || b.umurMax >= next.umurMin) errors.push(`Rentang umur depresiasi dimulai ${b.umurMin} dan ${next.umurMin} saling tumpang tindih.`);
      else if (b.umurMax + 1 !== next.umurMin) errors.push(`Ada celah umur antara ${b.umurMax} dan ${next.umurMin}.`);
    }
  });
  if (bands.length > 0 && bands[0].umurMin !== 0) errors.push("Rentang depresiasi harus dimulai dari umur 0.");
  if (bands.length > 0 && bands[bands.length - 1].umurMax !== null) errors.push("Rentang depresiasi terakhir harus tanpa batas atas.");

  for (const t of TINGKAT_ORDER) {
    const k = ref.kerusakan.find((x) => x.tingkat === t);
    if (!k) { errors.push(`Tingkat kerusakan “${t}” belum diisi.`); continue; }
    if (![k.min, k.tengah, k.max].every((v) => Number.isInteger(v) && v >= 0 && v <= 10000)) errors.push(`Persentase kerusakan “${t}” harus antara 0% dan 100%.`);
    else if (!(k.min <= k.tengah && k.tengah <= k.max)) errors.push(`Persentase kerusakan “${t}” harus berurutan: minimum ≤ tengah ≤ maksimum.`);
  }

  for (const j of JENIS_OBJEK_LIST) {
    const a = ref.aturan.find((x) => x.jenisObjek === j);
    if (!a) errors.push(`Aturan taksiran untuk “${j}” belum diisi.`);
    else if (a.kewajiban === "tidak_ditaksir" && a.alasan.trim() === "") errors.push(`Aturan “tidak ditaksir” untuk “${j}” wajib disertai alasan.`);
  }
  return errors;
}

export function damageRange(ref: ReferenceData, tingkat: TingkatKerusakan): DamageRangeBp {
  const k = ref.kerusakan.find((x) => x.tingkat === tingkat);
  if (!k) throw new Error(`Damage level not configured: ${tingkat}`);
  return { min: k.min, tengah: k.tengah, max: k.max };
}

export function hargaPerM2(ref: ReferenceData, kelas: string): number | undefined {
  return ref.hargaSatuan.find((h) => h.kelas === kelas)?.hargaPerM2;
}

/** Depreciation factor (basis points) for a building age in years. Undefined when no band covers the age. */
export function depresiasiBpForAge(ref: ReferenceData, umurTahun: number): number | undefined {
  if (!Number.isInteger(umurTahun) || umurTahun < 0) return undefined;
  return ref.depresiasi.find((d) => umurTahun >= d.umurMin && (d.umurMax === null || umurTahun <= d.umurMax))?.faktorBp;
}

export function rulesOf(ref: ReferenceData): TaksiranRule[] {
  return ref.aturan.map((a) => ({ jenisObjek: a.jenisObjek, kewajiban: a.kewajiban, alasan: a.alasan }));
}
