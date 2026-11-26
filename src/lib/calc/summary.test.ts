import { describe, expect, it } from "vitest";
import { PLACEHOLDER_REFERENCE as REF } from "../ref/placeholder";
import { assessIncident, emptyComponent, type ComponentDraft, type ItemDraft } from "./assess";
import { groupOf, KELOMPOK_ORDER, selamatOf, summarize } from "./summary";

const item = (over: Partial<ItemDraft> = {}): ItemDraft => ({
  id: "i1", nama: "Lemari", jumlah: 2, nilaiPasarSatuan: 1_500_000, tingkat: "berat", persenManualBp: null, terverifikasi: true, ...over,
});
const bangunan = (over: Partial<ComponentDraft> = {}): ComponentDraft => ({
  ...emptyComponent("b1", "bangunan"),
  luasM2: 100, kelasBangunan: "Hunian sederhana", umurTahun: 10, tingkat: "berat", basis: "verifikasi_lapangan", ...over,
});
const isi = (kategori: "isi_bangunan" | "mesin" | "stok" | "kendaraan", id: string, over: Partial<ComponentDraft> = {}): ComponentDraft => ({
  ...emptyComponent(id, kategori), items: [item({ id: `${id}-i` })], basis: "dokumen_pemilik", ...over,
});
const summary = (cs: ComponentDraft[]) => summarize(cs, assessIncident("bangunan_perumahan", cs, REF).perKomponen);

describe("groupOf", () => {
  it("puts building apart from contents (isi, mesin, stok) and everything else", () => {
    expect(groupOf("bangunan")).toBe("bangunan");
    for (const k of ["isi_bangunan", "mesin", "stok"] as const) expect(groupOf(k)).toBe("isi");
    for (const k of ["kendaraan", "lahan", "sampah", "lainnya"] as const) expect(groupOf(k)).toBe("lainnya");
  });
});

describe("selamatOf", () => {
  const loss = { min: 40, tengah: 60, max: 80 };
  it("is value before minus loss; the largest loss leaves the least saved", () => {
    expect(selamatOf(100, loss)).toEqual({ min: 20, tengah: 40, max: 60 });
  });
  it("never goes below zero", () => {
    expect(selamatOf(50, loss)).toEqual({ min: 0, tengah: 0, max: 10 });
  });
  it("is one figure when a validated final value exists", () => {
    expect(selamatOf(100, loss, 70)).toEqual({ min: 30, tengah: 30, max: 30 });
    expect(selamatOf(100, loss, 0)).toEqual({ min: 100, tengah: 100, max: 100 });
  });
});

describe("summarize", () => {
  const cs = [bangunan(), isi("isi_bangunan", "ib"), isi("stok", "st"), isi("kendaraan", "kd")];

  it("separates building and contents with a subtotal each, then a total", () => {
    const r = summary(cs);
    expect(r.kelompok.map((g) => g.kunci)).toEqual(["bangunan", "isi", "lainnya"]);
    const [b, c, o] = r.kelompok;
    expect(b.kerugian.tengah).toBe(63_750_000);
    // two content components: each 2 x 1.500.000 x (25% / 37,5% / 50%)
    expect(c.komponen).toHaveLength(2);
    expect(c.kerugian).toEqual({ min: 1_500_000, tengah: 2_250_000, max: 3_000_000 });
    expect(c.sebelum).toBe(6_000_000);
    expect(o.komponen).toHaveLength(1);
  });

  it("makes the total the sum of the subtotals, for loss, value before and asset saved", () => {
    const r = summary(cs);
    const sum = (pick: (g: (typeof r.kelompok)[number]) => number) => r.kelompok.reduce((s, g) => s + pick(g), 0);
    expect(r.total.kerugian.min).toBe(sum((g) => g.kerugian.min));
    expect(r.total.kerugian.tengah).toBe(sum((g) => g.kerugian.tengah));
    expect(r.total.kerugian.max).toBe(sum((g) => g.kerugian.max));
    expect(r.total.sebelum).toBe(sum((g) => g.sebelum));
    expect(r.total.selamat.tengah).toBe(sum((g) => g.selamat.tengah));
    expect(r.total.jumlahDitaksir).toBe(4);
  });

  it("derives asset saved per component from value before and loss", () => {
    const r = summary([bangunan()]);
    // value before 170 juta; loss 42,5 / 63,75 / 85 juta
    expect(r.total.sebelum).toBe(170_000_000);
    expect(r.total.selamat).toEqual({ min: 85_000_000, tengah: 106_250_000, max: 127_500_000 });
  });

  it("uses a manual value before and flags it", () => {
    const r = summary([bangunan({ nilaiSebelumManual: 200_000_000 })]);
    expect(r.total.sebelum).toBe(200_000_000);
    expect(r.kelompok[0].komponen[0].sebelumManual).toBe(true);
  });

  it("uses the validated final value for asset saved and reports the final total only when all are final", () => {
    const r = summary([bangunan({ nilaiFinal: 60_000_000 }), isi("isi_bangunan", "ib")]);
    expect(r.kelompok[0].final).toBe(60_000_000);
    expect(r.kelompok[0].selamat.tengah).toBe(110_000_000); // 170 juta - 60 juta
    expect(r.kelompok[1].final).toBeNull();
    expect(r.total.final).toBeNull();
    const all = summary([bangunan({ nilaiFinal: 60_000_000 }), isi("isi_bangunan", "ib", { nilaiFinal: 2_000_000 })]);
    expect(all.total.final).toBe(62_000_000);
  });

  it("lists unassessed components with their reasons and leaves them out of every figure", () => {
    const lahan = { ...emptyComponent("l1", "lahan"), keputusan: "tidak_ditaksir" as const, alasanTidakDitaksir: " Tanpa nilai tercatat " };
    const r = summary([bangunan(), lahan]);
    expect(r.tidakDitaksir).toEqual([{ id: "l1", kategori: "lahan", alasan: "Tanpa nilai tercatat" }]);
    expect(r.total.jumlahDitaksir).toBe(1);
    expect(r.total.kerugian.tengah).toBe(63_750_000);
    expect(r.kelompok.find((g) => g.kunci === "lainnya")?.jumlahDitaksir).toBe(0);
  });

  it("returns only groups that have components and handles no components", () => {
    expect(summary([bangunan()]).kelompok.map((g) => g.kunci)).toEqual(["bangunan"]);
    const empty = summary([]);
    expect(empty.kelompok).toEqual([]);
    expect(empty.total.kerugian).toEqual({ min: 0, tengah: 0, max: 0 });
    expect(KELOMPOK_ORDER).toEqual(["bangunan", "isi", "lainnya"]);
  });

  it("treats 'no damage' as a real zero loss with everything saved", () => {
    const r = summary([bangunan({ tingkat: "tidak_ada" })]);
    expect(r.total.kerugian).toEqual({ min: 0, tengah: 0, max: 0 });
    expect(r.total.selamat.tengah).toBe(170_000_000);
    expect(r.total.jumlahDitaksir).toBe(1);
  });

  it("does not include indirect losses anywhere: the figures depend only on assessed components", () => {
    // The indirect-loss note lives on the incident, not on a component; summarize() has no input for it.
    const a = summary([bangunan()]);
    const b = summary([bangunan()]);
    expect(b).toEqual(a);
    expect(Object.keys(a.total)).toEqual(["kerugian", "sebelum", "selamat", "final", "jumlahDitaksir"]);
  });
});
