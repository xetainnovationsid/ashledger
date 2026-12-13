/**
 * Runs the AI photo-description worker until the queue is empty (or a safety limit is hit).
 *
 *   npm run ai:worker            -> reads .env.local (AI_API_KEY, AI_MODEL, SUPABASE_SERVICE_ROLE_KEY, ...)
 *
 * Use it from any scheduler (Windows Task Scheduler, cron, a CI schedule) when the HTTP endpoint is not wanted.
 * Prints counts only, never photo content or model output.
 */
import { runAiWorker } from "../src/lib/ai/server.ts";

const MAX_ROUNDS = 20;
const total = { diambil: 0, selesai: 0, dilewati: 0, diulang: 0, gagal: 0 };

for (let round = 1; round <= MAX_ROUNDS; round++) {
  const summary = await runAiWorker(5);
  if (!summary) {
    console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example).");
    process.exit(1);
  }
  for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] += summary[k];
  if (summary.diambil === 0) break;
}
console.log(JSON.stringify(total));
