import { describe, expect, it } from "vitest";
import { calcBuilding } from "./building";
import { calcContents } from "./contents";
import { addRanges, totalIncident } from "./range";
import { checkDecision, type TaksiranRule } from "./required-rules";
import { canTransition, nextStatuses } from "./status";
import { checkClosure, describeMasalah, reminderState, type ClosureIncident } from "./closure";
import { detectRoundNumbers, fieldCompleteness, isRound, valuationQuality } from "./quality";

describe("calcBuilding", () => {
  const kerusakan = { min: 2500, tengah: 3750, max: 5000 };

  it("computes area x price x damage x depreciation as a range", () => {
    const { nilai } = calcBuilding({ luasM2: 100, hargaPerM2: 2_000_000, kerusakan, depresiasiBp: 8500 });
    // 100 * 2.000.000 = 200.000.000; * 25% = 50.000.000; * 85% = 42.500.000
    expect(nilai.min).toBe(42_500_000);
    expect(nilai.tengah).toBe(63_750_000);
    expect(nilai.max).toBe(85_000_000);
  });

  it("supports decimal area and rounds once", () => {
    const { nilai } = calcBuilding({
      luasM2: 33.33, hargaPerM2: 3_500_000, kerusakan: { min: 3333, tengah: 3333, max: 3333 }, depresiasiBp: 7777,
    });
    const exact = (3333 * 3_500_000 * 3333 * 7777) / (100 * 1e4 * 1e4);
    expect(Math.abs(nilai.tengah - exact)).toBeLessThanOrEqual(1);
  });

  it("returns a transparent breakdown line", () => {
    const { rincian } = calcBuilding({ luasM2: 10, hargaPerM2: 1_000_000, kerusakan, depresiasiBp: 10000 });
    expect(rincian).toHaveLength(1);
    expect(rincian[0].rumus).toContain("10 m²");
    expect(rincian[0].rumus).toContain("depresiasi");
  });

  it("handles zero area and total loss", () => {
    expect(calcBuilding({ luasM2: 0, hargaPerM2: 5, kerusakan, depresiasiBp: 10000 }).nilai.max).toBe(0);
    const full = calcBuilding({ luasM2: 1, hargaPerM2: 1_000_000, kerusakan: { min: 10000, tengah: 10000, max: 10000 }, depresiasiBp: 10000 });
    expect(full.nilai.tengah).toBe(1_000_000);
  });

  it("rejects invalid inputs", () => {
    const base = { luasM2: 1, hargaPerM2: 1, kerusakan, depresiasiBp: 10000 };
    expect(() => calcBuilding({ ...base, luasM2: -1 })).toThrow();
    expect(() => calcBuilding({ ...base, hargaPerM2: 1.5 })).toThrow();
    expect(() => calcBuilding({ ...base, depresiasiBp: 10001 })).toThrow();
    expect(() => calcBuilding({ ...base, kerusakan: { min: 5000, tengah: 1000, max: 2000 } })).toThrow();
    expect(() => calcBuilding({ ...base, kerusakan: { min: 0, tengah: 0, max: 10001 } })).toThrow();
  });
});

describe("calcContents", () => {
  it("sums items x market value x damage", () => {
    const { nilai, rincian } = calcContents([
      { nama: "Kulkas", jumlah: 2, nilaiPasarSatuan: 3_000_000, kerusakan: { min: 5000, tengah: 7500, max: 10000 } },
      { nama: "Stok beras", jumlah: 10, nilaiPasarSatuan: 150_000, kerusakan: { min: 10000, tengah: 10000, max: 10000 } },
    ]);
    expect(rincian).toHaveLength(2);
    expect(nilai.min).toBe(3_000_000 + 1_500_000);
    expect(nilai.tengah).toBe(4_500_000 + 1_500_000);
    expect(nilai.max).toBe(6_000_000 + 1_500_000);
  });

  it("returns zero for no items and rejects bad items", () => {
    expect(calcContents([]).nilai).toEqual({ min: 0, tengah: 0, max: 0 });
    expect(() => calcContents([{ nama: "x", jumlah: -1, nilaiPasarSatuan: 1, kerusakan: { min: 0, tengah: 0, max: 0 } }])).toThrow();
    expect(() => calcContents([{ nama: "x", jumlah: 1, nilaiPasarSatuan: 1, kerusakan: { min: 9, tengah: 5, max: 7 } }])).toThrow();
  });
});

