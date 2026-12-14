import { describe, expect, it } from "vitest";
import { divRound, formatRupiah, formatRupiahRingkas, mulBp, toCentiM2 } from "./money";

describe("money", () => {
  it("formats rupiah without decimals", () => {
    expect(formatRupiah(2482500000)).toBe("Rp 2.482.500.000");
    expect(formatRupiah(0)).toBe("Rp 0");
  });

  it("rounds half up", () => {
    expect(divRound(5n, 2n)).toBe(3n);
    expect(divRound(4n, 3n)).toBe(1n);
  });

  it("multiplies by basis points exactly, even for very large values", () => {
    expect(mulBp(1_000_000, 2500)).toBe(250_000);
    expect(mulBp(9_007_199_254_740, 3333)).toBe(Number((9_007_199_254_740n * 3333n * 2n + 10000n) / 20000n));
  });

  it("rejects negative or fractional money", () => {
    expect(() => mulBp(-1, 100)).toThrow(RangeError);
    expect(() => mulBp(1.5, 100)).toThrow(RangeError);
  });

  it("converts m2 to hundredths", () => {
    expect(toCentiM2(12.345)).toBe(1235);
    expect(() => toCentiM2(-1)).toThrow(RangeError);
  });

  it("abbreviates large amounts for charts", () => {
    expect(formatRupiahRingkas(38_858_000_000)).toBe("Rp 38,9 miliar");
    expect(formatRupiahRingkas(340_000_000)).toBe("Rp 340 juta");
    expect(formatRupiahRingkas(950_000)).toBe("Rp 950.000");
    expect(formatRupiahRingkas(847_604_356_646_438)).toBe("Rp 847,6 triliun");
  });
});
