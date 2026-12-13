import { describe, expect, it } from "vitest";
import type { PhotoDescription } from "./description";
import { applyEdits, effectiveDescription, jobNotice, summarizeReview } from "./review";

const BASE: PhotoDescription = { temuan: ["atap berlubang"], atap: 1, dinding: 0, bukaan: 0, struktur: 0, jelaga: 0, terlihat: 2, cakupan: "seluruh" };

describe("effectiveDescription", () => {
  it("uses the model's output unless the officer changed it", () => {
    expect(effectiveDescription({ hasil: BASE, keputusan: "diterima", hasil_petugas: null })?.atap).toBe(1);
    expect(effectiveDescription({ hasil: BASE, keputusan: "belum_ditinjau", hasil_petugas: null })?.atap).toBe(1);
    expect(effectiveDescription({ hasil: BASE, keputusan: "diubah", hasil_petugas: { ...BASE, atap: 2 } })?.atap).toBe(2);
  });

  it("returns null for a malformed stored value instead of throwing", () => {
    expect(effectiveDescription({ hasil: { atap: 9 }, keputusan: "diterima", hasil_petugas: null })).toBeNull();
    expect(effectiveDescription({ hasil: BASE, keputusan: "diubah", hasil_petugas: null })).toBeNull();
  });
});

describe("applyEdits", () => {
  it("changes only what the officer touched and leaves the original object alone", () => {
    const out = applyEdits(BASE, { ratings: { dinding: 2 }, jelaga: true });
    expect(out).toMatchObject({ atap: 1, dinding: 2, jelaga: 1, temuan: BASE.temuan });
    expect(BASE.dinding).toBe(0);
    expect(BASE.jelaga).toBe(0);
  });

  it("clears soot when the officer unchecks it", () => {
    expect(applyEdits({ ...BASE, jelaga: 1 }, { ratings: {}, jelaga: false }).jelaga).toBe(0);
  });
});

describe("jobNotice", () => {
  it("never blocks the officer and never claims there is no damage", () => {
    for (const s of ["menunggu", "berjalan", "gagal", "dilewati"] as const) {
      const text = jobNotice(s) ?? "";
      expect(text, s).toMatch(/Pencatatan/);
      expect(text, s).not.toMatch(/tidak ada kerusakan/i);
    }
  });
  it("shows nothing when there is no job or it is done", () => {
    expect(jobNotice(null)).toBeNull();
    expect(jobNotice("selesai")).toBeNull();
  });
});

describe("summarizeReview", () => {
  it("counts decisions", () => {
    expect(summarizeReview([{ keputusan: "diterima" }, { keputusan: "diterima" }, { keputusan: "diubah" }, { keputusan: "ditolak" }, { keputusan: "belum_ditinjau" }]))
      .toEqual({ total: 5, belumDitinjau: 1, diterima: 2, diubah: 1, ditolak: 1 });
  });
});
