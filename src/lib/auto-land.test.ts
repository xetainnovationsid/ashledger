import { describe, expect, it } from "vitest";
import { emptyComponent } from "./calc/assess";
import { withAutoLand } from "./auto-land";

const base = { jenisObjek: "bangunan_perumahan", kecamatan: "Dukuh Pakis", kelurahan: "", komponen: [emptyComponent("b1", "bangunan")] };
const id = () => "new-id";

describe("withAutoLand", () => {
  it("adds an empty Lahan component when a building incident gets a known kelurahan", () => {
    const p = withAutoLand(base, { kelurahan: "Dukuh Kupang" }, id);
    expect(p.kelurahan).toBe("Dukuh Kupang");
    expect(p.komponen?.map((c) => c.kategori)).toEqual(["bangunan", "lahan"]);
    expect(p.komponen?.[1]).toMatchObject({ id: "new-id", keputusan: "ditaksir", items: [], luasM2: null });
  });

  it("works when the kecamatan and kelurahan are set in one change", () => {
    const p = withAutoLand({ ...base, kecamatan: "" }, { kecamatan: "Wiyung", kelurahan: "Jajar Tunggal" }, id);
    expect(p.komponen?.some((c) => c.kategori === "lahan")).toBe(true);
  });

  it("does nothing for a kelurahan that has no reference, or a blank one", () => {
    expect(withAutoLand(base, { kelurahan: "Tidak Ada" }, id)).toEqual({ kelurahan: "Tidak Ada" });
    expect(withAutoLand(base, { kelurahan: "" }, id)).toEqual({ kelurahan: "" });
  });

  it("does not add a second Lahan, and does not bring back a removed one on later edits", () => {
    const withLand = { ...base, komponen: [...base.komponen, emptyComponent("l1", "lahan")] };
    expect(withAutoLand(withLand, { kelurahan: "Dukuh Kupang" }, id).komponen).toBeUndefined();
    const known = { ...base, kelurahan: "Dukuh Kupang" }; // officer already removed Lahan
    expect(withAutoLand(known, { alamat: "Jl. Contoh" } as never, id)).toEqual({ alamat: "Jl. Contoh" });
    expect(withAutoLand(known, { kelurahan: "Dukuh Pakis" }, id).komponen).toBeUndefined();
  });

  it("does nothing for non-building objects", () => {
    expect(withAutoLand({ ...base, jenisObjek: "kendaraan_roda_4" }, { kelurahan: "Dukuh Kupang" }, id).komponen).toBeUndefined();
  });

  it("adds Lahan when the object type changes to a building and the location is already known", () => {
    const known = { ...base, jenisObjek: "kendaraan_roda_4", kelurahan: "Dukuh Kupang" };
    expect(withAutoLand(known, { jenisObjek: "bangunan_industri" }, id).komponen?.some((c) => c.kategori === "lahan")).toBe(true);
  });

  it("leaves non-building suggestions alone for alang-alang, which already suggests Lahan itself", () => {
    expect(withAutoLand({ ...base, jenisObjek: "bangunan_perumahan" }, { jenisObjek: "non_bangunan_alang_alang" }, id).komponen).toBeUndefined();
  });
});
