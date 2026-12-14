import { describe, expect, it } from "vitest";
import { fieldWajibBelumLengkap, validateKejadianStep } from "./kejadian";

const valid = {
  tanggal: "2026-11-01", jam: "19:30", lat: -7.25, lng: 112.75, alamat: "Jl. Contoh", kecamatan: "Gubeng", kelurahan: "Airlangga",
  jenisObjek: "bangunan_perumahan", penyebab: "listrik", luasTerdampakM2: 80, korbanLuka: 0, korbanMeninggal: 0,
  kolomTidakDiisi: {}, catatanTidakLangsung: "",
};

describe("kejadian step schema", () => {
  it("accepts a complete step", () => expect(validateKejadianStep(valid)).toEqual({}));

  it("requires the kecamatan and kelurahan, since the place and its land price depend on them", () => {
    expect(validateKejadianStep({ ...valid, kecamatan: "", kelurahan: "" })).toEqual({ kecamatan: "Pilih kecamatan.", kelurahan: "Pilih kelurahan." });
    expect(validateKejadianStep({ ...valid, kelurahan: "   " }).kelurahan).toBe("Pilih kelurahan.");
  });

  it("accepts blank required fields while drafting", () => {
    expect(validateKejadianStep({ ...valid, jam: null, lat: null, lng: null, penyebab: null, luasTerdampakM2: null })).toEqual({});
  });

  it("rejects invalid values with calm messages", () => {
    const e = validateKejadianStep({ ...valid, tanggal: "", lat: 120, korbanLuka: -1, jenisObjek: "x", jam: "7pm" });
    expect(Object.keys(e).sort()).toEqual(["jam", "jenisObjek", "korbanLuka", "lat", "tanggal"]);
    expect(e.lat).toContain("-90");
  });

  it("rejects fractional casualty counts and negative area", () => {
    expect(validateKejadianStep({ ...valid, korbanMeninggal: 1.5 }).korbanMeninggal).toBeDefined();
    expect(validateKejadianStep({ ...valid, luasTerdampakM2: -5 }).luasTerdampakM2).toBeDefined();
  });
});

describe("fieldWajibBelumLengkap", () => {
  it("lists blank fields without a recorded reason", () => {
    const k = { jam: null, lat: null, lng: -1, luasTerdampakM2: null, penyebab: null, kolomTidakDiisi: { lat: "Tanpa GPS", penyebab: "  " } };
    expect(fieldWajibBelumLengkap(k as never)).toEqual(["jam", "luasTerdampakM2", "penyebab"]);
  });
});
