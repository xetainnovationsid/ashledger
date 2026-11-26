import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PLACEHOLDER_REFERENCE as REF, PLACEHOLDER_REFERENCE_V0 as REF_V0 } from "../ref/placeholder";
import { assessComponent, assessIncident, emptyComponent, verificationOf, type ComponentDraft, type ItemDraft } from "./assess";
import { bandOf, damageRange, depresiasiBpForAge, hargaPerM2, persenInPita, resolveTingkat } from "./reference";

const item = (over: Partial<ItemDraft> = {}): ItemDraft => ({
  id: "i1", nama: "Beras", jumlah: 10, nilaiPasarSatuan: 150_000, tingkat: "hancur", persenManualBp: null, terverifikasi: true, ...over,
});
const building = (over: Partial<ComponentDraft> = {}): ComponentDraft => ({
  ...emptyComponent("b1", "bangunan"),
  luasM2: 100, kelasBangunan: "Hunian sederhana", umurTahun: 10, tingkat: "berat", basis: "verifikasi_lapangan", ...over,
});
const stok = (over: Partial<ComponentDraft> = {}): ComponentDraft => ({
  ...emptyComponent("s1", "stok"), items: [item()], basis: "dokumen_pemilik", ...over,
});

describe("reference lookups", () => {
  it("finds depreciation bands, including the open-ended one", () => {
    expect(depresiasiBpForAge(REF, 0)).toBe(9500);
    expect(depresiasiBpForAge(REF, 5)).toBe(9500);
    expect(depresiasiBpForAge(REF, 6)).toBe(8500);
    expect(depresiasiBpForAge(REF, 80)).toBe(5500);
    expect(depresiasiBpForAge(REF, -1)).toBeUndefined();
    expect(depresiasiBpForAge(REF, 1.5)).toBeUndefined();
  });
  it("looks up prices and damage bands", () => {
    expect(hargaPerM2(REF, "Hunian sederhana")).toBe(2_000_000);
    expect(hargaPerM2(REF, "tidak ada")).toBeUndefined();
    expect(damageRange(REF, "berat")).toEqual({ min: 2500, tengah: 3750, max: 5000 });
    expect(damageRange(REF_V0, "berat")).toEqual({ min: 5000, tengah: 6500, max: 8000 });
  });
});

describe("damage bands", () => {
  it("defines the five bands from 0% to 100% with the band middle as default", () => {
    expect(REF.kerusakan.map((k) => [k.tingkat, k.min, k.tengah, k.max])).toEqual([
      ["tidak_ada", 0, 0, 0], ["terdampak", 0, 500, 1000], ["ringan", 1000, 1750, 2500], ["berat", 2500, 3750, 5000], ["hancur", 5000, 7500, 10000],
    ]);
  });

  it("uses the band middle by default and a manual percentage as the middle, keeping the band limits", () => {
    expect(damageRange(REF, "ringan")).toEqual({ min: 1000, tengah: 1750, max: 2500 });
    expect(damageRange(REF, "ringan", null)).toEqual({ min: 1000, tengah: 1750, max: 2500 });
    expect(damageRange(REF, "ringan", 2000)).toEqual({ min: 1000, tengah: 2000, max: 2500 });
  });

  it("includes both band limits and rejects a percentage outside the band", () => {
    expect(damageRange(REF, "ringan", 1000).tengah).toBe(1000);
    expect(damageRange(REF, "ringan", 2500).tengah).toBe(2500);
    expect(() => damageRange(REF, "ringan", 999)).toThrow(RangeError);
    expect(() => damageRange(REF, "ringan", 2501)).toThrow(RangeError);
    expect(persenInPita(bandOf(REF, "hancur"), 10000)).toBe(true);
    expect(persenInPita(bandOf(REF, "hancur"), 4999)).toBe(false);
    expect(persenInPita(bandOf(REF, "hancur"), 5000.5)).toBe(false);
  });

  it("treats 'no damage' as exactly 0%", () => {
    expect(damageRange(REF, "tidak_ada")).toEqual({ min: 0, tengah: 0, max: 0 });
    expect(() => damageRange(REF, "tidak_ada", 100)).toThrow(RangeError);
  });

  it("maps levels of older reference versions to the band with the same range", () => {
    expect(resolveTingkat(REF, "sedang")).toBe("berat");
    expect(resolveTingkat(REF, "hangus_total")).toBe("hancur");
    expect(resolveTingkat(REF, "ringan")).toBe("ringan");
    expect(damageRange(REF, "sedang")).toEqual(damageRange(REF, "berat"));
    // An older version keeps its own levels untouched.
    expect(resolveTingkat(REF_V0, "sedang")).toBe("sedang");
    expect(damageRange(REF_V0, "hangus_total")).toEqual({ min: 8000, tengah: 9500, max: 10000 });
  });
});

