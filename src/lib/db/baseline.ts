import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { parseBaselineCsv, summarizeBaseline, type StatistikBulanan } from "../calc/baseline";

/**
 * Baseline statistics for "Kondisi Saat Ini".
 * Source: the CSV in data/ (the same file loaded into statistik_bulanan by scripts/import-baseline.mts).
 * Once a Supabase project exists, replace the file read with a query on statistik_bulanan; the shape stays the same.
 */
export async function getBaseline() {
  "use cache";
  const dir = path.join(process.cwd(), "data");
  const file = readdirSync(dir).find((f) => f.endsWith(".csv"));
  if (!file) throw new Error("Baseline CSV not found in data/");
  const rows: StatistikBulanan[] = parseBaselineCsv(readFileSync(path.join(dir, file), "utf8"));
  rows.sort((a, b) => a.tahun - b.tahun || a.bulan - b.bulan);
  return { rows, summary: summarizeBaseline(rows), sumber: file };
}
