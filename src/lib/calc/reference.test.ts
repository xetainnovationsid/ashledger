import { describe, expect, it } from "vitest";
import { PLACEHOLDER_REFERENCE } from "../ref/placeholder";
import { bpToPercent, percentToBp, validateReference, type ReferenceData } from "./reference";

const clone = (): ReferenceData => structuredClone(PLACEHOLDER_REFERENCE);

describe("validateReference", () => {
  it("accepts the placeholder version", () => expect(validateReference(PLACEHOLDER_REFERENCE)).toEqual([]));

  it("requires a label and at least one price", () => {
    const r = clone();
    r.versi.label = " ";
    r.hargaSatuan = [];
    expect(validateReference(r)).toEqual(["Label versi wajib diisi.", "Isi minimal satu harga satuan."]);
  });

  it("rejects duplicate classes and negative or fractional prices", () => {
    const r = clone();
    r.hargaSatuan.push({ ...r.hargaSatuan[0], hargaPerM2: -5 });
    const e = validateReference(r);
    expect(e.some((m) => m.includes("terdaftar dua kali"))).toBe(true);
    expect(e.some((m) => m.includes("rupiah bulat"))).toBe(true);
  });

  it("rejects overlapping, gapped or open-ended-in-the-middle depreciation bands", () => {
    const overlap = clone();
    overlap.depresiasi[0].umurMax = 8;
    expect(validateReference(overlap).some((m) => m.includes("tumpang tindih"))).toBe(true);
    const gap = clone();
    gap.depresiasi[0].umurMax = 3;
    expect(validateReference(gap).some((m) => m.includes("celah"))).toBe(true);
    const closed = clone();
    closed.depresiasi[3].umurMax = 60;
    expect(validateReference(closed).some((m) => m.includes("tanpa batas atas"))).toBe(true);
    const start = clone();
    start.depresiasi[0].umurMin = 1;
    expect(validateReference(start).some((m) => m.includes("umur 0"))).toBe(true);
  });

  const band = (r: ReferenceData, t: string) => r.kerusakan.find((k) => k.tingkat === t)!;

  it("requires ordered percentages inside every band and all five bands", () => {
    const r = clone();
    band(r, "ringan").tengah = 500; // below the band's own minimum
    expect(validateReference(r).some((m) => m.includes("berurutan"))).toBe(true);
    const missing = clone();
    missing.kerusakan = missing.kerusakan.filter((k) => k.tingkat !== "terdampak");
    expect(validateReference(missing)).toContain("Tingkat kerusakan “terdampak” belum diisi.");
    const over = clone();
    band(over, "hancur").max = 10001;
    expect(validateReference(over).some((m) => m.includes("antara 0% dan 100%"))).toBe(true);
  });

  it("requires the bands to follow each other from 0% to 100% without gaps or overlaps", () => {
    const gap = clone();
    band(gap, "berat").min = 3000; // ringan ends at 25%
    expect(validateReference(gap).some((m) => m.includes("celah"))).toBe(true);
    const overlap = clone();
    band(overlap, "berat").min = 2000;
    band(overlap, "berat").tengah = 3750;
    expect(validateReference(overlap).some((m) => m.includes("tumpang tindih"))).toBe(true);
    const start = clone();
    band(start, "terdampak").min = 100;
    expect(validateReference(start)).toContain("Pita pertama harus dimulai dari 0%.");
    const end = clone();
    band(end, "hancur").max = 9000;
    expect(validateReference(end)).toContain("Pita terakhir harus berakhir di 100%.");
  });

  it("fixes 'no damage' at exactly 0%", () => {
    const r = clone();
    band(r, "tidak_ada").max = 100;
    expect(validateReference(r)).toContain("Pita “tidak ada kerusakan” harus tepat 0%.");
  });

  it("accepts the current placeholder version (five bands)", () => {
    expect(validateReference(structuredClone(PLACEHOLDER_REFERENCE)).length).toBe(0);
  });

  it("requires every object type to have a rule, and a reason for “tidak ditaksir”", () => {
    const r = clone();
    r.aturan = r.aturan.filter((a) => a.jenisObjek !== "kendaraan_roda_4");
    expect(validateReference(r)).toEqual(["Aturan taksiran untuk “kendaraan_roda_4” belum diisi."]);
    const noReason = clone();
    noReason.aturan[0] = { ...noReason.aturan[0], kewajiban: "tidak_ditaksir", alasan: "" };
    expect(validateReference(noReason)[0]).toContain("wajib disertai alasan");
  });
});

describe("percent conversion", () => {
  it("round-trips without floating point drift", () => {
    expect(percentToBp(37.5)).toBe(3750);
    expect(percentToBp(0.1 + 0.2)).toBe(30);
    expect(bpToPercent(1250)).toBe(12.5);
  });
});
