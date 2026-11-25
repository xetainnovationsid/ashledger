import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PLACEHOLDER_REFERENCE as REF } from "../ref/placeholder";
import { assessComponent, assessIncident, emptyComponent, verificationOf, type ComponentDraft } from "./assess";
import { damageRange, depresiasiBpForAge, hargaPerM2 } from "./reference";

const building = (over: Partial<ComponentDraft> = {}): ComponentDraft => ({
  ...emptyComponent("b1", "bangunan"),
  luasM2: 100, kelasBangunan: "Hunian sederhana", umurTahun: 10, tingkat: "sedang", basis: "verifikasi_lapangan", ...over,
});
const stok = (over: Partial<ComponentDraft> = {}): ComponentDraft => ({
  ...emptyComponent("s1", "stok"),
  items: [{ id: "i1", nama: "Beras", jumlah: 10, nilaiPasarSatuan: 150_000, tingkat: "hangus_total", terverifikasi: true }],
  basis: "dokumen_pemilik", ...over,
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
  it("looks up prices and damage ranges", () => {
    expect(hargaPerM2(REF, "Hunian sederhana")).toBe(2_000_000);
    expect(hargaPerM2(REF, "tidak ada")).toBeUndefined();
    expect(damageRange(REF, "berat")).toEqual({ min: 5000, tengah: 6500, max: 8000 });
  });
});

describe("placeholder reference", () => {
  const sql = readFileSync(path.resolve(__dirname, "../../../supabase/migrations/20261125000500_reference_placeholder.sql"), "utf8");
  it("is flagged as awaiting validation", () => {
    expect(REF.versi.status).toBe("perlu_divalidasi");
    expect(REF.versi.sumber).toMatch(/bukan tarif\/standar resmi/);
  });
  it("matches the SQL seed values", () => {
    for (const h of REF.hargaSatuan) expect(sql).toContain(`'${h.kelas}', ${h.hargaPerM2}`);
    for (const d of REF.depresiasi) expect(sql).toContain(`${d.umurMin}, ${d.umurMax ?? "null"}, ${d.faktorBp}`);
    for (const k of REF.kerusakan) expect(sql).toContain(`'${k.tingkat}', ${k.min}, ${k.tengah}, ${k.max}`);
    for (const a of REF.aturan) expect(sql).toContain(`'${a.jenisObjek}', '${a.kewajiban}'`);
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

  it("lists what is missing instead of guessing", () => {
    const a = assessComponent(building({ luasM2: null, kelasBangunan: null, umurTahun: null, tingkat: null }), REF);
    expect(a.result).toBeUndefined();
    expect(a.kurang).toEqual(["luas", "kelas_bangunan", "umur_bangunan", "tingkat_kerusakan"]);
  });

  it("computes item-based components", () => {
    const a = assessComponent(stok(), REF);
    // 10 x 150.000 x (80% / 95% / 100%)
    expect(a.result?.nilai).toEqual({ min: 1_200_000, tengah: 1_425_000, max: 1_500_000 });
  });

  it("flags incomplete items", () => {
    const a = assessComponent(stok({ items: [{ id: "x", nama: "", jumlah: 0, nilaiPasarSatuan: 0, tingkat: null, terverifikasi: false }] }), REF);
    expect(a.kurang).toEqual(["nama_item:x", "jumlah:x", "nilai:x", "tingkat:x"]);
    expect(assessComponent(stok({ items: [] }), REF).kurang).toEqual(["item"]);
  });

  it("records a gap only with a reason", () => {
    const base = emptyComponent("l1", "lahan");
    expect(assessComponent({ ...base, keputusan: "tidak_ditaksir" }, REF).kurang).toEqual(["alasan_tidak_ditaksir"]);
    const ok = assessComponent({ ...base, keputusan: "tidak_ditaksir", alasanTidakDitaksir: " Lahan terbuka " }, REF);
    expect(ok.result).toMatchObject({ keputusan: "tidak_ditaksir", alasan: "Lahan terbuka", kategori: "Lahan" });
  });
});

describe("assessIncident", () => {
  it("is ready when complete and totals only assessed components", () => {
    const lahan = { ...emptyComponent("l1", "lahan"), keputusan: "tidak_ditaksir" as const, alasanTidakDitaksir: "Tanpa nilai tercatat" };
    const r = assessIncident("bangunan_perumahan", [building(), stok(), lahan], REF);
    expect(r.belumSiap).toEqual([]);
    expect(r.total?.jumlahDitaksir).toBe(2);
    expect(r.total?.tidakDitaksir).toHaveLength(1);
    expect(r.total?.total.tengah).toBe(63_750_000 + 1_425_000);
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
    const mixed = stok({ terverifikasi: true, items: [{ id: "a", nama: "x", jumlah: 1, nilaiPasarSatuan: 1, tingkat: "ringan", terverifikasi: false }] });
    expect(verificationOf(mixed)).toBe("keterangan_pemilik");
    expect(verificationOf(building({ terverifikasi: true }))).toBe("terverifikasi");
  });
});
