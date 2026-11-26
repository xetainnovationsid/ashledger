import { BP, assertInt, divRound, formatRupiah } from "../money";
import type { DamageRangeBp, Range, RincianLine } from "./types";

export interface ContentItem {
  nama: string;
  /** Number of units, integer >= 0. */
  jumlah: number;
  /** Market value per unit, integer rupiah. */
  nilaiPasarSatuan: number;
  /** Damage ratio range; use equal min/tengah/max for a single known percentage. */
  kerusakan: DamageRangeBp;
  /** True when the middle value is the officer's own percentage rather than the band's default. */
  manual?: boolean;
}

/** Value of the items before the incident: sum of count x market value (no damage factor). */
export function contentsValueBefore(items: Pick<ContentItem, "jumlah" | "nilaiPasarSatuan">[]): number {
  return items.reduce((sum, it) => {
    assertInt(it.jumlah, "jumlah");
    assertInt(it.nilaiPasarSatuan, "nilaiPasarSatuan");
    return sum + it.jumlah * it.nilaiPasarSatuan;
  }, 0);
}

function itemValue(jumlah: number, nilai: number, bp: number): number {
  return Number(divRound(BigInt(jumlah) * BigInt(nilai) * BigInt(bp), BigInt(BP)));
}

/** Contents (goods, vehicles, machinery, stock): sum of items x market value x damage %, as a range. */
export function calcContents(items: ContentItem[]): { nilai: Range; rincian: RincianLine[] } {
  const total: Range = { min: 0, tengah: 0, max: 0 };
  const rincian: RincianLine[] = [];
  for (const it of items) {
    assertInt(it.jumlah, "jumlah");
    assertInt(it.nilaiPasarSatuan, "nilaiPasarSatuan");
    const { min, tengah, max } = it.kerusakan;
    for (const k of [min, tengah, max]) {
      assertInt(k, "kerusakan");
      if (k > BP) throw new RangeError("kerusakan must be <= 10000");
    }
    if (!(min <= tengah && tengah <= max)) throw new RangeError("kerusakan must satisfy min <= tengah <= max");

    const nilai: Range = {
      min: itemValue(it.jumlah, it.nilaiPasarSatuan, min),
      tengah: itemValue(it.jumlah, it.nilaiPasarSatuan, tengah),
      max: itemValue(it.jumlah, it.nilaiPasarSatuan, max),
    };
    total.min += nilai.min;
    total.tengah += nilai.tengah;
    total.max += nilai.max;
    rincian.push({
      label: it.nama,
      rumus: `${it.jumlah} × ${formatRupiah(it.nilaiPasarSatuan)} × kerusakan ${min / 100}% / ${tengah / 100}%${it.manual ? " (manual)" : ""} / ${max / 100}%`,
      nilai,
    });
  }
  return { nilai: total, rincian };
}
