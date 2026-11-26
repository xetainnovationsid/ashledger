import { buildingValueBefore, calcBuilding } from "./building";
import { calcContents, contentsValueBefore } from "./contents";
import { findRule } from "./required-rules";
import { bandOf, damageRange, depresiasiBpForAge, hargaPerM2, persenInPita, rulesOf, type ReferenceData } from "./reference";
import { totalIncident, type IncidentTotal } from "./range";
import type { ComponentResult, RincianLine, TingkatKerusakan } from "./types";

export type KategoriAset = "bangunan" | "isi_bangunan" | "kendaraan" | "mesin" | "stok" | "lahan" | "sampah" | "lainnya";
export type BasisPenilaian =
  | "verifikasi_lapangan" | "dokumen_pemilik" | "data_asuransi"
  | "penilai_independen" | "taksiran_cepat" | "keterangan_pemilik";

/** Bases that, by themselves, do not verify a value. */
export const BASIS_TIDAK_TERVERIFIKASI: BasisPenilaian[] = ["keterangan_pemilik", "taksiran_cepat"];

export interface ItemDraft {
  id: string;
  nama: string;
  jumlah: number;
  nilaiPasarSatuan: number;
  tingkat: TingkatKerusakan | null;
  /** The officer's own damage percentage (basis points) inside the band; null = use the band's default middle. */
  persenManualBp: number | null;
  /** True only when backed by a receipt, document, insurer or appraiser; otherwise it is the owner's statement. */
  terverifikasi: boolean;
}

export interface ComponentDraft {
  id: string;
  kategori: KategoriAset;
  deskripsi: string;
  keputusan: "ditaksir" | "tidak_ditaksir";
  alasanTidakDitaksir: string;
  // Building inputs (kategori = bangunan)
  luasM2: number | null;
  kelasBangunan: string | null;
  umurTahun: number | null;
  tingkat: TingkatKerusakan | null;
  /** The officer's own damage percentage (basis points) inside the band; null = use the band's default middle. */
  persenManualBp: number | null;
  // Item inputs (all other categories)
  items: ItemDraft[];
  /**
   * Value before the incident typed in by the officer (e.g. from a receipt or an appraiser's report).
   * Null = use the computed value. Asset saved is derived from this and the loss.
   */
  nilaiSebelumManual: number | null;
  // Basis of the valuation
  basis: BasisPenilaian | null;
  terverifikasi: boolean;
  sumberPembanding: string;
  nilaiPembanding: number | null;
  // Validation (set only by a validator, never by the officer)
  nilaiFinal: number | null;
  alasanRevisi: string;
  validatorId: string | null;
  validatorNama: string | null;
  tanggalValidasi: string | null;
}

export interface Assessment {
  result?: ComponentResult;
  /** Human-readable codes for what is still missing; empty when complete. */
  kurang: string[];
}

export const KATEGORI_LABEL: Record<KategoriAset, string> = {
  bangunan: "Bangunan",
  isi_bangunan: "Isi bangunan",
  kendaraan: "Kendaraan",
  mesin: "Mesin dan peralatan",
  stok: "Stok barang",
  lahan: "Lahan",
  sampah: "Sampah",
  lainnya: "Lainnya",
};

export function emptyComponent(id: string, kategori: KategoriAset): ComponentDraft {
  return {
    id, kategori, deskripsi: "", keputusan: "ditaksir", alasanTidakDitaksir: "",
    luasM2: null, kelasBangunan: null, umurTahun: null, tingkat: null, persenManualBp: null, items: [],
    nilaiSebelumManual: null,
    basis: null, terverifikasi: false, sumberPembanding: "", nilaiPembanding: null,
    nilaiFinal: null, alasanRevisi: "", validatorId: null, validatorNama: null, tanggalValidasi: null,
  };
}

