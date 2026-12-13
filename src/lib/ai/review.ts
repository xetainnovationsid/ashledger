import { ELEMENTS, photoDescriptionSchema, type Element, type PhotoDescription } from "./description";

/**
 * Officer-side review of an AI photo description. Pure helpers, no UI and no network.
 * The model's own output (`hasil`) is never edited; an officer's version lives in `hasil_petugas`.
 */

export const KEPUTUSAN = ["belum_ditinjau", "diterima", "diubah", "ditolak"] as const;
export type Keputusan = (typeof KEPUTUSAN)[number];

export const KEPUTUSAN_LABEL: Record<Keputusan, string> = {
  belum_ditinjau: "Belum ditinjau",
  diterima: "Sesuai dengan foto",
  diubah: "Diubah petugas",
  ditolak: "Tidak sesuai dengan foto",
};

export interface SaranRow {
  id: string;
  foto_id: string;
  hasil: unknown;
  keputusan: Keputusan;
  hasil_petugas: unknown;
}

export type JobStatus = "menunggu" | "berjalan" | "selesai" | "gagal" | "dilewati";

/** What to show for a photo that has no suggestion (yet). Null means show nothing. */
export function jobNotice(status: JobStatus | null | undefined): string | null {
  switch (status) {
    case "menunggu":
    case "berjalan":
      return "Deskripsi otomatis sedang disiapkan. Pencatatan dapat dilanjutkan tanpa menunggu.";
    case "gagal":
    case "dilewati":
      return "Deskripsi otomatis tidak tersedia untuk foto ini. Pencatatan tidak terpengaruh.";
    default:
      return null;
  }
}

/** The description the officer stands behind: their own version when edited, otherwise the model's. */
export function effectiveDescription(row: Pick<SaranRow, "hasil" | "keputusan" | "hasil_petugas">): PhotoDescription | null {
  const source = row.keputusan === "diubah" ? row.hasil_petugas : row.hasil;
  const parsed = photoDescriptionSchema.safeParse(source);
  return parsed.success ? parsed.data : null;
}

export interface Edits {
  ratings: Partial<Record<Element, 0 | 1 | 2>>;
  jelaga?: boolean;
}

/** The officer's corrections applied over the model's description, validated against the same schema. */
export function applyEdits(base: PhotoDescription, edits: Edits): PhotoDescription {
  const next: PhotoDescription = { ...base };
  for (const e of ELEMENTS) {
    const v = edits.ratings[e];
    if (v !== undefined) next[e] = v;
  }
  if (edits.jelaga !== undefined) next.jelaga = edits.jelaga ? 1 : 0;
  return photoDescriptionSchema.parse(next);
}

export interface ReviewSummary {
  total: number;
  belumDitinjau: number;
  diterima: number;
  diubah: number;
  ditolak: number;
}

/** Counts of review decisions, used to see how often officers agree with the description. */
export function summarizeReview(rows: Pick<SaranRow, "keputusan">[]): ReviewSummary {
  const s: ReviewSummary = { total: rows.length, belumDitinjau: 0, diterima: 0, diubah: 0, ditolak: 0 };
  for (const r of rows) {
    if (r.keputusan === "diterima") s.diterima++;
    else if (r.keputusan === "diubah") s.diubah++;
    else if (r.keputusan === "ditolak") s.ditolak++;
    else s.belumDitinjau++;
  }
  return s;
}
