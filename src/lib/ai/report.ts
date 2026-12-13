import { ELEMENTS, photoDescriptionSchema } from "./description";
import { summarizeReview, type JobStatus, type Keputusan, type ReviewSummary } from "./review";

/**
 * Metrics for judging the AI descriptions on real DPKP photos (shadow mode and after). Pure functions over rows
 * the report script reads from the database. These measure agreement with the officer, not accuracy against a truth.
 */

export interface ReviewedRow {
  hasil: unknown;
  hasil_petugas: unknown;
  keputusan: Keputusan;
  dibuat_pada: string;
  ditinjau_pada: string | null;
}

export interface Report {
  jobs: Record<JobStatus, number>;
  review: ReviewSummary;
  /** Share of reviewed suggestions the officer accepted unchanged, or null when nothing has been reviewed yet. */
  acceptanceRate: number | null;
  /** Among suggestions the officer edited, how many changed each element (and soot). */
  editedFields: Record<string, number>;
  /** Median seconds from suggestion to review, or null when nothing has been reviewed. */
  medianReviewSeconds: number | null;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function buildReport(jobStatuses: JobStatus[], rows: ReviewedRow[]): Report {
  const jobs: Record<JobStatus, number> = { menunggu: 0, berjalan: 0, selesai: 0, gagal: 0, dilewati: 0 };
  for (const s of jobStatuses) jobs[s]++;

  const review = summarizeReview(rows);
  const reviewed = review.total - review.belumDitinjau;

  const editedFields: Record<string, number> = Object.fromEntries([...ELEMENTS, "jelaga"].map((k) => [k, 0]));
  for (const r of rows) {
    if (r.keputusan !== "diubah") continue;
    const before = photoDescriptionSchema.safeParse(r.hasil);
    const after = photoDescriptionSchema.safeParse(r.hasil_petugas);
    if (!before.success || !after.success) continue;
    for (const k of [...ELEMENTS, "jelaga"] as const) if (before.data[k] !== after.data[k]) editedFields[k]++;
  }

  const seconds = rows
    .filter((r) => r.keputusan !== "belum_ditinjau" && r.ditinjau_pada)
    .map((r) => (Date.parse(r.ditinjau_pada as string) - Date.parse(r.dibuat_pada)) / 1000)
    .filter((n) => Number.isFinite(n) && n >= 0);

  return {
    jobs,
    review,
    acceptanceRate: reviewed > 0 ? review.diterima / reviewed : null,
    editedFields,
    medianReviewSeconds: median(seconds),
  };
}
