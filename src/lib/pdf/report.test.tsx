import { renderToBuffer } from "@react-pdf/renderer";
import { describe, expect, it } from "vitest";
import { ReportDocument } from "@/components/pdf/report-document";
import { buatQrDataUrl } from "@/lib/verifikasi/qr";
import { buildDemoIncidents } from "../demo-seed";
import { PLACEHOLDER_REFERENCE as REF } from "../ref/placeholder";
import { buildReportModel, pecahBaris } from "./report-model";

const NOW = "2026-11-01T03:00:00.000Z";
const incidents = buildDemoIncidents(REF, NOW);
const byNo = (n: number) => incidents[n - 1];

// 1x1 transparent PNG
const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

describe("report model", () => {
  it("summarises a closed, validated incident with range, basis, validator and methodology", () => {
    const m = buildReportModel(byNo(1), REF, [], [], NOW);
    expect(m.dataContoh).toBe(true);
    expect(m.total!.kerugian.min).toBeLessThan(m.total!.kerugian.tengah);
    expect(m.total!.kerugian.tengah).toBeLessThan(m.total!.kerugian.max);
    expect(m.total!.final).toBeGreaterThan(0);
    expect(m.validasi).toMatchObject({ validator: "Validator Demo", status: "Ditutup" });
    const bangunan = m.kelompok[0].komponen[0];
    expect(bangunan).toMatchObject({ judul: "Bangunan", basis: "Verifikasi lapangan", verifikasi: "Terverifikasi" });
    expect(bangunan.final?.alasanRevisi).not.toBe("");
    expect(bangunan.rincian[0].rumus).toContain("×");
    expect(bangunan.rincian[0].rumus).toContain("(manual)"); // the demo building uses its own percentage
    expect(m.metodologi.join(" ")).toContain("bukan tarif atau standar resmi");
    expect(m.referensi.status).toBe("Perlu divalidasi DPKP");
  });

  it("does not call validated reference numbers unofficial, and still does for unvalidated ones", () => {
    const sudah = buildReportModel(byNo(1), { ...REF, versi: { ...REF.versi, status: "tervalidasi" } }, [], [], NOW);
    expect(sudah.referensi.status).toBe("Tervalidasi");
    expect(sudah.metodologi.join(" ")).not.toContain("bukan tarif atau standar resmi");
    expect(sudah.metodologi.join(" ")).not.toContain("perlu divalidasi DPKP");
    expect(sudah.metodologi.join(" ")).toContain("ditandai tervalidasi");
    const belum = buildReportModel(byNo(1), REF, [], [], NOW);
    expect(belum.metodologi.join(" ")).toContain("bukan tarif atau standar resmi");
    expect(sudah.metodologi).toHaveLength(belum.metodologi.length);
  });

  it("separates building from contents, with subtotals that add up to the total below", () => {
    const m = buildReportModel(byNo(1), REF, [], [], NOW);
    expect(m.kelompok.map((g) => g.label)).toEqual(["Bangunan", "Isi (isi bangunan, mesin, stok)"]);
    expect(m.kelompok[0].komponen.map((c) => c.judul)).toEqual(["Bangunan"]);
    expect(m.kelompok[1].komponen.map((c) => c.judul)).toEqual(["Isi bangunan"]);
    const sum = (pick: (g: (typeof m.kelompok)[number]) => number) => m.kelompok.reduce((x, g) => x + pick(g), 0);
    expect(m.total!.kerugian.tengah).toBe(sum((g) => g.kerugian.tengah));
    expect(m.total!.kerugian.min).toBe(sum((g) => g.kerugian.min));
    expect(m.total!.kerugian.max).toBe(sum((g) => g.kerugian.max));
    expect(m.total!.sebelum).toBe(sum((g) => g.sebelum));
    expect(m.total!.selamat.tengah).toBe(sum((g) => g.selamat.tengah));
  });

  it("shows value before the incident and asset saved per component, marking a manual value", () => {
    const m = buildReportModel(byNo(4), REF, [], [], NOW); // minibus: value before taken from the insurance document
    const kendaraan = m.kelompok[0].komponen[0];
    expect(m.kelompok[0].label).toBe("Lainnya (kendaraan, lahan, sampah)");
    expect(kendaraan.sebelum).toMatch(/135\.000\.000/);
    expect(kendaraan.sebelumManual).toBe(true);
    expect(kendaraan.selamat!.tengah).toBeLessThan(135_000_000);
    const computed = buildReportModel(byNo(1), REF, [], [], NOW).kelompok[0].komponen[0];
    expect(computed.sebelumManual).toBe(false);
  });

  it("carries the indirect-loss note without adding it to any figure", () => {
    const withNote = buildReportModel(byNo(2), REF, [], [], NOW);
    expect(withNote.catatanTidakLangsung).toMatch(/gangguan usaha/);
    const k = { ...byNo(2), catatanTidakLangsung: "" };
    const without = buildReportModel(k, REF, [], [], NOW);
    expect(without.catatanTidakLangsung).toBe("");
    expect(without.total).toEqual(withNote.total);
    expect(without.kelompok.map((g) => g.kerugian)).toEqual(withNote.kelompok.map((g) => g.kerugian));
    expect(withNote.metodologi.join(" ")).toMatch(/tidak langsung/);
  });

  it("states recorded decisions instead of leaving gaps", () => {
    const lahan = buildReportModel(byNo(5), REF, [], [], NOW);
    expect(lahan.tidakDitaksir).toEqual([{ judul: "Lahan", alasan: "Lahan terbuka tanpa nilai ekonomi yang tercatat" }]);
    expect(lahan.total).toBeNull();
    const noTime = buildReportModel(byNo(3), REF, [], [], NOW);
    expect(noTime.ringkasan.find((r) => r.label === "Tanggal dan jam")?.nilai).toContain("Saksi tidak dapat memastikan");
    expect(noTime.ringkasan.find((r) => r.label === "Koordinat")?.nilai).toContain("Tidak ada sinyal GPS");
    expect(noTime.total!.final).toBeNull();
    expect(noTime.validasi).toBeNull();
  });

  it("no longer reports a manually typed asset-saved figure in the summary rows", () => {
    expect(buildReportModel(byNo(2), REF, [], [], NOW).ringkasan.map((r) => r.label)).not.toContain("Aset diselamatkan");
  });
});

