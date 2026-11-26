import { describe, expect, it } from "vitest";
import { rekap } from "./calc/dashboard";
import { PLACEHOLDER_REFERENCE as REF } from "./ref/placeholder";
import { buildDemoIncidents } from "./demo-seed";
import { closureOf } from "./db/workflow";
import { toFacts } from "./facts";

const NOW = "2026-11-01T00:00:00.000Z";

describe("demo seed", () => {
  const data = buildDemoIncidents(REF, NOW);

  it("builds ten clearly flagged dummy incidents with unique ids", () => {
    expect(data).toHaveLength(10);
    expect(data.every((k) => k.isDummy)).toBe(true);
    expect(new Set(data.map((k) => k.id)).size).toBe(10);
    const compIds = data.flatMap((k) => k.komponen.map((c) => c.id));
    expect(new Set(compIds).size).toBe(compIds.length);
    for (const id of [...data.map((k) => k.id), ...compIds]) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it("covers a variety of object types, statuses and edge cases", () => {
    expect(new Set(data.map((k) => k.jenisObjek)).size).toBeGreaterThanOrEqual(7);
    expect(new Set(data.map((k) => k.status))).toEqual(new Set(["ditutup", "divalidasi", "diajukan", "dikembalikan", "draft"]));
    expect(data.some((k) => k.taksirCepat)).toBe(true);
    expect(data.some((k) => k.pendataanBerlanjut)).toBe(true);
    expect(data.some((k) => k.komponen.some((c) => c.keputusan === "tidak_ditaksir"))).toBe(true);
    expect(data.some((k) => k.jam === null && k.kolomTidakDiisi.jam)).toBe(true);
  });

  it("derives every value from the calc modules and the reference version", () => {
    for (const k of data.filter((x) => x.status !== "draft")) {
      expect(k.snapshot?.refVersiId).toBe(REF.versi.id);
      expect(k.snapshot?.komponen.length).toBe(k.komponen.length);
    }
    const first = data[0];
    const b = first.snapshot!.komponen[0];
    expect(b.nilaiAwal).toBe(Math.round((72 * 2_000_000 * 6500 * 7000) / (10000 * 10000))); // 72 m2, sederhana, umur 18, berat
  });

  it("closed records satisfy the closing rules; others are not closed", () => {
    for (const k of data.filter((x) => x.status === "ditutup")) {
      expect(closureOf(k, REF, true).masalah).toEqual([]);
      expect(k.ditutupPada).not.toBeNull();
    }
    expect(data.filter((x) => x.status === "ditutup")).toHaveLength(4);
  });

  it("revised values carry a reason and a validator", () => {
    const k = data[0];
    const c = k.komponen[0];
    expect(c.nilaiFinal).toBeLessThan(k.snapshot!.komponen[0].nilaiAwal!);
    expect(c.alasanRevisi).not.toBe("");
    expect(c.validatorId).toBe("demo-validator");
  });

  it("feeds the dashboard without drafts", () => {
    const r = rekap(data.map(toFacts));
    expect(r.jumlahKejadian).toBe(9);
    expect(r.totalFinal).toBeGreaterThan(0);
    expect(r.perBulan.length).toBeGreaterThan(5);
  });
});

describe("demo seed: bands, manual values and notes", () => {
  const data = buildDemoIncidents(REF, NOW);
  const items = data.flatMap((k) => k.komponen.flatMap((c) => c.items));
  const levels = new Set([...data.flatMap((k) => k.komponen.map((c) => c.tingkat)), ...items.map((i) => i.tingkat)]);

  it("uses the damage bands (none of the old levels) and covers every band", () => {
    for (const t of ["tidak_ada", "terdampak", "ringan", "berat", "hancur"]) expect(levels.has(t as never)).toBe(true);
    expect(levels.has("sedang" as never)).toBe(false);
    expect(levels.has("hangus_total" as never)).toBe(false);
  });

  it("includes officers' own percentages, all of them inside their band", () => {
    const manual = [...data.flatMap((k) => k.komponen), ...items].filter((x) => x.persenManualBp !== null);
    expect(manual.length).toBeGreaterThanOrEqual(3);
    for (const x of manual) {
      const band = REF.kerusakan.find((b) => b.tingkat === x.tingkat)!;
      expect(x.persenManualBp!).toBeGreaterThanOrEqual(band.min);
      expect(x.persenManualBp!).toBeLessThanOrEqual(band.max);
    }
  });

  it("has a value before the incident taken from a document, and it is used instead of the computed figure", () => {
    const k = data[3];
    expect(k.komponen[0].nilaiSebelumManual).toBe(135_000_000);
    expect(k.snapshot!.komponen[0]).toMatchObject({ nilaiSebelum: 135_000_000, nilaiSebelumManual: true });
  });

  it("freezes value before for every assessed component of a submitted incident", () => {
    for (const k of data.filter((x) => x.status !== "draft")) {
      for (const s of k.snapshot!.komponen.filter((c) => c.keputusan === "ditaksir")) expect(s.nilaiSebelum).toBeGreaterThan(0);
    }
  });

  it("notes an indirect loss on one incident and no longer types in asset saved", () => {
    expect(data.filter((k) => k.catatanTidakLangsung.trim() !== "")).toHaveLength(1);
    expect(data.every((k) => k.nilaiAsetDiselamatkan === null)).toBe(true);
  });

  it("derives asset saved and the building/contents split in the recap", () => {
    const r = rekap(data.map(toFacts));
    expect(r.totalSebelum).toBeGreaterThan(r.totalFinal);
    expect(r.asetDiselamatkan).toBeGreaterThan(0);
    expect(r.perKelompok.bangunan).toBeGreaterThan(0);
    expect(r.perKelompok.isi).toBeGreaterThan(0);
    expect(r.perKelompok.lainnya).toBeGreaterThan(0);
  });
});
