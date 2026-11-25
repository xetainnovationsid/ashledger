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
