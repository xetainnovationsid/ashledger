import { describe, expect, it } from "vitest";
import { placeFromAddress } from "./geocode";

describe("placeFromAddress", () => {
  it("maps village to kelurahan and municipality to kecamatan, and keeps the street", () => {
    expect(placeFromAddress({ road: "Jalan Mayor Jenderal Sungkono", neighbourhood: "RW 04", village: "Dukuh Pakis", municipality: "Dukuh Pakis", city: "Surabaya" })).toEqual({
      alamat: "Jalan Mayor Jenderal Sungkono", kecamatan: "Dukuh Pakis", kelurahan: "Dukuh Pakis",
    });
    expect(placeFromAddress({ road: "Jalan Kanginan I", house_number: "12", village: "Ketabang", municipality: "Genteng" })).toEqual({
      alamat: "Jalan Kanginan I 12", kecamatan: "Genteng", kelurahan: "Ketabang",
    });
  });

  it("uses our spelling, including when the geocoder writes it differently", () => {
    const r = placeFromAddress({ village: "KETABANG", municipality: "Kecamatan Genteng" });
    expect(r).toMatchObject({ kecamatan: "Genteng", kelurahan: "Ketabang" });
    expect(placeFromAddress({ municipality: "Pabean Cantian", village: "Nyamplungan" }).kecamatan).toBe("Pabean Cantian");
    expect(placeFromAddress({ municipality: "Karang Pilang" }).kecamatan).toBe("Karangpilang");
  });

  it("infers the kecamatan from a kelurahan that belongs to exactly one kecamatan", () => {
    expect(placeFromAddress({ village: "Bangkingan" })).toMatchObject({ kecamatan: "Lakarsantri", kelurahan: "Bangkingan" });
  });

  it("leaves a name blank when it matches no known place, instead of guessing", () => {
    expect(placeFromAddress({ road: "Jalan Contoh", village: "Tidak Dikenal", municipality: "Tidak Dikenal" })).toEqual({
      alamat: "Jalan Contoh", kecamatan: "", kelurahan: "",
    });
    // A kelurahan of another kecamatan is not accepted for the recognised one.
    expect(placeFromAddress({ village: "Ketabang", municipality: "Wiyung" })).toMatchObject({ kecamatan: "Wiyung", kelurahan: "" });
  });

  it("copes with missing or odd input", () => {
    expect(placeFromAddress(null)).toEqual({ alamat: "", kecamatan: "", kelurahan: "" });
    expect(placeFromAddress({ village: 5 as never, road: null as never })).toEqual({ alamat: "", kecamatan: "", kelurahan: "" });
  });
});
