import { describe, expect, it } from "vitest";
import { buildReport, median, type ReviewedRow } from "./report";

const D = { temuan: [], atap: 1, dinding: 0, bukaan: 0, struktur: 0, jelaga: 0, terlihat: 2, cakupan: "seluruh" };
const row = (over: Partial<ReviewedRow>): ReviewedRow => ({
  hasil: D, hasil_petugas: null, keputusan: "belum_ditinjau", dibuat_pada: "2026-12-13T10:00:00Z", ditinjau_pada: null, ...over,
});

describe("median", () => {
  it("handles empty, odd and even lists", () => {
    expect(median([])).toBeNull();
    expect(median([5, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });
});

describe("buildReport", () => {
  it("reports nothing reviewed without dividing by zero", () => {
    const r = buildReport(["menunggu"], [row({})]);
    expect(r.acceptanceRate).toBeNull();
    expect(r.medianReviewSeconds).toBeNull();
    expect(r.jobs.menunggu).toBe(1);
  });

  it("computes acceptance over reviewed suggestions only", () => {
    const r = buildReport(["selesai", "selesai", "selesai", "gagal"], [
      row({ keputusan: "diterima", ditinjau_pada: "2026-12-13T10:00:30Z" }),
      row({ keputusan: "diterima", ditinjau_pada: "2026-12-13T10:01:00Z" }),
      row({ keputusan: "ditolak", ditinjau_pada: "2026-12-13T10:02:00Z" }),
      row({}),
    ]);
    expect(r.review).toMatchObject({ total: 4, belumDitinjau: 1, diterima: 2, ditolak: 1 });
    expect(r.acceptanceRate).toBeCloseTo(2 / 3);
    expect(r.medianReviewSeconds).toBe(60);
    expect(r.jobs).toMatchObject({ selesai: 3, gagal: 1 });
  });

  it("counts which fields officers changed", () => {
    const r = buildReport([], [
      row({ keputusan: "diubah", hasil_petugas: { ...D, dinding: 2, jelaga: 1 }, ditinjau_pada: "2026-12-13T10:00:10Z" }),
      row({ keputusan: "diubah", hasil_petugas: { ...D, dinding: 1 }, ditinjau_pada: "2026-12-13T10:00:10Z" }),
    ]);
    expect(r.editedFields).toMatchObject({ atap: 0, dinding: 2, jelaga: 1 });
  });

  it("ignores malformed stored rows instead of throwing", () => {
    expect(() => buildReport([], [row({ keputusan: "diubah", hasil: { atap: 9 }, hasil_petugas: {} })])).not.toThrow();
  });
});