describe("placeholder reference", () => {
  const sqlV0 = readFileSync(path.resolve(__dirname, "../../../supabase/migrations/20261125000500_reference_placeholder.sql"), "utf8");
  const sqlBands = readFileSync(path.resolve(__dirname, "../../../supabase/migrations/20261126000200_damage_bands_reference.sql"), "utf8");
  it("is flagged as awaiting validation", () => {
    for (const r of [REF, REF_V0]) {
      expect(r.versi.status).toBe("perlu_divalidasi");
      expect(r.versi.sumber).toMatch(/bukan tarif\/standar resmi/);
      expect([...r.hargaSatuan, ...r.depresiasi, ...r.kerusakan, ...r.aturan].every((row) => row.status === "perlu_divalidasi")).toBe(true);
    }
  });
  it("matches the SQL seeds (prices, depreciation, rules in the first; bands in the second)", () => {
    for (const h of REF.hargaSatuan) expect(sqlV0).toContain(`'${h.kelas}', ${h.hargaPerM2}`);
    for (const d of REF.depresiasi) expect(sqlV0).toContain(`${d.umurMin}, ${d.umurMax ?? "null"}, ${d.faktorBp}`);
    for (const a of REF.aturan) expect(sqlV0).toContain(`'${a.jenisObjek}', '${a.kewajiban}'`);
    for (const k of REF_V0.kerusakan) expect(sqlV0).toContain(`'${k.tingkat}', ${k.min}, ${k.tengah}, ${k.max}`);
    for (const k of REF.kerusakan) expect(sqlBands).toContain(`'${k.tingkat}', ${k.min}, ${k.tengah}, ${k.max}`);
    expect(sqlBands).toContain(REF.versi.label);
  });
});