/** Computes one component's range from its draft and the active reference data. Pure. */
export function assessComponent(c: ComponentDraft, ref: ReferenceData): Assessment {
  const label = KATEGORI_LABEL[c.kategori];
  if (c.keputusan === "tidak_ditaksir") {
    if (c.alasanTidakDitaksir.trim() === "") return { kurang: ["alasan_tidak_ditaksir"] };
    return {
      kurang: [],
      result: { id: c.id, kategori: label, keputusan: "tidak_ditaksir", alasan: c.alasanTidakDitaksir.trim() },
    };
  }

  const kurang: string[] = [];
  let nilai;
  let rincian: RincianLine[];
  let sebelumOtomatis: number;

  if (c.kategori === "bangunan") {
    if (c.luasM2 === null || c.luasM2 <= 0) kurang.push("luas");
    const harga = c.kelasBangunan ? hargaPerM2(ref, c.kelasBangunan) : undefined;
    if (harga === undefined) kurang.push("kelas_bangunan");
    const dep = c.umurTahun === null ? undefined : depresiasiBpForAge(ref, c.umurTahun);
    if (dep === undefined) kurang.push("umur_bangunan");
    if (!c.tingkat) kurang.push("tingkat_kerusakan");
    else if (c.persenManualBp != null && !persenInPita(bandOf(ref, c.tingkat), c.persenManualBp)) kurang.push("persen_manual");
    if (kurang.length > 0) return { kurang };
    const b = calcBuilding({
      luasM2: c.luasM2 as number, hargaPerM2: harga as number,
      kerusakan: damageRange(ref, c.tingkat as TingkatKerusakan, c.persenManualBp), depresiasiBp: dep as number,
      kerusakanManual: c.persenManualBp != null,
    });
    nilai = b.nilai;
    rincian = b.rincian;
    sebelumOtomatis = buildingValueBefore(c.luasM2 as number, harga as number, dep as number);
  } else {
    if (c.items.length === 0) kurang.push("item");
    for (const it of c.items) {
      if (it.nama.trim() === "") kurang.push(`nama_item:${it.id}`);
      if (!Number.isInteger(it.jumlah) || it.jumlah <= 0) kurang.push(`jumlah:${it.id}`);
      if (!Number.isInteger(it.nilaiPasarSatuan) || it.nilaiPasarSatuan <= 0) kurang.push(`nilai:${it.id}`);
      if (!it.tingkat) kurang.push(`tingkat:${it.id}`);
      else if (it.persenManualBp != null && !persenInPita(bandOf(ref, it.tingkat), it.persenManualBp)) kurang.push(`persen_manual:${it.id}`);
    }
    if (kurang.length > 0) return { kurang };
    const r = calcContents(
      c.items.map((it) => ({
        nama: it.nama.trim(), jumlah: it.jumlah, nilaiPasarSatuan: it.nilaiPasarSatuan,
        kerusakan: damageRange(ref, it.tingkat as TingkatKerusakan, it.persenManualBp),
        manual: it.persenManualBp != null,
      })),
    );
    nilai = r.nilai;
    rincian = r.rincian;
    sebelumOtomatis = contentsValueBefore(c.items);
  }

  // Value before the incident: computed, unless the officer typed a better-documented figure.
  const manual = c.nilaiSebelumManual !== null && c.nilaiSebelumManual !== undefined;
  if (manual && (!Number.isSafeInteger(c.nilaiSebelumManual) || (c.nilaiSebelumManual as number) < 0)) {
    return { kurang: ["nilai_sebelum"] };
  }
  const nilaiSebelum = manual ? (c.nilaiSebelumManual as number) : sebelumOtomatis;
  // The loss cannot be larger than what the component was worth before.
  const lebihKecil = nilaiSebelum < nilai.tengah;

  return {
    kurang: lebihKecil ? ["nilai_sebelum_kurang_dari_kerugian"] : [],
    result: { id: c.id, kategori: label, keputusan: "ditaksir", nilai, rincian, nilaiSebelum, nilaiSebelumManual: manual },
  };
}

export interface IncidentAssessment {
  perKomponen: Record<string, Assessment>;
  total: IncidentTotal | null;
  /** Reasons the incident cannot be submitted yet. */
  belumSiap: string[];
}

/** Assesses all components and checks admin rules; the incident is ready only when nothing is missing. */
export function assessIncident(
  jenisObjek: string,
  components: ComponentDraft[],
  ref: ReferenceData,
): IncidentAssessment {
  const perKomponen: Record<string, Assessment> = {};
  const belumSiap: string[] = [];
  const results: ComponentResult[] = [];
  const rules = rulesOf(ref);

  if (components.length === 0) belumSiap.push("tanpa_komponen");
  let adaDitaksir = false;

  for (const c of components) {
    const a = assessComponent(c, ref);
    perKomponen[c.id] = a;
    if (a.kurang.length > 0) belumSiap.push(`lengkapi:${c.id}`);
    if (c.keputusan === "ditaksir") {
      adaDitaksir = true;
      if (!c.basis) belumSiap.push(`basis:${c.id}`);
    }
    if (a.result) results.push(a.result);
  }

  // The admin rule applies to the incident's object type: a mandatory type needs at least one assessed component.
  const aturan = findRule(rules, jenisObjek);
  if (aturan?.kewajiban === "wajib" && !adaDitaksir && components.length > 0) belumSiap.push("taksiran_wajib");

  return { perKomponen, total: results.length > 0 ? totalIncident(results) : null, belumSiap };
}

/** A component's verification marker: owner statement vs verified. Statement-only bases can never be "terverifikasi". */
export function verificationOf(c: ComponentDraft): "keterangan_pemilik" | "terverifikasi" {
  if (!c.basis || BASIS_TIDAK_TERVERIFIKASI.includes(c.basis)) return "keterangan_pemilik";
  if (c.kategori !== "bangunan" && c.items.length > 0 && !c.items.every((i) => i.terverifikasi)) return "keterangan_pemilik";
  return c.terverifikasi ? "terverifikasi" : "keterangan_pemilik";
}
