/**
 * Lookup over the bundled land price reference: which kelurahan a kecamatan has, and the NJOP / market prices of a
 * location as inputs for calcLand. Pure; the data is in ref/harga-tanah-data.ts (generated from data/referensi).
 */
import { calcLand, type LandPrice, type MarketPrice } from "./calc/land";
import type { Range, RincianLine } from "./calc/types";
import { HARGA_TANAH_VERSI, NJOP_ROWS, NJOP_SUMBER, PASAR_ROWS, PASAR_SUMBER, PASAR_TANGGAL } from "./ref/harga-tanah-data";

/** Same place, different spelling between the app's kecamatan list and the NJOP regulation. */
const ALIAS: Record<string, string> = { pabeancantian: "pabeancantikan" };

/** Letters only, lowercase: "Karang Pilang", "KARANGPILANG" and "karang-pilang" all match. */
export function placeKey(s: string): string {
  const k = s.toLowerCase().replace(/[^a-z0-9]/g, "");
  return ALIAS[k] ?? k;
}

/** "ALUN-ALUN CONTONG" -> "Alun-Alun Contong". */
export function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

export const LAND_REFERENCE_LABEL = HARGA_TANAH_VERSI.label;

/** Kelurahan of a kecamatan, in display form and alphabetical order. Empty for an unknown kecamatan. */
export function kelurahanOf(kecamatan: string): string[] {
  const key = placeKey(kecamatan);
  if (!key) return [];
  return NJOP_ROWS.filter((r) => placeKey(r[0]) === key).map((r) => titleCase(r[1])).sort((a, b) => a.localeCompare(b, "id"));
}

export function findLandPrice(kecamatan: string, kelurahan: string): LandPrice | null {
  const kec = placeKey(kecamatan);
  const kel = placeKey(kelurahan);
  if (!kec || !kel) return null;
  const r = NJOP_ROWS.find((x) => placeKey(x[0]) === kec && placeKey(x[1]) === kel);
  if (!r) return null;
  return { kecamatan: r[0], kelurahan: r[1], njopP25: r[4], njopMedian: r[5], njopP75: r[6] };
}

export function findMarket(kecamatan: string): MarketPrice | null {
  const kec = placeKey(kecamatan);
  if (!kec) return null;
  const r = PASAR_ROWS.find((x) => placeKey(x[0]) === kec);
  return r ? { kecamatan: r[0], jumlahSampel: r[1], p10: r[2], median: r[3], p90: r[4] } : null;
}

export interface LandQuote {
  price: LandPrice;
  market: MarketPrice | null;
  /** Value range of `luasM2` of land; null while the area is unknown. */
  nilai: Range | null;
  rincian: RincianLine[];
  /** Where the numbers come from, for display next to them. */
  sumber: { njop: string; pasar: string | null; pasarTanggal: string | null; versi: string; status: string };
}

/** Reference prices of a location, and the value range of `luasM2` when the area is known. Null if the location is unknown. */
export function quoteLand(kecamatan: string, kelurahan: string, luasM2: number | null): LandQuote | null {
  const price = findLandPrice(kecamatan, kelurahan);
  if (!price) return null;
  const market = findMarket(kecamatan);
  const calc = luasM2 !== null && luasM2 > 0 ? calcLand({ luasM2, price, pasarKecamatan: market }) : null;
  return {
    price, market, nilai: calc?.nilai ?? null, rincian: calc?.rincian ?? [],
    sumber: {
      njop: NJOP_SUMBER, pasar: market ? PASAR_SUMBER : null, pasarTanggal: market ? PASAR_TANGGAL : null,
      versi: HARGA_TANAH_VERSI.label,
      status: HARGA_TANAH_VERSI.status === "tervalidasi" ? "tervalidasi DPKP" : "perlu divalidasi DPKP",
    },
  };
}