describe("range totals", () => {
  it("adds ranges", () => {
    expect(addRanges({ min: 1, tengah: 2, max: 3 }, { min: 10, tengah: 20, max: 30 })).toEqual({ min: 11, tengah: 22, max: 33 });
  });

  it("lists unassessed components with reasons instead of counting them as zero", () => {
    const r = totalIncident([
      { id: "a", kategori: "bangunan", keputusan: "ditaksir", nilai: { min: 1, tengah: 2, max: 3 } },
      { id: "b", kategori: "lahan", keputusan: "tidak_ditaksir", alasan: "Lahan terbuka tanpa nilai ekonomi tercatat" },
    ]);
    expect(r.total).toEqual({ min: 1, tengah: 2, max: 3 });
    expect(r.jumlahDitaksir).toBe(1);
    expect(r.tidakDitaksir).toEqual([{ id: "b", kategori: "lahan", alasan: "Lahan terbuka tanpa nilai ekonomi tercatat" }]);
  });

  it("refuses a gap without a reason or a malformed range", () => {
    expect(() => totalIncident([{ id: "b", kategori: "lahan", keputusan: "tidak_ditaksir" }])).toThrow();
    expect(() => totalIncident([{ id: "b", kategori: "lahan", keputusan: "tidak_ditaksir", alasan: "  " }])).toThrow();
    expect(() => totalIncident([{ id: "a", kategori: "x", keputusan: "ditaksir" }])).toThrow();
    expect(() => totalIncident([{ id: "a", kategori: "x", keputusan: "ditaksir", nilai: { min: 5, tengah: 1, max: 9 } }])).toThrow(RangeError);
  });
});

describe("checkDecision", () => {
  const rules: TaksiranRule[] = [
    { jenisObjek: "bangunan_perumahan", kewajiban: "wajib" },
    { jenisObjek: "non_bangunan_sampah", kewajiban: "opsional" },
    { jenisObjek: "non_bangunan_lain_lain", kewajiban: "tidak_ditaksir", alasan: "Tidak bernilai ekonomi" },
  ];

  it("rejects skipping a mandatory valuation", () => {
    expect(checkDecision(rules, "bangunan_perumahan", "tidak_ditaksir", "alasan apa pun")).toEqual({ ok: false, masalah: "taksiran_wajib" });
  });
  it("requires a reason to skip an optional valuation", () => {
    expect(checkDecision(rules, "non_bangunan_sampah", "tidak_ditaksir").masalah).toBe("alasan_wajib");
    expect(checkDecision(rules, "non_bangunan_sampah", "tidak_ditaksir", "  ").masalah).toBe("alasan_wajib");
    expect(checkDecision(rules, "non_bangunan_sampah", "tidak_ditaksir", "Tidak ada nilai").ok).toBe(true);
  });
  it("always accepts an assessment and flags missing rules", () => {
    expect(checkDecision(rules, "bangunan_perumahan", "ditaksir").ok).toBe(true);
    expect(checkDecision(rules, "kendaraan_roda_4", "ditaksir").masalah).toBe("aturan_tidak_ditemukan");
  });
});

describe("status machine", () => {
  it("allows the documented flow", () => {
    expect(canTransition("draft", "diajukan", "petugas")).toBe(true);
    expect(canTransition("diajukan", "divalidasi", "validator")).toBe(true);
    expect(canTransition("diajukan", "dikembalikan", "validator")).toBe(true);
    expect(canTransition("dikembalikan", "diajukan", "petugas")).toBe(true);
    expect(canTransition("divalidasi", "ditutup", "validator")).toBe(true);
  });
  it("blocks shortcuts and wrong roles", () => {
    expect(canTransition("draft", "ditutup", "admin")).toBe(false);
    expect(canTransition("diajukan", "divalidasi", "petugas")).toBe(false);
    expect(canTransition("diajukan", "divalidasi", "pimpinan")).toBe(false);
    expect(canTransition("ditutup", "draft", "admin")).toBe(false);
    expect(nextStatuses("ditutup", "admin")).toEqual([]);
    expect(nextStatuses("diajukan", "validator").sort()).toEqual(["dikembalikan", "divalidasi"]);
  });
});