describe("assessComponent", () => {
  it("computes a building range with a transparent breakdown", () => {
    const a = assessComponent(building(), REF);
    expect(a.kurang).toEqual([]);
    // 100 m2 x 2.000.000 x (25% / 37,5% / 50%) x 85%
    expect(a.result?.nilai).toEqual({ min: 42_500_000, tengah: 63_750_000, max: 85_000_000 });
    expect(a.result?.rincian?.[0].rumus).toContain("100 m²");
  });

  it("uses a manual percentage as the middle and keeps the band limits as min and max", () => {
    const a = assessComponent(building({ tingkat: "ringan", persenManualBp: 2000 }), REF);
    // 170.000.000 (value before) x (10% / 20% / 25%)
    expect(a.kurang).toEqual([]);
    expect(a.result?.nilai).toEqual({ min: 17_000_000, tengah: 34_000_000, max: 42_500_000 });
    expect(a.result?.rincian?.[0].rumus).toContain("(manual)");
    const def = assessComponent(building({ tingkat: "ringan" }), REF);
    expect(def.result?.nilai?.tengah).toBe(29_750_000); // 17,5%
    expect(def.result?.rincian?.[0].rumus).not.toContain("(manual)");
  });

  it("rejects a manual percentage outside the chosen band instead of computing it", () => {
    const a = assessComponent(building({ tingkat: "ringan", persenManualBp: 3000 }), REF);
    expect(a.result).toBeUndefined();
    expect(a.kurang).toEqual(["persen_manual"]);
    const items = assessComponent(stok({ items: [item({ id: "z", tingkat: "ringan", persenManualBp: 9000 })] }), REF);
    expect(items.kurang).toEqual(["persen_manual:z"]);
  });

  it("computes zero loss for 'no damage' and a small loss for 'terdampak'", () => {
    const none = assessComponent(building({ tingkat: "tidak_ada" }), REF);
    expect(none.result?.nilai).toEqual({ min: 0, tengah: 0, max: 0 });
    expect(none.kurang).toEqual([]);
    const touched = assessComponent(building({ tingkat: "terdampak" }), REF);
    expect(touched.result?.nilai).toEqual({ min: 0, tengah: 8_500_000, max: 17_000_000 });
  });

  it("lists what is missing instead of guessing", () => {
    const a = assessComponent(building({ luasM2: null, kelasBangunan: null, umurTahun: null, tingkat: null }), REF);
    expect(a.result).toBeUndefined();
    expect(a.kurang).toEqual(["luas", "kelas_bangunan", "umur_bangunan", "tingkat_kerusakan"]);
  });

  it("computes item-based components", () => {
    const a = assessComponent(stok(), REF);
    // 10 x 150.000 x (50% / 75% / 100%)
    expect(a.result?.nilai).toEqual({ min: 750_000, tengah: 1_125_000, max: 1_500_000 });
  });

  it("flags incomplete items", () => {
    const a = assessComponent(stok({ items: [item({ id: "x", nama: "", jumlah: 0, nilaiPasarSatuan: 0, tingkat: null, terverifikasi: false })] }), REF);
    expect(a.kurang).toEqual(["nama_item:x", "jumlah:x", "nilai:x", "tingkat:x"]);
    expect(assessComponent(stok({ items: [] }), REF).kurang).toEqual(["item"]);
  });

  it("records a gap only with a reason", () => {
    const base = emptyComponent("l1", "lahan");
    expect(assessComponent({ ...base, keputusan: "tidak_ditaksir" }, REF).kurang).toEqual(["alasan_tidak_ditaksir"]);
    const ok = assessComponent({ ...base, keputusan: "tidak_ditaksir", alasanTidakDitaksir: " Lahan terbuka " }, REF);
    expect(ok.result).toMatchObject({ keputusan: "tidak_ditaksir", alasan: "Lahan terbuka", kategori: "Lahan" });
  });

  it("still computes a draft that was saved with an old damage level", () => {
    const a = assessComponent(building({ tingkat: "sedang" }), REF);
    expect(a.result?.nilai).toEqual({ min: 42_500_000, tengah: 63_750_000, max: 85_000_000 });
  });
});

