/** Shared types for pure valuation logic. No UI or DB dependencies. */

/** A result is always a range, never a single figure. Values are integer rupiah. */
export interface Range {
  min: number;
  tengah: number;
  max: number;
}

/** One transparent line of a breakdown: label, readable formula, and its range. */
export interface RincianLine {
  label: string;
  rumus: string;
  nilai: Range;
}

export interface ComponentResult {
  id: string;
  kategori: string;
  keputusan: "ditaksir" | "tidak_ditaksir";
  /** Present when keputusan = ditaksir. */
  nilai?: Range;
  rincian?: RincianLine[];
  /** Value before the incident (computed, or the officer's manual figure). Present when ditaksir. */
  nilaiSebelum?: number;
  /** True when nilaiSebelum was typed in rather than computed. */
  nilaiSebelumManual?: boolean;
  /** Present when keputusan = tidak_ditaksir. */
  alasan?: string;
}

/** Damage ratio range in basis points, taken from reference table ref_kategori_kerusakan. */
export interface DamageRangeBp {
  min: number;
  tengah: number;
  max: number;
}

/** Damage bands (percentage ranges from the reference data). */
export type TingkatPita = "tidak_ada" | "terdampak" | "ringan" | "berat" | "hancur";
/** Levels used by reference versions created before the bands; kept so older records stay valid. */
export type TingkatLegacy = "sedang" | "hangus_total";
export type TingkatKerusakan = TingkatPita | TingkatLegacy;
export type Kewajiban = "wajib" | "opsional" | "tidak_ditaksir";
