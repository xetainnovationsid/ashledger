import { describe, expect, it } from "vitest";
import { csvCell, incidentValue, kualitasData, rekap, rekapCsv, toCsv, type ComponentFacts, type IncidentFacts } from "./dashboard";

const comp = (over: Partial<ComponentFacts> = {}): ComponentFacts => ({
  keputusan: "ditaksir", nilaiAwal: 100, nilaiMin: 80, nilaiMax: 120, nilaiFinal: null, basis: "verifikasi_lapangan", validator: null, ...over,
});
const inc = (over: Partial<IncidentFacts> = {}): IncidentFacts => ({
  id: "i", tanggal: "2026-03-10", kecamatan: "Gubeng", jenisObjek: "bangunan_perumahan", penyebab: "listrik",
  jam: "10:00", lat: -7.2, lng: 112.7, luasM2: 50, korbanLuka: 0, korbanMeninggal: 0, nilaiAsetDiselamatkan: null,
  status: "diajukan", alasanKolomKosong: 0, komponen: [comp()], ...over,
});

describe("incidentValue", () => {
  it("uses the initial estimate range until every assessed component has a final value", () => {
    expect(incidentValue(inc())).toEqual({ final: null, awal: { min: 80, tengah: 100, max: 120 } });
    const partial = inc({ komponen: [comp({ nilaiFinal: 90, validator: "v" }), comp()] });
    expect(incidentValue(partial).final).toBeNull();
    expect(incidentValue(partial).awal?.tengah).toBe(200);
  });
  it("uses the sum of finals when all are validated", () => {
    const v = incidentValue(inc({ komponen: [comp({ nilaiFinal: 90 }), comp({ nilaiFinal: 40 })] }));
    expect(v).toEqual({ final: 130, awal: null });
  });
  it("ignores unassessed components and returns null when nothing is assessed", () => {
    expect(incidentValue(inc({ komponen: [comp({ keputusan: "tidak_ditaksir", nilaiAwal: null })] }))).toEqual({ final: null, awal: null });
    expect(incidentValue(inc({ komponen: [] }))).toEqual({ final: null, awal: null });
  });
});

describe("rekap", () => {
  const data = [
    inc({ id: "a", tanggal: "2026-01-05", kecamatan: "Gubeng", komponen: [comp({ nilaiFinal: 1000, nilaiAwal: 900 })], luasM2: 100, nilaiAsetDiselamatkan: 50, korbanLuka: 2, status: "ditutup" }),
    inc({ id: "b", tanggal: "2026-01-20", kecamatan: "Rungkut", penyebab: null, komponen: [comp({ nilaiAwal: 300, nilaiMin: 200, nilaiMax: 400 })], luasM2: 50 }),
    inc({ id: "c", tanggal: "2026-02-02", kecamatan: "", jenisObjek: "kendaraan_roda_4", komponen: [comp({ keputusan: "tidak_ditaksir", nilaiAwal: null })], luasM2: null }),
    inc({ id: "d", tanggal: "2025-12-31", status: "draft" }),
  ];

  it("excludes drafts by default and keeps final and estimated values separate", () => {
    const r = rekap(data);
    expect(r.jumlahKejadian).toBe(3);
    expect(r.jumlahBerNilai).toBe(2);
    expect(r.jumlahFinal).toBe(1);
    expect(r.totalFinal).toBe(1000);
    expect(r.totalBelumFinal).toEqual({ min: 200, tengah: 300, max: 400 });
    expect(r.asetDiselamatkan).toBe(50);
    expect(r.korbanLuka).toBe(2);
  });

  it("computes per-incident and per-m2 values over incidents that have both value and area", () => {
    const r = rekap(data);
    expect(r.rataPerKejadian).toBe(650);
    expect(r.nilaiPerM2).toBe(Math.round((1000 + 300) / 150));
    expect(r.totalLuasM2).toBe(150);
  });

  it("groups by month, district, object type and cause", () => {
    const r = rekap(data);
    expect(r.perBulan.map((b) => [b.kunci, b.jumlah])).toEqual([["2026-01", 2], ["2026-02", 1]]);
    expect(r.perKecamatan[0].kunci).toBe("Gubeng");
    expect(r.perKecamatan.map((b) => b.kunci)).toContain("Belum dicatat");
    expect(r.perPenyebab.find((b) => b.kunci === "belum_ditentukan")?.jumlah).toBe(1);
    expect(r.perJenisObjek.find((b) => b.kunci === "kendaraan_roda_4")?.jumlah).toBe(1);
  });

  it("filters by year and can include drafts", () => {
    expect(rekap(data, { tahun: 2025 }).jumlahKejadian).toBe(0);
    expect(rekap(data, { tahun: 2025, termasukDraft: true }).jumlahKejadian).toBe(1);
  });

  it("handles no data", () => {
    const r = rekap([]);
    expect(r).toMatchObject({ jumlahKejadian: 0, nilaiPerM2: null, rataPerKejadian: null, totalFinal: 0 });
  });
});

