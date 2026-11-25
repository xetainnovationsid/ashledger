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
  /** Present when keputusan = tidak_ditaksir. */
  alasan?: string;
}

/** Damage ratio range in basis points, taken from reference table ref_kategori_kerusakan. */
export interface DamageRangeBp {
  min: number;
  tengah: number;
  max: number;
}

export type TingkatKerusakan = "ringan" | "sedang" | "berat" | "hangus_total";
export type Kewajiban = "wajib" | "opsional" | "tidak_ditaksir";
