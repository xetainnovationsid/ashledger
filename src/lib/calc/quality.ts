/** Data-quality metrics. Neutral descriptive statistics only. */

export interface RoundNumberReport {
  total: number;
  jumlahBulat: number;
  persenBulat: number;
  /** Values repeated at least minRepeat times, most frequent first. */
  berulang: { nilai: number; jumlah: number }[];
}

/** A value is "round" if it is an exact multiple of `unit` (default Rp1.000.000). Zero is not counted. */
export function isRound(value: number, unit = 1_000_000): boolean {
  return value > 0 && value % unit === 0;
}

export function detectRoundNumbers(
  values: number[],
  opts: { unit?: number; minRepeat?: number } = {},
): RoundNumberReport {
  const unit = opts.unit ?? 1_000_000;
  const minRepeat = opts.minRepeat ?? 2;
  const counts = new Map<number, number>();
  let jumlahBulat = 0;
  for (const v of values) {
    if (isRound(v, unit)) jumlahBulat += 1;
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const berulang = [...counts.entries()]
    .filter(([v, n]) => v > 0 && n >= minRepeat)
    .map(([nilai, jumlah]) => ({ nilai, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || a.nilai - b.nilai);
  return { total: values.length, jumlahBulat, persenBulat: values.length ? (jumlahBulat / values.length) * 100 : 0, berulang };
}

export interface CompletenessReport {
  total: number;
  /** Percent filled per field (0-100). A recorded reason does not count as filled data. */
  persenTerisi: Record<string, number>;
}

export function fieldCompleteness<T extends Record<string, unknown>>(rows: T[], fields: (keyof T & string)[]): CompletenessReport {
  const persenTerisi: Record<string, number> = {};
  for (const f of fields) {
    const filled = rows.filter((r) => r[f] !== null && r[f] !== undefined && r[f] !== "").length;
    persenTerisi[f] = rows.length ? (filled / rows.length) * 100 : 0;
  }
  return { total: rows.length, persenTerisi };
}

export interface ValuationRow {
  basis_penilaian: string | null;
  nilai_awal: number | null;
  nilai_final: number | null;
  validator: string | null;
}

export interface ValuationQuality {
  total: number;
  persenBerBasis: number;
  persenTervalidasi: number;
  /** Mean absolute difference between initial and final value, rupiah. Null when no pair exists. */
  rataSelisihAbsolut: number | null;
  /** Mean of |final - initial| / initial, in percent. Null when no pair exists. */
  rataSelisihPersen: number | null;
}

export function valuationQuality(rows: ValuationRow[]): ValuationQuality {
  const total = rows.length;
  const berBasis = rows.filter((r) => r.basis_penilaian !== null).length;
  const tervalidasi = rows.filter((r) => r.nilai_final !== null && r.validator !== null).length;
  const pairs = rows.filter((r) => r.nilai_awal !== null && r.nilai_final !== null);
  const rataSelisihAbsolut = pairs.length
    ? pairs.reduce((s, r) => s + Math.abs((r.nilai_final as number) - (r.nilai_awal as number)), 0) / pairs.length
    : null;
  const withBase = pairs.filter((r) => (r.nilai_awal as number) > 0);
  const rataSelisihPersen = withBase.length
    ? withBase.reduce(
        (s, r) => s + (Math.abs((r.nilai_final as number) - (r.nilai_awal as number)) / (r.nilai_awal as number)) * 100,
        0,
      ) / withBase.length
    : null;
  return {
    total,
    persenBerBasis: total ? (berBasis / total) * 100 : 0,
    persenTervalidasi: total ? (tervalidasi / total) * 100 : 0,
    rataSelisihAbsolut,
    rataSelisihPersen,
  };
}
