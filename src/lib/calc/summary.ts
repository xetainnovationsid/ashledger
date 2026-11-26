/**
 * Summary of an incident: components grouped into building, contents and other, each with subtotals, and a total below.
 * Pure. Indirect losses (e.g. business interruption) are NOT part of any figure here; they are only noted elsewhere.
 */
import type { Assessment, ComponentDraft, KategoriAset } from "./assess";
import { addRanges, emptyRange } from "./range";
import type { Range } from "./types";

export type KelompokKunci = "bangunan" | "isi" | "lainnya";

export const KELOMPOK_ORDER: KelompokKunci[] = ["bangunan", "isi", "lainnya"];

export const KELOMPOK_LABEL: Record<KelompokKunci, string> = {
  bangunan: "Bangunan",
  isi: "Isi (isi bangunan, mesin, stok)",
  lainnya: "Lainnya (kendaraan, lahan, sampah)",
};

/** Contents = household/business contents, machinery and stock. Everything that is neither building nor contents is "lainnya". */
export function groupOf(kategori: KategoriAset): KelompokKunci {
  if (kategori === "bangunan") return "bangunan";
  if (kategori === "isi_bangunan" || kategori === "mesin" || kategori === "stok") return "isi";
  return "lainnya";
}

/**
 * Asset saved = value before the incident - loss, never below zero.
 * Without a final value it is a range (the largest loss leaves the least saved); with a validated final value it is that single figure.
 */
export function selamatOf(sebelum: number, kerugian: Range, final: number | null = null): Range {
  const clamp = (n: number) => Math.max(0, n);
  if (final !== null) {
    const v = clamp(sebelum - final);
    return { min: v, tengah: v, max: v };
  }
  return { min: clamp(sebelum - kerugian.max), tengah: clamp(sebelum - kerugian.tengah), max: clamp(sebelum - kerugian.min) };
}

export interface KomponenRingkas {
  id: string;
  kategori: KategoriAset;
  kelompok: KelompokKunci;
  ditaksir: boolean;
  kerugian: Range | null;
  sebelum: number | null;
  sebelumManual: boolean;
  selamat: Range | null;
  final: number | null;
  alasanTidakDitaksir: string | null;
}

export interface Subtotal {
  /** Loss as a range. */
  kerugian: Range;
  sebelum: number;
  selamat: Range;
  /** Sum of validated final values, only when every assessed component here has one. */
  final: number | null;
  jumlahDitaksir: number;
}

export interface KelompokRingkas extends Subtotal {
  kunci: KelompokKunci;
  label: string;
  komponen: KomponenRingkas[];
}

export interface Ringkasan {
  kelompok: KelompokRingkas[];
  total: Subtotal;
  tidakDitaksir: { id: string; kategori: KategoriAset; alasan: string }[];
}

function subtotal(items: KomponenRingkas[]): Subtotal {
  const assessed = items.filter((i) => i.ditaksir && i.kerugian !== null);
  let kerugian = emptyRange();
  let selamat = emptyRange();
  let sebelum = 0;
  for (const i of assessed) {
    kerugian = addRanges(kerugian, i.kerugian as Range);
    selamat = addRanges(selamat, i.selamat ?? emptyRange());
    sebelum += i.sebelum ?? 0;
  }
  const allFinal = assessed.length > 0 && assessed.every((i) => i.final !== null);
  return {
    kerugian, sebelum, selamat,
    final: allFinal ? assessed.reduce((s, i) => s + (i.final as number), 0) : null,
    jumlahDitaksir: assessed.length,
  };
}

/** Builds the grouped summary from drafts and their assessments. */
export function summarize(components: ComponentDraft[], perKomponen: Record<string, Assessment>): Ringkasan {
  const rows: KomponenRingkas[] = components.map((c) => {
    const r = perKomponen[c.id]?.result;
    const ditaksir = c.keputusan === "ditaksir";
    const kerugian = ditaksir && r?.nilai ? r.nilai : null;
    const sebelum = ditaksir && r?.nilaiSebelum !== undefined ? r.nilaiSebelum : null;
    return {
      id: c.id,
      kategori: c.kategori,
      kelompok: groupOf(c.kategori),
      ditaksir,
      kerugian,
      sebelum,
      sebelumManual: ditaksir ? (r?.nilaiSebelumManual ?? false) : false,
      selamat: kerugian && sebelum !== null ? selamatOf(sebelum, kerugian, c.nilaiFinal ?? null) : null,
      final: ditaksir ? (c.nilaiFinal ?? null) : null,
      alasanTidakDitaksir: ditaksir ? null : c.alasanTidakDitaksir.trim(),
    };
  });

  const kelompok = KELOMPOK_ORDER
    .map((kunci): KelompokRingkas => {
      const komponen = rows.filter((r) => r.kelompok === kunci);
      return { kunci, label: KELOMPOK_LABEL[kunci], komponen, ...subtotal(komponen) };
    })
    .filter((g) => g.komponen.length > 0);

  return {
    kelompok,
    total: subtotal(rows),
    tidakDitaksir: rows.filter((r) => !r.ditaksir).map((r) => ({ id: r.id, kategori: r.kategori, alasan: r.alasanTidakDitaksir ?? "" })),
  };
}
