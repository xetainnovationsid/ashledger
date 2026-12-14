import { describe, expect, it } from "vitest";
import { emptyKejadian, type KejadianLocal } from "./db/local";
import { buildNotifications } from "./notifications";

const row = (over: Partial<KejadianLocal>): KejadianLocal => ({
  ...emptyKejadian("k1", { userId: "u-petugas", nama: "Budi" }),
  tanggal: "2026-12-14",
  kecamatan: "Gubeng",
  updatedAt: "2026-12-14T10:00:00.000Z",
  ...over,
});

describe("buildNotifications", () => {
  const sample: KejadianLocal[] = [
    row({ id: "sub", status: "diajukan", dibuatOleh: "u-petugas", updatedAt: "2026-12-14T10:00:00.000Z" }),
    row({ id: "val", status: "divalidasi", dibuatOleh: "u-petugas", updatedAt: "2026-12-14T11:00:00.000Z" }),
    row({
      id: "ret-own",
      status: "dikembalikan",
      dibuatOleh: "u-petugas",
      catatanPengembalian: "Foto kurang jelas",
      updatedAt: "2026-12-14T12:00:00.000Z",
    }),
    row({ id: "ret-other", status: "dikembalikan", dibuatOleh: "u-lain", updatedAt: "2026-12-14T13:00:00.000Z" }),
    row({ id: "draft", status: "draft", dibuatOleh: "u-petugas", updatedAt: "2026-12-14T14:00:00.000Z" }),
  ];

  it("shows only diajukan items to validator", () => {
    const res = buildNotifications(sample, "u-val", "validator");
    expect(res.map((n) => [n.id, n.kind])).toEqual([["sub", "perlu_validasi"]]);
  });

  it("shows only own divalidasi and dikembalikan items to petugas", () => {
    const res = buildNotifications(sample, "u-petugas", "petugas");
    expect(res.map((n) => [n.id, n.kind])).toEqual([
      ["ret-own", "dikembalikan"],
      ["val", "divalidasi"],
    ]);
    expect(res[0].catatan).toBe("Foto kurang jelas");
    expect(res[0].href).toContain("/kejadian/ubah");
  });

  it("shows both pending validation and validated/returned notifications to system_admin and pimpinan", () => {
    for (const role of ["system_admin", "pimpinan"] as const) {
      const res = buildNotifications(sample, "u-admin", role);
      expect(res.map((n) => [n.id, n.kind])).toEqual([
        ["ret-other", "dikembalikan"],
        ["ret-own", "dikembalikan"],
        ["val", "divalidasi"],
        ["sub", "perlu_validasi"],
      ]);
    }
  });
});
