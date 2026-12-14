import { createClient } from "@supabase/supabase-js";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { parseBaselineCsv, summarizeBaseline, type StatistikBulanan } from "../calc/baseline";

function toStatistikBulanan(row: Record<string, unknown>): StatistikBulanan {
  return {
    id: row.id !== null && row.id !== undefined ? Number(row.id) : undefined,
    tahun: Number(row.tahun),
    bulan: Number(row.bulan),
    periode: String(row.periode),
    objek_bangunan_perumahan: Number(row.objek_bangunan_perumahan),
    objek_bangunan_industri: Number(row.objek_bangunan_industri),
    objek_bangunan_umum_dagang: Number(row.objek_bangunan_umum_dagang),
    objek_kendaraan_roda_kurang_4: Number(row.objek_kendaraan_roda_kurang_4),
    objek_kendaraan_roda_4: Number(row.objek_kendaraan_roda_4),
    objek_kendaraan_roda_lebih_4: Number(row.objek_kendaraan_roda_lebih_4),
    objek_non_bangunan_alang_alang: Number(row.objek_non_bangunan_alang_alang),
    objek_non_bangunan_sampah: Number(row.objek_non_bangunan_sampah),
    objek_non_bangunan_lain_lain: Number(row.objek_non_bangunan_lain_lain),
    penyebab_api_terbuka: Number(row.penyebab_api_terbuka),
    penyebab_listrik: Number(row.penyebab_listrik),
    penyebab_api_mekanik: Number(row.penyebab_api_mekanik),
    penyebab_dalam_penyelidikan: Number(row.penyebab_dalam_penyelidikan),
    luas_bangunan: Number(row.luas_bangunan),
    korban_luka: Number(row.korban_luka),
    korban_meninggal: Number(row.korban_meninggal),
    taksiran_kerugian: Number(row.taksiran_kerugian),
  };
}

/**
 * Baseline statistics for "Kondisi Saat Ini".
 * Reads directly from Supabase `statistik_bulanan` when configured, falling back to the CSV in `data/`
 * when running offline or without Supabase environment variables.
 */
export async function getBaseline() {
  "use cache";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && key) {
    try {
      const supabase = createClient(url, key, { auth: { persistSession: false } });
      const { data, error } = await supabase
        .from("statistik_bulanan")
        .select("*")
        .order("tahun", { ascending: true })
        .order("bulan", { ascending: true });
      if (!error && data && data.length > 0) {
        const rows = data.map((row) => toStatistikBulanan(row as Record<string, unknown>));
        return { rows, summary: summarizeBaseline(rows), sumber: "Supabase · statistik_bulanan" };
      }
    } catch {
      // Fall back to the local CSV snapshot when Supabase is unreachable.
    }
  }

  const dir = path.join(process.cwd(), "data");
  const file = readdirSync(dir).find((f) => f.endsWith(".csv"));
  if (!file) throw new Error("Baseline CSV not found in data/");
  const rows: StatistikBulanan[] = parseBaselineCsv(readFileSync(path.join(dir, file), "utf8"));
  rows.sort((a, b) => a.tahun - b.tahun || a.bulan - b.bulan);
  return { rows, summary: summarizeBaseline(rows), sumber: `data/${file}` };
}
