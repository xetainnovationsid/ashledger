import { describe, expect, it } from "vitest";
import { calcLand, type LandPrice } from "./land";

const dukuhKupang: LandPrice = {
  kecamatan: "DUKUH PAKIS", kelurahan: "DUKUH KUPANG",
  njopP25: 3_100_000, njopMedian: 3_100_000, njopP75: 5_625_000,
};

describe("calcLand", () => {
  it("returns a range from area × NJOP percentiles", () => {
    const { nilai, rincian } = calcLand({ luasM2: 100, price: dukuhKupang });
    expect(nilai).toEqual({ min: 310_000_000, tengah: 310_000_000, max: 562_500_000 });
    expect(rincian).toHaveLength(1);
    expect(rincian[0].rumus).toContain("DUKUH KUPANG");
  });

  it("handles fractional areas with one rounding at the end", () => {
    const { nilai } = calcLand({ luasM2: 12.34, price: { ...dukuhKupang, njopP25: 1_001, njopMedian: 1_001, njopP75: 1_001 } });
    expect(nilai.min).toBe(12_352); // 12.34 × 1001 = 12352.34, rounded half up
  });

  it("lets a market maximum widen only the upper bound", () => {
    const { nilai, rincian } = calcLand({ luasM2: 100, price: { ...dukuhKupang, pasarMin: 6_000_000, pasarMax: 12_000_000 } });
    expect(nilai.min).toBe(310_000_000);
    expect(nilai.max).toBe(1_200_000_000);
    expect(rincian[0].rumus).toContain("harga pasar");
  });

  it("ignores a market maximum below the NJOP upper percentile", () => {
    const { nilai } = calcLand({ luasM2: 100, price: { ...dukuhKupang, pasarMax: 1_000_000 } });
    expect(nilai.max).toBe(562_500_000);
  });

  it("rejects non-integer or unordered prices and negative areas", () => {
    expect(() => calcLand({ luasM2: 10, price: { ...dukuhKupang, njopMedian: 1.5 } })).toThrow(RangeError);
    expect(() => calcLand({ luasM2: 10, price: { ...dukuhKupang, njopP25: 9_000_000 } })).toThrow(RangeError);
    expect(() => calcLand({ luasM2: -1, price: dukuhKupang })).toThrow(RangeError);
  });

  it("keeps min <= tengah <= max", () => {
    const { nilai } = calcLand({ luasM2: 250.5, price: dukuhKupang });
    expect(nilai.min).toBeLessThanOrEqual(nilai.tengah);
    expect(nilai.tengah).toBeLessThanOrEqual(nilai.max);
  });
});
