/**
 * Imports data/*.csv into statistik_bulanan.
 *
 *   npm run import:baseline            -> writes supabase/seed/baseline_statistik.sql (no database needed)
 *   npm run import:baseline -- --db    -> upserts into Supabase (needs .env.local values)
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { baselineToSql, parseBaselineCsv } from "../src/lib/calc/baseline.ts";

const root = path.resolve(import.meta.dirname, "..");
const dataDir = path.join(root, "data");
const csvFile = readdirSync(dataDir).find((f) => f.endsWith(".csv"));
if (!csvFile) throw new Error("No CSV found in data/");

const rows = parseBaselineCsv(readFileSync(path.join(dataDir, csvFile), "utf8"));
const outFile = path.join(root, "supabase", "seed", "baseline_statistik.sql");
writeFileSync(outFile, baselineToSql(rows));
console.log(`Wrote ${rows.length} months to ${path.relative(root, outFile)}`);

if (process.argv.includes("--db")) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example).");
  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await supabase.from("statistik_bulanan").upsert(rows, { onConflict: "tahun,bulan" });
  if (error) throw error;
  console.log("Upserted into statistik_bulanan.");
}