describe("checkClosure", () => {
  const complete: ClosureIncident = {
    jam: "19:30", lat: -7.25, lng: 112.75, luas_terdampak_m2: 120, penyebab: "listrik",
    kolom_tidak_diisi: {}, pendataan_berlanjut: false,
  };
  const validated = [{ id: "k1", keputusan: "ditaksir" as const, nilai_final: 1_000_000 }];

  it("passes a complete, validated record", () => {
    expect(checkClosure(complete, validated, { tutup: true, taksiranWajib: true })).toEqual({ siap: true, masalah: [] });
  });

  it("reports blank required fields unless a reason is recorded", () => {
    const blank = { ...complete, jam: null, lat: null };
    const r = checkClosure(blank, validated, { tutup: true, taksiranWajib: true });
    expect(r.masalah).toEqual(["kolom_wajib:jam", "kolom_wajib:lat"]);
    const withReason = { ...blank, kolom_tidak_diisi: { jam: "Saksi tidak ingat", lat: "Tanpa GPS di lokasi" } };
    expect(checkClosure(withReason, validated, { tutup: true, taksiranWajib: true }).siap).toBe(true);
    const emptyReason = { ...blank, kolom_tidak_diisi: { jam: "  ", lat: "x" } };
    expect(checkClosure(emptyReason, validated, { tutup: true, taksiranWajib: true }).masalah).toEqual(["kolom_wajib:jam"]);
  });

  it("requires validated final values and components", () => {
    expect(checkClosure(complete, [], { tutup: true, taksiranWajib: false }).masalah).toContain("tanpa_komponen_kerugian");
    const r = checkClosure(complete, [{ id: "k2", keputusan: "ditaksir", nilai_final: null }], { tutup: true, taksiranWajib: true });
    expect(r.masalah).toEqual(["nilai_final_belum_divalidasi:k2"]);
    const skipped = [{ id: "k3", keputusan: "tidak_ditaksir" as const, nilai_final: null }];
    expect(checkClosure(complete, skipped, { tutup: true, taksiranWajib: true }).masalah).toEqual(["taksiran_wajib"]);
    expect(checkClosure(complete, skipped, { tutup: true, taksiranWajib: false }).siap).toBe(true);
  });

  it("blocks closing while data collection continues, but not validation", () => {
    const ongoing = { ...complete, pendataan_berlanjut: true };
    expect(checkClosure(ongoing, validated, { tutup: true, taksiranWajib: true }).masalah).toEqual(["masih_dalam_pendataan"]);
    expect(checkClosure(ongoing, validated, { tutup: false, taksiranWajib: true }).siap).toBe(true);
  });

  it("describes problems in calm Indonesian", () => {
    expect(describeMasalah("kolom_wajib:jam")).toContain("Jam kejadian");
    expect(describeMasalah("nilai_final_belum_divalidasi:x")).toContain("belum divalidasi");
    expect(describeMasalah("unknown")).toBe("unknown");
  });

  it("computes follow-up reminders from dates", () => {
    const t = "2026-11-25";
    expect(reminderState({ pendataan_berlanjut: false, tindak_lanjut_tanggal: "2026-11-01" }, t)).toBe("tidak_ada");
    expect(reminderState({ pendataan_berlanjut: true, tindak_lanjut_tanggal: "2026-11-25" }, t)).toBe("jatuh_tempo");
    expect(reminderState({ pendataan_berlanjut: true, tindak_lanjut_tanggal: "2026-12-01" }, t)).toBe("mendatang");
    expect(reminderState({ pendataan_berlanjut: true, tindak_lanjut_tanggal: null }, t)).toBe("tidak_ada");
  });
});

describe("quality metrics", () => {
  it("detects round and repeated values", () => {
    expect(isRound(5_000_000)).toBe(true);
    expect(isRound(5_250_000)).toBe(false);
    expect(isRound(0)).toBe(false);
    const r = detectRoundNumbers([5_000_000, 5_000_000, 5_000_000, 1_234_567, 2_000_000]);
    expect(r.jumlahBulat).toBe(4);
    expect(r.persenBulat).toBe(80);
    expect(r.berulang).toEqual([{ nilai: 5_000_000, jumlah: 3 }]);
    expect(detectRoundNumbers([]).persenBulat).toBe(0);
  });

  it("measures field completeness", () => {
    const rows = [{ jam: "10:00", lat: null }, { jam: null, lat: null }, { jam: "11:00", lat: 1 }, { jam: "", lat: 2 }];
    const r = fieldCompleteness(rows, ["jam", "lat"]);
    expect(r.persenTerisi.jam).toBe(50);
    expect(r.persenTerisi.lat).toBe(50);
    expect(fieldCompleteness([], ["jam"] as never[]).persenTerisi.jam).toBe(0);
  });

  it("measures basis, validation and initial-vs-final gaps", () => {
    const q = valuationQuality([
      { basis_penilaian: "verifikasi_lapangan", nilai_awal: 100, nilai_final: 80, validator: "v" },
      { basis_penilaian: "taksiran_cepat", nilai_awal: 200, nilai_final: 200, validator: "v" },
      { basis_penilaian: null, nilai_awal: 50, nilai_final: null, validator: null },
      { basis_penilaian: null, nilai_awal: null, nilai_final: null, validator: null },
    ]);
    expect(q.persenBerBasis).toBe(50);
    expect(q.persenTervalidasi).toBe(50);
    expect(q.rataSelisihAbsolut).toBe(10);
    expect(q.rataSelisihPersen).toBeCloseTo(10);
    expect(valuationQuality([]).rataSelisihAbsolut).toBeNull();
  });
});
