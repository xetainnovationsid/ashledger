import { renderToBuffer } from "@react-pdf/renderer";
import { describe, expect, it } from "vitest";
import { ReportDocument } from "@/components/pdf/report-document";
import { buildDemoIncidents } from "../demo-seed";
import { PLACEHOLDER_REFERENCE as REF } from "../ref/placeholder";
import { buildReportModel } from "./report-model";

const NOW = "2026-11-01T03:00:00.000Z";
const incidents = buildDemoIncidents(REF, NOW);
const byNo = (n: number) => incidents[n - 1];

// 1x1 transparent PNG
const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

describe("report model", () => {
  it("summarises a closed, validated incident with range, basis, validator and methodology", () => {
    const m = buildReportModel(byNo(1), REF, [], [], NOW);
    expect(m.dataContoh).toBe(true);
    expect(m.total?.min).toBeLessThan(m.total!.tengah);
    expect(m.total!.tengah).toBeLessThan(m.total!.max);
    expect(m.totalFinal).toMatch(/^Rp /);
    expect(m.validasi).toMatchObject({ validator: "Validator Demo", status: "Ditutup" });
    expect(m.komponen[0]).toMatchObject({ judul: "Bangunan", basis: "Verifikasi lapangan", verifikasi: "Terverifikasi" });
    expect(m.komponen[0].final?.alasanRevisi).not.toBe("");
    expect(m.komponen[0].rincian[0].rumus).toContain("×");
    expect(m.metodologi.join(" ")).toContain("bukan tarif atau standar resmi");
    expect(m.referensi.status).toBe("Perlu divalidasi DPKP");
  });

  it("states recorded decisions instead of leaving gaps", () => {
    const lahan = buildReportModel(byNo(5), REF, [], [], NOW);
    expect(lahan.tidakDitaksir).toEqual([{ judul: "Lahan", alasan: "Lahan terbuka tanpa nilai ekonomi yang tercatat" }]);
    expect(lahan.total).toBeNull();
    const noTime = buildReportModel(byNo(3), REF, [], [], NOW);
    expect(noTime.ringkasan.find((r) => r.label === "Tanggal dan jam")?.nilai).toContain("Saksi tidak dapat memastikan");
    expect(noTime.ringkasan.find((r) => r.label === "Koordinat")?.nilai).toContain("Tidak ada sinyal GPS");
    expect(noTime.totalFinal).toBeNull();
    expect(noTime.validasi).toBeNull();
  });
});

describe("report PDF", () => {
  it("renders a valid PDF with photos and Indonesian text", async () => {
    const m = buildReportModel(byNo(2), REF, [{ dataUrl: PIXEL, keterangan: "Nota pembelian (contoh)" }], [], NOW);
    const buf = await renderToBuffer(ReportDocument({ m }));
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buf.length).toBeGreaterThan(5_000);
  });

  it("renders every demo incident, including drafts and unassessed components", async () => {
    for (const k of incidents) {
      const buf = await renderToBuffer(ReportDocument({ m: buildReportModel(k, REF, [], [], NOW) }));
      expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    }
  });
});
