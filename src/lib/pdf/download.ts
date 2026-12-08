"use client";

import { db, type KejadianLocal } from "../db/local";
import { referenceFor } from "../db/workflow";
import { buildReportModel, type ReportPhoto, type ReportVerifikasi } from "./report-model";

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });
}

/** Generates the PDF on the device (works offline) and starts a download. The renderer is loaded only when needed. */
export async function downloadReport(
  k: KejadianLocal,
  verifikasi: ReportVerifikasi | null = null,
): Promise<void> {
  if (k.status === "draft") throw new Error("Laporan PDF tersedia setelah kejadian diajukan.");
  const [ref, fotos, komentar, renderer, { ReportDocument }] = await Promise.all([
    referenceFor(k),
    db().foto.where("kejadianId").equals(k.id).toArray(),
    db().komentar.where("kejadianId").equals(k.id).sortBy("waktu"),
    import("@react-pdf/renderer"),
    import("@/components/pdf/report-document"),
  ]);
  const photos: ReportPhoto[] = await Promise.all(
    fotos.map(async (f) => ({ dataUrl: await blobToDataUrl(f.blob), keterangan: f.keterangan })),
  );
  const model = buildReportModel(k, ref, photos, komentar, new Date().toISOString(), verifikasi);
  const blob = await renderer.pdf(ReportDocument({ m: model })).toBlob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${verifikasi ? "laporan-terverifikasi" : "laporan"}-${k.tanggal}-${k.id.slice(0, 8)}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
