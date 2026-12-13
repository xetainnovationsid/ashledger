/**
 * Summarizes how officers respond to AI photo descriptions, for judging them on real DPKP photos.
 *
 *   npm run ai:laporan           -> reads .env.local (needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
 *
 * Prints counts and rates only: no photo content, no addresses. Agreement with the officer is not accuracy.
 */
import { buildReport, type ReviewedRow } from "../src/lib/ai/report.ts";
import type { JobStatus } from "../src/lib/ai/review.ts";
import { serviceClient } from "../src/lib/ai/server.ts";

const sb = serviceClient();
if (!sb) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example).");
  process.exit(1);
}

const [jobs, saran] = await Promise.all([
  sb.from("ai_job").select("status"),
  sb.from("ai_saran").select("hasil, hasil_petugas, keputusan, dibuat_pada, ditinjau_pada"),
]);
if (jobs.error || saran.error) {
  console.error("Gagal membaca data.");
  process.exit(1);
}

const report = buildReport(
  (jobs.data ?? []).map((j) => j.status as JobStatus),
  (saran.data ?? []) as ReviewedRow[],
);
console.log(JSON.stringify(report, null, 2));
