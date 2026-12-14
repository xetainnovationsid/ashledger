import { assertInt, divRound, formatRupiah, toCentiM2 } from "../money";
import type { Range, RincianLine } from "./types";

/**
 * Land price reference for one kelurahan (rupiah per m², integer). Comes from a reference version, so it is editable by
 * an admin, versioned and flagged "perlu divalidasi DPKP". The NJOP figures describe the spread of NJOP bumi over the
 * blocks of the kelurahan; they are not a market price. The optional market range is entered by an admin with its source.
 */
export interface LandPrice {
  kecamatan: string;
  kelurahan: string;
  njopP25: number;
  njopMedian: number;
  njopP75: number;
  /** Optional market asking-price range (admin-entered). When present it can only widen the upper bound. */
  pasarMin?: number | null;
  pasarMax?: number | null;
}

/** Market asking-price summary of a kecamatan (10th to 90th percentile of cleaned listings), integer rupiah per m². */
export interface MarketPrice {
  kecamatan: string;
  p10: number;
  median: number;
  p90: number;
  jumlahSampel: number;
}

export interface LandInput {
  /** Land area in m² (up to 2 decimals). */
  luasM2: number;
  price: LandPrice;
  /** Market summary of the kecamatan; used only when the kelurahan has no market maximum of its own. */
  pasarKecamatan?: MarketPrice | null;
}

function value(centiM2: number, perM2: number): number {
  return Number(divRound(BigInt(centiM2) * BigInt(perM2), 100n));
}

/**
 * Land value as a range: area × price per m².
 * min = NJOP 25th percentile, tengah = NJOP median, max = the higher of NJOP 75th percentile and the market maximum.
 * The market maximum is the kelurahan's own (admin-entered) one, else the 90th percentile of its kecamatan. It can only
 * raise the upper bound; the lower bound and the middle always stay NJOP.
 * The percentiles are over the blocks of the kelurahan (not weighted by area), so the officer should record why a
 * different figure fits the plot better; this function only gives the reference range.
 */
export function calcLand(input: LandInput): { nilai: Range; rincian: RincianLine[] } {
  const { luasM2, price } = input;
  const pasarKel = price.pasarMax ?? null;
  const pasarMax = pasarKel ?? input.pasarKecamatan?.p90 ?? 0;
  const maxPerM2 = Math.max(price.njopP75, pasarMax);
  if (input.pasarKecamatan) assertInt(input.pasarKecamatan.p90, "pasarKecamatan.p90");
  for (const [name, v] of [["njopP25", price.njopP25], ["njopMedian", price.njopMedian], ["njopP75", price.njopP75], ["maxPerM2", maxPerM2]] as const) {
    assertInt(v, name);
  }
  if (!(price.njopP25 <= price.njopMedian && price.njopMedian <= price.njopP75)) {
    throw new RangeError("land price must satisfy p25 <= median <= p75");
  }
  const c = toCentiM2(luasM2);
  const nilai: Range = {
    min: value(c, price.njopP25),
    tengah: value(c, price.njopMedian),
    max: value(c, maxPerM2),
  };
  const raised = maxPerM2 > price.njopP75;
  const batasAtas = !raised ? "" : pasarKel !== null ? "; batas atas mengikuti harga pasar kelurahan" : "; batas atas mengikuti harga pasar kecamatan (P90)";
  const rumus =
    `${luasM2} m² × ${formatRupiah(price.njopP25)} / ${formatRupiah(price.njopMedian)} / ${formatRupiah(maxPerM2)} per m² ` +
    `(NJOP ${price.kelurahan}, ${price.kecamatan}${batasAtas})`;
  return { nilai, rincian: [{ label: "Lahan", rumus, nilai }] };
}