describe("CSV export", () => {
  it("quotes cells and neutralises spreadsheet formulas", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell(-5)).toBe("-5"); // numbers are not formulas
    expect(csvCell(null)).toBe("");
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("a,b\r\n1,x\r\n");
  });

  it("exports district-level rows without street address or coordinates", () => {
    const csv = rekapCsv([inc({ kecamatan: "=cmd", komponen: [comp({ nilaiFinal: 5 })] })]);
    const [header, row] = csv.trim().split("\r\n");
    expect(header).not.toMatch(/alamat|lat|lng|koordinat/);
    expect(row).toContain("'=cmd");
    expect(row.split(",")).toHaveLength(header.split(",").length);
  });
});

describe("kualitasData", () => {
  it("measures completeness, basis, validation, round numbers and revision gaps neutrally", () => {
    const data = [
      inc({ id: "1", komponen: [comp({ nilaiAwal: 1_000_000, nilaiFinal: 900_000, validator: "v" })] }),
      inc({ id: "2", jam: null, lat: null, komponen: [comp({ nilaiAwal: 1_000_000, basis: null })], alasanKolomKosong: 2 }),
      inc({ id: "3", luasM2: null, penyebab: null, komponen: [comp({ keputusan: "tidak_ditaksir", nilaiAwal: null })] }),
    ];
    const q = kualitasData(data);
    expect(q.jumlahKejadian).toBe(3);
    expect(q.kelengkapan.jam).toBeCloseTo(66.67, 1);
    expect(q.kelengkapan.koordinat).toBeCloseTo(66.67, 1);
    expect(q.kelengkapan.luas).toBeCloseTo(66.67, 1);
    expect(q.kelengkapan.penyebab).toBeCloseTo(66.67, 1);
    expect(q.kelengkapan.kerugian).toBeCloseTo(66.67, 1);
    expect(q.jumlahKomponenDitaksir).toBe(2);
    expect(q.persenBerBasis).toBe(50);
    expect(q.persenTervalidasi).toBe(50);
    expect(q.angkaBulat.jumlah).toBe(2);
    expect(q.angkaBulat.berulang).toEqual([{ nilai: 1_000_000, jumlah: 2 }]);
    expect(q.rataSelisihAbsolut).toBe(100_000);
    expect(q.rataSelisihPersen).toBeCloseTo(10);
    expect(q.keputusanTidakDitaksir).toBe(1);
    expect(q.kolomKosongBerAlasan).toBe(2);
  });

  it("returns zeros for no data", () => {
    const q = kualitasData([]);
    expect(q.jumlahKejadian).toBe(0);
    expect(q.kelengkapan.jam).toBe(0);
    expect(q.rataSelisihAbsolut).toBeNull();
  });
});
