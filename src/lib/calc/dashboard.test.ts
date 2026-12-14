import { describe, expect, it } from "vitest";
import {
  csvCell, incidentPerKelompok, incidentSebelum, incidentSelamat, incidentValue, kualitasData, rekap, rekapCsv, rekapRows, toCsv,
  type ComponentFacts, type IncidentFacts,
} from "./dashboard";

const comp = (over: Partial<ComponentFacts> = {}): ComponentFacts => ({
  kategori: "bangunan", nilaiSebelum: null, keputusan: "ditaksir", nilaiAwal: 100, nilaiMin: 80, nilaiMax: 120, nilaiFinal: null, basis: "verifikasi_lapangan", validator: null, ...over,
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
    inc({ id: "a", tanggal: "2026-01-05", kecamatan: "Gubeng", komponen: [comp({ nilaiFinal: 1000, nilaiAwal: 900, nilaiSebelum: 1500 })], luasM2: 100, korbanLuka: 2, status: "ditutup" }),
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
    expect(r.totalSebelum).toBe(1500);
    expect(r.asetDiselamatkan).toBe(500); // 1500 - final 1000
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

  it("builds tabular recap rows consistent with rekap totals and excludes drafts by default", () => {
    const rows = rekapRows([
      inc({
        id: "b",
        tanggal: "2026-02-10",
        jam: "14:30",
        kecamatan: "Rungkut",
        luasM2: 50,
        penilai: "Budi",
        taksirCepat: true,
        komponen: [comp({ nilaiAwal: 300, nilaiMin: 200, nilaiMax: 400, nilaiSebelum: 500, basis: "taksiran_cepat" })],
      }),
      inc({
        id: "a",
        tanggal: "2026-01-05",
        jam: "08:15",
        kecamatan: "Gubeng",
        luasM2: 100,
        status: "divalidasi",
        penilai: "Siti",
        refLabel: "Ref 2026 (placeholder)",
        syncState: "tersinkron",
        komponen: [comp({ nilaiFinal: 1000, nilaiAwal: 900, nilaiSebelum: 1500, basis: "verifikasi_lapangan" })],
      }),
      inc({ id: "draft", tanggal: "2026-01-01", status: "draft" }),
    ]);
    expect(rows.map((r) => r.id)).toEqual(["a", "b"]);
    expect(rows[0]).toMatchObject({
      jam: "08:15",
      kecamatan: "Gubeng",
      nilaiPerM2: 10,
      penilai: "Siti",
      refLabel: "Ref 2026 (placeholder)",
      jumlahKomponen: 1,
      jumlahKomponenDitaksir: 1,
      jumlahKomponenFinal: 1,
      basisPenilaian: ["verifikasi_lapangan"],
      nilaiFinal: 1000,
      taksiranTengah: null,
      nilaiSebelum: 1500,
      kerugianBangunan: 1000,
      asetDiselamatkan: 500,
      syncState: "tersinkron",
    });
    expect(rows[1]).toMatchObject({
      jam: "14:30",
      kecamatan: "Rungkut",
      nilaiPerM2: 6,
      penilai: "Budi",
      taksirCepat: true,
      jumlahKomponenFinal: 0,
      basisPenilaian: ["taksiran_cepat"],
      nilaiFinal: null,
      taksiranMin: 200,
      taksiranTengah: 300,
      taksiranMax: 400,
      asetDiselamatkan: 200,
    });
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

describe("value before the incident and asset saved", () => {
  const bangunan = comp({ kategori: "bangunan", nilaiSebelum: 1000, nilaiAwal: 400, nilaiMin: 300, nilaiMax: 500 });
  const isi = comp({ kategori: "isi_bangunan", nilaiSebelum: 200, nilaiAwal: 150, nilaiMin: 100, nilaiMax: 190 });
  const stok = comp({ kategori: "stok", nilaiSebelum: 300, nilaiAwal: 100 });
  const kendaraan = comp({ kategori: "kendaraan", nilaiSebelum: 500, nilaiAwal: 200 });

  it("derives asset saved per component as value before minus loss, using the final value when validated", () => {
    expect(incidentSebelum(inc({ komponen: [bangunan, isi] }))).toBe(1200);
    expect(incidentSelamat(inc({ komponen: [bangunan, isi] }))).toBe(600 + 50); // 1000-400, 200-150
    expect(incidentSelamat(inc({ komponen: [{ ...bangunan, nilaiFinal: 450 }, isi] }))).toBe(550 + 50);
  });

  it("never lets asset saved go below zero", () => {
    expect(incidentSelamat(inc({ komponen: [comp({ nilaiSebelum: 100, nilaiAwal: 400 })] }))).toBe(0);
  });

  it("ignores unassessed components and falls back to the older manual figure when there is no value before", () => {
    const skipped = comp({ keputusan: "tidak_ditaksir", nilaiSebelum: null, nilaiAwal: null });
    expect(incidentSelamat(inc({ komponen: [skipped], nilaiAsetDiselamatkan: 70 }))).toBe(70);
    expect(incidentSelamat(inc({ komponen: [comp()], nilaiAsetDiselamatkan: 70 }))).toBe(70);
    expect(incidentSebelum(inc({ komponen: [comp()] }))).toBeNull();
  });

  it("splits loss into building, contents (isi + mesin + stok) and other, and the groups add up to the total", () => {
    const i = inc({ komponen: [bangunan, isi, stok, kendaraan, comp({ kategori: "lahan", keputusan: "tidak_ditaksir", nilaiAwal: null })] });
    expect(incidentPerKelompok(i)).toEqual({ bangunan: 400, isi: 250, lainnya: 200 });
    const total = Object.values(incidentPerKelompok(i)).reduce((a, b) => a + b, 0);
    expect(total).toBe(850);
    const r = rekap([i]);
    expect(r.perKelompok).toEqual({ bangunan: 400, isi: 250, lainnya: 200 });
    expect(r.totalSebelum).toBe(2000);
    expect(r.asetDiselamatkan).toBe(600 + 50 + 200 + 300);
  });

  it("exports value before, the split and asset saved, without address, coordinates or free-text notes", () => {
    const csv = rekapCsv([inc({ komponen: [bangunan, isi] })]);
    const [header, row] = csv.trim().split(String.fromCharCode(13, 10));
    for (const col of ["nilai_sebelum_rp", "kerugian_bangunan_rp", "kerugian_isi_rp", "kerugian_lainnya_rp", "aset_diselamatkan_rp"]) expect(header).toContain(col);
    expect(header).not.toMatch(/alamat|lat|lng|koordinat|catatan|tidak_langsung/);
    const cells = Object.fromEntries(header.split(",").map((h, idx) => [h, row.split(",")[idx]]));
    expect(cells).toMatchObject({ nilai_sebelum_rp: "1200", kerugian_bangunan_rp: "400", kerugian_isi_rp: "150", kerugian_lainnya_rp: "0", aset_diselamatkan_rp: "650" });
    expect(row.split(",")).toHaveLength(header.split(",").length);
  });
});