describe("report PDF", () => {
  it("renders a valid PDF with photos and Indonesian text", async () => {
    const m = buildReportModel(byNo(2), REF, [{ dataUrl: PIXEL, keterangan: "Nota pembelian (contoh)" }], [], NOW);
    const buf = await renderToBuffer(ReportDocument({ m }));
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buf.length).toBeGreaterThan(5_000);
  });

  it("does not create PDFs from drafts", () => {
    const draft = incidents.find((k) => k.status === "draft");
    expect(draft).toBeDefined();
    expect(() => buildReportModel(draft!, REF, [], [], NOW)).toThrow(/setelah kejadian diajukan/);
  });

  it("renders every submitted demo incident and unassessed components", async () => {
    for (const k of incidents.filter((item) => item.status !== "draft")) {
      const buf = await renderToBuffer(ReportDocument({ m: buildReportModel(k, REF, [], [], NOW) }));
      expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    }
  });

  const VERIF_URL = "https://contoh.test/verifikasi?t=" + "a".repeat(64);

  it("model carries the verification block only when given", () => {
    expect(buildReportModel(byNo(1), REF, [], [], NOW).verifikasi).toBeNull();
    const v = { nomor: "DPKP-AL-2026-0001", url: VERIF_URL, qrDataUrl: PIXEL };
    expect(buildReportModel(byNo(1), REF, [], [], NOW, v).verifikasi).toEqual(v);
  });

  it("renders a valid, larger PDF when a real QR code is embedded", async () => {
    const tanpa = await renderToBuffer(ReportDocument({ m: buildReportModel(byNo(1), REF, [], [], NOW) }));
    const qrDataUrl = await buatQrDataUrl(VERIF_URL);
    const m = buildReportModel(byNo(1), REF, [], [], NOW, { nomor: "DPKP-AL-2026-0001", url: VERIF_URL, qrDataUrl });
    const dengan = await renderToBuffer(ReportDocument({ m }));
    expect(tanpa.subarray(0, 5).toString()).toBe("%PDF-");
    expect(dengan.subarray(0, 5).toString()).toBe("%PDF-");
    expect(dengan.length).toBeGreaterThan(tanpa.length);
  });

  it("pecahBaris splits without losing characters", () => {
    const baris = pecahBaris(VERIF_URL, 48);
    expect(baris.join("")).toBe(VERIF_URL);
    expect(baris.every((b) => b.length <= 48)).toBe(true);
    expect(baris.length).toBeGreaterThan(1);
    expect(() => pecahBaris("abc", 0)).toThrow();
  });
});
