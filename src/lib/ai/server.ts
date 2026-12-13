import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { prepareForAi } from "./image-prepare";
import { describePhoto, readAiConfig } from "./provider";
import { processBatch, type AiJobRow, type BatchSummary, type WorkerDeps } from "./worker";

/**
 * Wires the worker to Supabase (service role) and the AI provider. Server-only: the service role key and the
 * AI key must never reach the browser. The service role bypasses RLS, so this module only ever touches
 * ai_job, ai_saran and reads the photo files; it never writes to kejadian or komponen_kerugian.
 */

const BUCKET = "bukti";

export function serviceClient(env: Record<string, string | undefined> = process.env): SupabaseClient | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function supabaseWorkerDeps(sb: SupabaseClient, env: Record<string, string | undefined> = process.env): WorkerDeps {
  const config = readAiConfig(env);
  return {
    async claim(limit) {
      const { data, error } = await sb.rpc("ai_klaim_job", { p_limit: limit });
      if (error) throw new Error("claim_failed");
      return (data ?? []) as AiJobRow[];
    },
    async loadPhoto(job) {
      const { data: foto } = await sb.from("foto_bukti").select("storage_path").eq("id", job.foto_id).maybeSingle();
      if (!foto?.storage_path) return null;
      const { data, error } = await sb.storage.from(BUCKET).download(foto.storage_path);
      if (error || !data) return null;
      return new Uint8Array(await data.arrayBuffer());
    },
    prepare: prepareForAi,
    describe: (base64) => describePhoto(base64, config),
    async saveSuggestion(job, result) {
      const { error } = await sb.from("ai_saran").insert({
        job_id: job.id,
        foto_id: job.foto_id,
        kejadian_id: job.kejadian_id,
        model: result.model,
        prompt_versi: result.promptVersion,
        hasil: result.value,
      });
      // A suggestion already stored for this job (an earlier attempt that died after saving) is not an error.
      if (error && error.code !== "23505") throw new Error("save_failed");
    },
    async finish(job, update) {
      const patch: Record<string, unknown> = { status: update.status };
      if ("alasan" in update) patch.alasan = update.alasan;
      if (update.status === "menunggu") patch.dijadwalkan_pada = update.dijadwalkanPada.toISOString();
      else patch.selesai_pada = new Date().toISOString();
      const { error } = await sb.from("ai_job").update(patch).eq("id", job.id);
      if (error) throw new Error("finish_failed");
    },
    now: () => new Date(),
  };
}

export async function runAiWorker(limit = 5, env: Record<string, string | undefined> = process.env): Promise<BatchSummary | null> {
  const sb = serviceClient(env);
  if (!sb) return null;
  return processBatch(supabaseWorkerDeps(sb, env), limit);
}