describe("value before the incident", () => {
  it("is computed for a building (area x price x depreciation) and for items (count x market value)", () => {
    expect(assessComponent(building(), REF).result).toMatchObject({ nilaiSebelum: 170_000_000, nilaiSebelumManual: false });
    expect(assessComponent(stok(), REF).result).toMatchObject({ nilaiSebelum: 1_500_000, nilaiSebelumManual: false });
  });

  it("does not depend on the damage level", () => {
    for (const tingkat of ["tidak_ada", "terdampak", "ringan", "berat", "hancur"] as const) {
      expect(assessComponent(building({ tingkat }), REF).result?.nilaiSebelum).toBe(170_000_000);
    }
  });

  it("can be replaced by the officer's figure, which is marked as manual", () => {
    const a = assessComponent(building({ nilaiSebelumManual: 180_000_000 }), REF);
    expect(a.result).toMatchObject({ nilaiSebelum: 180_000_000, nilaiSebelumManual: true });
    expect(a.kurang).toEqual([]);
    expect(assessComponent(building({ nilaiSebelumManual: 0, tingkat: "tidak_ada" }), REF).result).toMatchObject({ nilaiSebelum: 0, nilaiSebelumManual: true });
  });

  it("rejects a negative or fractional manual value", () => {
    expect(assessComponent(building({ nilaiSebelumManual: -1 }), REF).kurang).toEqual(["nilai_sebelum"]);
    expect(assessComponent(building({ nilaiSebelumManual: 1.5 }), REF).kurang).toEqual(["nilai_sebelum"]);
  });

  it("flags a loss that is larger than the value before the incident, but still shows the result", () => {
    const a = assessComponent(building({ nilaiSebelumManual: 50_000_000 }), REF); // loss mid 63,75 juta
    expect(a.kurang).toEqual(["nilai_sebelum_kurang_dari_kerugian"]);
    expect(a.result?.nilai?.tengah).toBe(63_750_000);
    expect(assessIncident("bangunan_perumahan", [building({ nilaiSebelumManual: 50_000_000 })], REF).belumSiap).toEqual(["lengkapi:b1"]);
  });
});

describe("assessIncident", () => {
  it("is ready when complete and totals only assessed components", () => {
    const lahan = { ...emptyComponent("l1", "lahan"), keputusan: "tidak_ditaksir" as const, alasanTidakDitaksir: "Tanpa nilai tercatat" };
    const r = assessIncident("bangunan_perumahan", [building(), stok(), lahan], REF);
    expect(r.belumSiap).toEqual([]);
    expect(r.total?.jumlahDitaksir).toBe(2);
    expect(r.total?.tidakDitaksir).toHaveLength(1);
    expect(r.total?.total.tengah).toBe(63_750_000 + 1_125_000);
  });

  it("blocks skipping a mandatory valuation and a missing basis", () => {
    const skipped = { ...building(), keputusan: "tidak_ditaksir" as const, alasanTidakDitaksir: "Belum bisa masuk" };
    const r = assessIncident("bangunan_perumahan", [skipped], REF);
    expect(r.belumSiap).toEqual(["taksiran_wajib"]);
    expect(assessIncident("bangunan_perumahan", [building({ basis: null })], REF).belumSiap).toEqual(["basis:b1"]);
  });

  it("allows an optional category to be skipped with a reason", () => {
    const lahan = { ...emptyComponent("l1", "lahan"), keputusan: "tidak_ditaksir" as const, alasanTidakDitaksir: "Tidak ada nilai ekonomi" };
    expect(assessIncident("non_bangunan_alang_alang", [lahan], REF).belumSiap).toEqual([]);
    expect(assessIncident("non_bangunan_alang_alang", [], REF).belumSiap).toEqual(["tanpa_komponen"]);
  });
});

describe("verificationOf", () => {
  it("never marks owner statements or quick estimates as verified", () => {
    expect(verificationOf(building({ basis: "keterangan_pemilik", terverifikasi: true }))).toBe("keterangan_pemilik");
    expect(verificationOf(building({ basis: "taksiran_cepat", terverifikasi: true }))).toBe("keterangan_pemilik");
    expect(verificationOf(building({ basis: null, terverifikasi: true }))).toBe("keterangan_pemilik");
  });
  it("requires every item to be verified for item-based components", () => {
    expect(verificationOf(stok({ terverifikasi: true }))).toBe("terverifikasi");
    const mixed = stok({ terverifikasi: true, items: [item({ id: "a", nama: "x", jumlah: 1, nilaiPasarSatuan: 1, tingkat: "ringan", terverifikasi: false })] });
    expect(verificationOf(mixed)).toBe("keterangan_pemilik");
    expect(verificationOf(building({ terverifikasi: true }))).toBe("terverifikasi");
  });
});
