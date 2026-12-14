/** Parsing and aggregation of the monthly baseline CSV (data/*.csv). Numbers are always computed, never hardcoded. */

export interface StatistikBulanan {
  id?: number;
  tahun: number;
  bulan: number;
  periode: string;
  objek_bangunan_perumahan: number;
  objek_bangunan_industri: number;
  objek_bangunan_umum_dagang: number;
  objek_kendaraan_roda_kurang_4: number;
  objek_kendaraan_roda_4: number;
  objek_kendaraan_roda_lebih_4: number;
  objek_non_bangunan_alang_alang: number;
  objek_non_bangunan_sampah: number;
  objek_non_bangunan_lain_lain: number;
  penyebab_api_terbuka: number;
  penyebab_listrik: number;
  penyebab_api_mekanik: number;
  penyebab_dalam_penyelidikan: number;
  luas_bangunan: number;
  korban_luka: number;
  korban_meninggal: number;
  taksiran_kerugian: number;
}

export const OBJEK_COLUMNS = [
  "objek_bangunan_perumahan",
  "objek_bangunan_industri",
  "objek_bangunan_umum_dagang",
  "objek_kendaraan_roda_kurang_4",
  "objek_kendaraan_roda_4",
  "objek_kendaraan_roda_lebih_4",
  "objek_non_bangunan_alang_alang",
  "objek_non_bangunan_sampah",
  "objek_non_bangunan_lain_lain",
] as const;

export const PENYEBAB_COLUMNS = [
  "penyebab_api_terbuka",
  "penyebab_listrik",
  "penyebab_api_mekanik",
  "penyebab_dalam_penyelidikan",
] as const;

const MONTHS: Record<string, number> = {
  JANUARI: 1, FEBRUARI: 2, MARET: 3, APRIL: 4, MEI: 5, JUNI: 6,
  JULI: 7, AGUSTUS: 8, SEPTEMBER: 9, OKTOBER: 10, NOVEMBER: 11, DESEMBER: 12,
};

/** CSV header -> normalized column. Handles the `<` / `>` characters and hyphens in the source file. */
function normalizeHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .replace("umum_dan_dagang", "umum_dagang")
    .replace("roda_<4", "roda_kurang_4")
    .replace("roda_>4", "roda_lebih_4")
    .replace(/-/g, "_")
    .replace("korban_luka_luka", "korban_luka")
    .replace("korban_meninggal_dunia", "korban_meninggal")
    .replace("dalam_penyelidikan", "penyebab_dalam_penyelidikan")
    .replace("penyebab_penyebab_", "penyebab_");
}

/** Minimal CSV parser supporting quoted fields. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

export function parseBaselineCsv(text: string): StatistikBulanan[] {
  const [header, ...body] = parseCsv(text);
  if (!header) throw new Error("CSV is empty");
  const cols = header.map(normalizeHeader);
  const idx = (name: string) => {
    const i = cols.indexOf(name);
    if (i < 0) throw new Error(`Missing CSV column: ${name}`);
    return i;
  };
  const num = (r: string[], name: string) => {
    const raw = r[idx(name)]?.trim() ?? "";
    const n = Number(raw);
    if (raw === "" || !Number.isFinite(n)) throw new Error(`Invalid number in column ${name}: "${raw}"`);
    return n;
  };
  return body.map((r) => {
    const periode = r[idx("periode")].trim().toUpperCase();
    const bulan = MONTHS[periode];
    if (!bulan) throw new Error(`Unknown month: ${periode}`);
    const out: Record<string, number | string> = { tahun: num(r, "tahun"), bulan, periode };
    for (const c of [...OBJEK_COLUMNS, ...PENYEBAB_COLUMNS, "luas_bangunan", "korban_luka", "korban_meninggal", "taksiran_kerugian"]) {
      out[c] = num(r, c);
    }
    return out as unknown as StatistikBulanan;
  });
}

const sum = (rows: StatistikBulanan[], col: keyof StatistikBulanan) =>
  rows.reduce((s, r) => s + (r[col] as number), 0);

export interface BaselineSummary {
  jumlahBulan: number;
  periodeAwal: string;
  periodeAkhir: string;
  totalKejadian: number;
  totalTaksiran: number;
  kejadianNonBangunan: number;
  persenNonBangunan: number;
  kejadianDalamPenyelidikan: number;
  persenDalamPenyelidikan: number;
  totalKorbanLuka: number;
  totalKorbanMeninggal: number;
  totalLuasBangunan: number;
  perJenisObjek: Record<string, number>;
  perPenyebab: Record<string, number>;
}

export function summarizeBaseline(rows: StatistikBulanan[]): BaselineSummary {
  if (rows.length === 0) throw new Error("No baseline rows");
  const sorted = [...rows].sort((a, b) => a.tahun - b.tahun || a.bulan - b.bulan);
  const label = (r: StatistikBulanan) => `${r.periode} ${r.tahun}`;
  const perJenisObjek = Object.fromEntries(OBJEK_COLUMNS.map((c) => [c, sum(rows, c)]));
  const perPenyebab = Object.fromEntries(PENYEBAB_COLUMNS.map((c) => [c, sum(rows, c)]));
  const totalKejadian = Object.values(perJenisObjek).reduce((a, b) => a + b, 0);
  const nonBangunan = OBJEK_COLUMNS.filter((c) => c.startsWith("objek_non_bangunan")).reduce(
    (s, c) => s + perJenisObjek[c], 0);
  const totalPenyebab = Object.values(perPenyebab).reduce((a, b) => a + b, 0);
  const dalamPenyelidikan = perPenyebab.penyebab_dalam_penyelidikan;
  return {
    jumlahBulan: rows.length,
    periodeAwal: label(sorted[0]),
    periodeAkhir: label(sorted[sorted.length - 1]),
    totalKejadian,
    totalTaksiran: sum(rows, "taksiran_kerugian"),
    kejadianNonBangunan: nonBangunan,
    persenNonBangunan: totalKejadian ? (nonBangunan / totalKejadian) * 100 : 0,
    kejadianDalamPenyelidikan: dalamPenyelidikan,
    persenDalamPenyelidikan: totalPenyebab ? (dalamPenyelidikan / totalPenyebab) * 100 : 0,
    totalKorbanLuka: sum(rows, "korban_luka"),
    totalKorbanMeninggal: sum(rows, "korban_meninggal"),
    totalLuasBangunan: sum(rows, "luas_bangunan"),
    perJenisObjek,
    perPenyebab,
  };
}

/** Generates idempotent SQL that loads rows into statistik_bulanan (useful before a live database exists). */
export function baselineToSql(rows: StatistikBulanan[]): string {
  const cols = ["tahun", "bulan", "periode", ...OBJEK_COLUMNS, ...PENYEBAB_COLUMNS,
    "luas_bangunan", "korban_luka", "korban_meninggal", "taksiran_kerugian"] as const;
  const values = rows
    .map((r) => "(" + cols.map((c) => (c === "periode" ? `'${r.periode}'` : String(r[c]))).join(", ") + ")")
    .join(",\n  ");
  const updates = cols.filter((c) => c !== "tahun" && c !== "bulan").map((c) => `${c} = excluded.${c}`).join(", ");
  return `-- Generated by scripts/import-baseline.mts from data/*.csv. Do not edit by hand.\n` +
    `insert into statistik_bulanan (${cols.join(", ")}) values\n  ${values}\n` +
    `on conflict (tahun, bulan) do update set ${updates};\n`;
}
