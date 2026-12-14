import { describe, expect, it } from "vitest";
import { PLACEHOLDER_REFERENCE as REF } from "../ref/placeholder";
import { bandOf } from "../calc/reference";
import {
  catatanTidakLangsungSchema, nilaiSebelumSchema, persenBpSchema, persenManualSchema, validateNilaiSebelum, validatePersenManual,
} from "./komponen";
import { validateKejadianStep } from "./kejadian";

const ringan = bandOf(REF, "ringan"); // 10% - 25%

describe("persenBpSchema", () => {
  it("accepts whole basis points from 0 to 10000", () => {
    expect(persenBpSchema.safeParse(0).success).toBe(true);
    expect(persenBpSchema.safeParse(10000).success).toBe(true);
    for (const bad of [-1, 10001, 12.5]) expect(persenBpSchema.safeParse(bad).success).toBe(false);
  });
});

describe("manual damage percentage", () => {
  it("is optional: null means use the band's default middle", () => {
    expect(persenManualSchema(ringan).safeParse(null).success).toBe(true);
    expect(validatePersenManual(ringan, null)).toBeNull();
  });

  it("must lie inside the chosen band, limits included", () => {
    expect(validatePersenManual(ringan, 1800)).toBeNull();
    expect(validatePersenManual(ringan, 1000)).toBeNull();
    expect(validatePersenManual(ringan, 2500)).toBeNull();
    expect(validatePersenManual(ringan, 999)).toMatch(/antara 10% dan 25%/);
    expect(validatePersenManual(ringan, 2501)).toMatch(/antara 10% dan 25%/);
  });

  it("explains a value outside 0-100% before it explains the band", () => {
    expect(validatePersenManual(ringan, -5)).toMatch(/negatif/);
    expect(validatePersenManual(ringan, 20000)).toMatch(/100%/);
  });

  it("follows each band's own limits", () => {
    expect(validatePersenManual(bandOf(REF, "hancur"), 9000)).toBeNull();
    expect(validatePersenManual(bandOf(REF, "terdampak"), 1200)).toMatch(/antara 0% dan 10%/);
    expect(validatePersenManual(bandOf(REF, "tidak_ada"), 0)).toBeNull();
    expect(validatePersenManual(bandOf(REF, "tidak_ada"), 100)).not.toBeNull();
  });
});

describe("value before the incident", () => {
  it("is whole rupiah, not negative, or null for the computed value", () => {
    expect(nilaiSebelumSchema.safeParse(null).success).toBe(true);
    expect(nilaiSebelumSchema.safeParse(0).success).toBe(true);
    expect(validateNilaiSebelum(150_000_000)).toBeNull();
    expect(validateNilaiSebelum(-1)).toMatch(/negatif/);
    expect(validateNilaiSebelum(1.5)).toMatch(/tanpa pecahan/);
  });
});

describe("indirect-loss note", () => {
  it("is free text with a length limit", () => {
    expect(catatanTidakLangsungSchema.safeParse("").success).toBe(true);
    expect(catatanTidakLangsungSchema.safeParse("Usaha berhenti dua minggu").success).toBe(true);
    expect(catatanTidakLangsungSchema.safeParse("x".repeat(2001)).success).toBe(false);
  });

  it("is part of the incident step and is validated there", () => {
    const base = {
      tanggal: "2026-11-01", jam: "19:30", lat: -7.25, lng: 112.75, alamat: "", kecamatan: "Gubeng", kelurahan: "Airlangga", jenisObjek: "bangunan_perumahan",
      penyebab: "listrik", luasTerdampakM2: 80, korbanLuka: 0, korbanMeninggal: 0, kolomTidakDiisi: {},
    };
    expect(validateKejadianStep({ ...base, catatanTidakLangsung: "Gangguan usaha" })).toEqual({});
    expect(validateKejadianStep({ ...base, catatanTidakLangsung: "x".repeat(2001) }).catatanTidakLangsung).toBeDefined();
    expect(validateKejadianStep(base).catatanTidakLangsung).toBeDefined(); // the field must exist (empty string is fine)
  });
});
