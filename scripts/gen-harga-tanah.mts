/**
 * Regenerates src/lib/ref/harga-tanah-data.ts from the CSVs in data/referensi/, so the offline copy of the land price
 * reference never drifts from the files. Run: npm run gen:harga-tanah
 */
import { readFileSync, writeFileSync } from "node:fs";

const read = (f: string) => readFileSync(new URL(`../data/referensi/${f}`, import.meta.url), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean).slice(1);
// Only the leading columns are numeric/plain; the trailing source columns may contain commas and are not read here.
const cols = (line: string, n: number) => line.split(",").slice(0, n);
const int = (s: string) => { if (!/^\d+$/.test(s)) throw new Error(`Not an integer: ${s}`); return Number(s); };

const njop = read("njop-tanah-surabaya-2024.csv");
const pasar = read("harga-pasar-tanah-kecamatan-2026-12.csv");
const njopSumber = njop[0].split(",")[8];
const pasarTanggal = pasar[0].split(",").at(-2)!;

const lines = [
  `/**`,
  ` * Land price reference bundled with the app so it works offline. GENERATED from data/referensi/*.csv by`,
  ` * scripts/gen-harga-tanah.mts (npm run gen:harga-tanah); do not edit by hand. Mirrors`,
  ` * supabase/migrations/20261214000100_ref_harga_tanah.sql and 20261214000200_ref_harga_tanah_pasar.sql.`,
  ` * Status: confirmed by DPKP (Desember 2026); the reference document is not attached. Not an official tariff.`,
  ` */`,
  ``,
  `/** [kecamatan, kelurahan, jumlah blok, NJOP min, p25, median, p75, max] in rupiah per m². */`,
  `export type NjopRow = readonly [string, string, number, number, number, number, number, number];`,
  `/** [kecamatan, jumlah sampel, P10, median, P90] in rupiah per m². */`,
  `export type MarketRow = readonly [string, number, number, number, number];`,
  ``,
  `export const HARGA_TANAH_VERSI = { label: "Harga tanah NJOP 2024", status: "tervalidasi" as const };`,
  `export const NJOP_SUMBER = ${JSON.stringify(njopSumber)};`,
  `export const PASAR_SUMBER = "Iklan tanah 99.co, listing diperbarui 20 Jun - 14 Des 2026; duplikat, harga tidak konsisten, dan di luar Rp 1-100 juta/m² dibuang";`,
  `export const PASAR_TANGGAL = ${JSON.stringify(pasarTanggal)};`,
  ``,
  `export const NJOP_ROWS: readonly NjopRow[] = [`,
  ...njop.map((l) => {
    const [kec, kel, ...n] = cols(l, 8);
    return `  [${JSON.stringify(kec)}, ${JSON.stringify(kel)}, ${n.map(int).join(", ")}],`;
  }),
  `];`,
  ``,
  `export const PASAR_ROWS: readonly MarketRow[] = [`,
  ...pasar.map((l) => {
    const [kec, ...n] = cols(l, 5);
    return `  [${JSON.stringify(kec)}, ${n.map(int).join(", ")}],`;
  }),
  `];`,
  ``,
];
writeFileSync(new URL("../src/lib/ref/harga-tanah-data.ts", import.meta.url), lines.join("\n"));
console.log(`Wrote ${njop.length} NJOP rows and ${pasar.length} market rows.`);
