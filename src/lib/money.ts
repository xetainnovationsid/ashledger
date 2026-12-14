/**
 * Money helpers. All rupiah amounts are integers; ratios are basis points (10000 = 100%).
 * Multiplication goes through BigInt so large products never lose precision.
 */

export const BP = 10000;

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

/** The single place where rupiah is formatted for display. */
export function formatRupiah(value: number): string {
  return rupiahFormatter.format(value).replace(/ /g, " ");
}

/** Divide with round-half-up for non-negative BigInt values. */
export function divRound(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (denominator * 2n);
}

/** value * bp / 10000, rounded half up. */
export function mulBp(value: number, bp: number): number {
  assertInt(value, "value");
  assertInt(bp, "bp");
  return Number(divRound(BigInt(value) * BigInt(bp), BigInt(BP)));
}

export function assertInt(n: number, name: string): void {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer, got ${n}`);
  }
}

/** Convert square metres (up to 2 decimals) to integer hundredths of a m². */
export function toCentiM2(m2: number): number {
  if (!Number.isFinite(m2) || m2 < 0) throw new RangeError(`area must be >= 0, got ${m2}`);
  return Math.round(m2 * 100);
}

/**
 * Largest single rupiah amount the forms accept (Rp 100 miliar). A typing guard against slipped digits, not a statement
 * about any real loss: for scale, the whole city's monthly estimate in the baseline data never passes Rp 6,5 miliar.
 * Perlu divalidasi DPKP; raise it here if a real case needs more.
 */
export const MAX_RUPIAH_ENTRY = 100_000_000_000;

/** Short form for chart axes and tiles: "Rp 1,2 miliar", "Rp 340 juta". Display only; calculations use integers. */
export function formatRupiahRingkas(value: number): string {
  const abs = Math.abs(value);
  const fmt = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
  if (abs >= 1_000_000_000_000) return `Rp ${fmt(value / 1_000_000_000_000)} triliun`;
  if (abs >= 1_000_000_000) return `Rp ${fmt(value / 1_000_000_000)} miliar`;
  if (abs >= 1_000_000) return `Rp ${fmt(value / 1_000_000)} juta`;
  return formatRupiah(value);
}
