import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KECAMATAN } from "./kecamatan";
import { findLandPrice, findMarket, kelurahanOf, placeKey, quoteLand, titleCase } from "./land-reference";
import { NJOP_ROWS, PASAR_ROWS } from "./ref/harga-tanah-data";

const csvRows = (f: string) => readFileSync(new URL(`../../data/referensi/${f}`, import.meta.url), "utf8").split(/\r?\n/).filter(Boolean).slice(1);

describe("bundled land price data", () => {
  it("has exactly the rows of the CSV files it is generated from", () => {
    const njop = csvRows("njop-tanah-surabaya-2024.csv");
    expect(NJOP_ROWS).toHaveLength(njop.length);
    const first = njop[0].split(",");
    expect(NJOP_ROWS[0].slice(0, 2)).toEqual([first[0], first[1]]);
    expect(NJOP_ROWS[0][5]).toBe(Number(first[5]));
    expect(PASAR_ROWS).toHaveLength(csvRows("harga-pasar-tanah-kecamatan-2026-12.csv").length);
  });

  it("keeps every price ordered and flags nothing as an integer problem", () => {
    for (const [, , , min, p25, med, p75, max] of NJOP_ROWS) {
      expect([min, p25, med, p75, max].every(Number.isInteger)).toBe(true);
      expect(min <= p25 && p25 <= med && med <= p75 && p75 <= max).toBe(true);
    }
    for (const [, n, p10, med, p90] of PASAR_ROWS) expect(n > 0 && p10 <= med && med <= p90).toBe(true);
  });
});

describe("matching places", () => {
  it("ignores case, spaces and punctuation", () => {
    expect(placeKey("Karang Pilang")).toBe(placeKey("KARANGPILANG"));
    expect(placeKey("Alun-Alun Contong")).toBe(placeKey("ALUN ALUN CONTONG"));
  });

  it("title-cases names", () => {
    expect(titleCase("ALUN-ALUN CONTONG")).toBe("Alun-Alun Contong");
    expect(titleCase("DUKUH KUPANG")).toBe("Dukuh Kupang");
  });

  it("resolves every kecamatan of the app's list to NJOP and market data", () => {
    for (const c of KECAMATAN) {
      expect(kelurahanOf(c).length, c).toBeGreaterThan(0);
      expect(findMarket(c), c).not.toBeNull();
    }
  });

  it("covers all 153 kelurahan across the 31 kecamatan", () => {
    expect(KECAMATAN.reduce((n, c) => n + kelurahanOf(c).length, 0)).toBe(153);
  });

  it("returns nothing for an unknown or blank place", () => {
    expect(kelurahanOf("Atlantis")).toEqual([]);
    expect(kelurahanOf("")).toEqual([]);
    expect(findLandPrice("Dukuh Pakis", "Tidak Ada")).toBeNull();
    expect(findMarket("")).toBeNull();
  });
});

describe("quoteLand", () => {
  it("finds Dukuh Kupang and builds a range from its NJOP and the kecamatan market", () => {
    const q = quoteLand("Dukuh Pakis", "Dukuh Kupang", 100)!;
    expect(q.price.njopMedian).toBe(3_100_000);
    expect(q.market?.p90).toBeGreaterThan(q.price.njopP75);
    expect(q.nilai!.min).toBe(310_000_000);
    expect(q.nilai!.max).toBe(q.market!.p90 * 100);
    expect(q.sumber.status).toBe("perlu divalidasi DPKP");
    expect(q.rincian[0].rumus).toContain("kecamatan");
  });

  it("gives prices without a range while the area is unknown", () => {
    const q = quoteLand("Dukuh Pakis", "Dukuh Kupang", null)!;
    expect(q.nilai).toBeNull();
    expect(q.rincian).toEqual([]);
    expect(quoteLand("Dukuh Pakis", "Dukuh Kupang", 0)!.nilai).toBeNull();
  });

  it("is null for a location with no reference", () => {
    expect(quoteLand("Dukuh Pakis", "", 50)).toBeNull();
  });
});
