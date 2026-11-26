import { BP, assertInt, divRound, formatRupiah, toCentiM2 } from "../money";
import type { DamageRangeBp, Range, RincianLine } from "./types";

export interface BuildingInput {
  /** Affected area in m² (up to 2 decimals). */
  luasM2: number;
  /** Unit price per m² from the active reference version, integer rupiah. */
  hargaPerM2: number;
  /** Damage ratio range (basis points) for the chosen damage level. */
  kerusakan: DamageRangeBp;
  /** Age depreciation factor (basis points) from the reference table. */
  depresiasiBp: number;
  /** True when the middle damage value is the officer's own percentage rather than the band's default. */
  kerusakanManual?: boolean;
}

function buildingValue(centiM2: number, harga: number, kerusakanBp: number, depBp: number): number {
  // area * price * damage * depreciation, one rounding at the very end.
  const num = BigInt(centiM2) * BigInt(harga) * BigInt(kerusakanBp) * BigInt(depBp);
  const den = 100n * BigInt(BP) * BigInt(BP);
  return Number(divRound(num, den));
}

const pct = (bp: number) => `${(bp / 100).toLocaleString("id-ID")}%`;

/** Value of the building before the incident: area x unit price x depreciation (no damage factor). */
export function buildingValueBefore(luasM2: number, hargaPerM2: number, depresiasiBp: number): number {
  assertInt(hargaPerM2, "hargaPerM2");
  assertInt(depresiasiBp, "depresiasiBp");
  if (depresiasiBp > BP) throw new RangeError("depresiasiBp must be <= 10000");
  return buildingValue(toCentiM2(luasM2), hargaPerM2, BP, depresiasiBp);
}

/** Building value = area x unit price x damage % x depreciation factor, as a range. */
export function calcBuilding(input: BuildingInput): { nilai: Range; rincian: RincianLine[] } {
  const { luasM2, hargaPerM2, kerusakan, depresiasiBp } = input;
  assertInt(hargaPerM2, "hargaPerM2");
  assertInt(depresiasiBp, "depresiasiBp");
  if (depresiasiBp > BP) throw new RangeError("depresiasiBp must be <= 10000");
  for (const k of [kerusakan.min, kerusakan.tengah, kerusakan.max]) {
    assertInt(k, "kerusakan");
    if (k > BP) throw new RangeError("kerusakan must be <= 10000");
  }
  if (!(kerusakan.min <= kerusakan.tengah && kerusakan.tengah <= kerusakan.max)) {
    throw new RangeError("kerusakan must satisfy min <= tengah <= max");
  }
  const c = toCentiM2(luasM2);
  const nilai: Range = {
    min: buildingValue(c, hargaPerM2, kerusakan.min, depresiasiBp),
    tengah: buildingValue(c, hargaPerM2, kerusakan.tengah, depresiasiBp),
    max: buildingValue(c, hargaPerM2, kerusakan.max, depresiasiBp),
  };
  const rumus =
    `${luasM2} m² × ${formatRupiah(hargaPerM2)}/m² × kerusakan ` +
    `${pct(kerusakan.min)} / ${pct(kerusakan.tengah)}${input.kerusakanManual ? " (manual)" : ""} / ${pct(kerusakan.max)} × depresiasi ${pct(depresiasiBp)}`;
  return { nilai, rincian: [{ label: "Bangunan", rumus, nilai }] };
}
