import type { ComponentResult, Range } from "./types";

export const emptyRange = (): Range => ({ min: 0, tengah: 0, max: 0 });

export function addRanges(a: Range, b: Range): Range {
  return { min: a.min + b.min, tengah: a.tengah + b.tengah, max: a.max + b.max };
}

export function isValidRange(r: Range): boolean {
  return r.min <= r.tengah && r.tengah <= r.max;
}

export interface IncidentTotal {
  total: Range;
  jumlahDitaksir: number;
  /** Components consciously left unassessed, each with its recorded reason. */
  tidakDitaksir: { id: string; kategori: string; alasan: string }[];
}

/** Total range of an incident. Components marked "tidak ditaksir" never count as zero; they are listed with reasons. */
export function totalIncident(components: ComponentResult[]): IncidentTotal {
  let total = emptyRange();
  let jumlahDitaksir = 0;
  const tidakDitaksir: IncidentTotal["tidakDitaksir"] = [];
  for (const c of components) {
    if (c.keputusan === "ditaksir") {
      if (!c.nilai) throw new Error(`component ${c.id} is ditaksir but has no value`);
      if (!isValidRange(c.nilai)) throw new RangeError(`component ${c.id} range must satisfy min <= tengah <= max`);
      total = addRanges(total, c.nilai);
      jumlahDitaksir += 1;
    } else {
      if (!c.alasan || c.alasan.trim() === "") {
        throw new Error(`component ${c.id} is tidak_ditaksir but has no recorded reason`);
      }
      tidakDitaksir.push({ id: c.id, kategori: c.kategori, alasan: c.alasan });
    }
  }
  return { total, jumlahDitaksir, tidakDitaksir };
}
